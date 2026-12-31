# blender -b -P tone.py -- indir outdir width : AgX film look, automatic exposure; also writes 512x256 distance maps
import bpy,sys,os,glob,numpy as np,OpenImageIO as oiio,PyOpenColorIO as ocio
a=sys.argv[sys.argv.index('--')+1:]; src,dst=a[0],a[1]; os.makedirs(dst,exist_ok=True); cfg=ocio.Config.CreateFromFile(os.path.join(bpy.utils.resource_path('LOCAL'),'datafiles','colormanagement','config.ocio')); only=a[2:] 
t=ocio.DisplayViewTransform(src='Linear Rec.709',display='sRGB',view='AgX'); look=ocio.LookTransform(src='Linear Rec.709',dst='Linear Rec.709',looks='AgX - Medium High Contrast')
def proc(lk):
    v=ocio.LegacyViewingPipeline() if 0 else None
    g=ocio.GroupTransform([ocio.LookTransform(src='Linear Rec.709',dst='AgX Base sRGB' if 'AgX Base sRGB' in [c.getName() for c in cfg.getColorSpaces()] else 'sRGB',looks=lk)]); return cfg.getProcessor(g).getDefaultCPUProcessor()
P=None
for lk in('AgX - Base Contrast','AgX - Medium High Contrast'):
    try: P=proc('AgX - Medium High Contrast'); break
    except Exception as e: print('look',e)
for f in sorted(glob.glob(src+'/*.exr')):
    n=os.path.basename(f)[:-4]
    if n[0]=='_' or (only and n not in only): continue
    b=oiio.ImageBuf(f); ch=b.spec().channelnames; A=b.get_pixels(oiio.FLOAT); H,W=A.shape[:2]; ix=lambda s:next(i for i,c in enumerate(ch) if c.endswith(s)); rgb=np.ascontiguousarray(A[...,[ix('Combined.R'),ix('Combined.G'),ix('Combined.B')]]); z=A[...,next(i for i,c in enumerate(ch) if 'Depth' in c)]
    # the left and right edges meet behind the viewer: spread any small difference so no line shows
    m=max(8,W//64); lg=np.log(np.maximum(rgb,0)+1e-3); df=lg[:,:3].mean(1)-lg[:,-3:].mean(1); r=max(3,H//200); df=np.stack([np.convolve(np.pad(df[:,c],r,'edge'),np.ones(2*r+1)/(2*r+1),'valid') for c in range(3)],1).clip(-.5,.5); w=(np.linspace(1,0,m)**2*(3-2*np.linspace(1,0,m)))[None,:,None]*.5; lg[:,:m]-=df[:,None]*w; lg[:,-m:]+=df[:,None]*w[:,::-1]; rgb=np.maximum(np.exp(lg)-1e-3,0).astype(np.float32)
    band=rgb[int(H*.3):int(H*.72)]; L=band@np.array([.2126,.7152,.0722],np.float32); lat=np.cos(np.linspace(.2,-.22,L.shape[0])*np.pi)[:,None]; key=np.exp((np.log(L+.004)*lat).sum()/(lat.sum()*W)); hi=np.percentile(L,75); dim=float(np.clip((.075-key)/.03,0,1)); ev=float(np.clip((.17+.12*dim)/key,.75,16)); ev=1+(ev-1)*.92; ev=max(ev*.5,min(ev,1.7/float(np.percentile(L,90)))) # keep sunlit walls and roofs from washing out
    if n.startswith('air'): ev*=1.35
    if 1: rgb=np.ascontiguousarray(rgb*ev,np.float32)
    # white balance: rooms lit by warm lamps are pulled part of the way back to neutral, as a camera does
    mw=np.exp(np.log(band.reshape(-1,3)[::37]+.004).mean(0)); g=(mw.mean()/mw)**(.5*dim); g/=g@np.array([.2126,.7152,.0722]); rgb=np.ascontiguousarray(rgb*g.astype(np.float32))
    # gentle glow around bright windows and lamps
    import math
    out=rgb.reshape(-1,3).copy(); P.applyRGB(out); out=np.clip(out.reshape(H,W,3),0,1); o=oiio.ImageBuf(oiio.ImageSpec(W,H,3,'uint8')); o.set_pixels(oiio.ROI(),out); o.write(f'{dst}/{n}.png'); print(n,'key %.3f exposure x%.2f'%(key,ev))
    k=W//512; dz=z[:H//k*k,:W//k*k].reshape(H//k,k,W//k,k); dz=np.median(dz.transpose(0,2,1,3).reshape(H//k,W//k,-1),2); np.save(f'{dst}/{n}_z.npy',dz.astype(np.float32))
