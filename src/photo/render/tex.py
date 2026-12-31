import sys,math,random,numpy as np
from PIL import Image,ImageFilter
from concurrent.futures import ProcessPoolExecutor as P
Image.MAX_IMAGE_PIXELS=None; A='../../assets/'
# name: (source, size, target mean colour or None, contrast)
T={'roof':('clay_roof_tiles_02',1024,(158,82,54),.8),'laterite':('large_red_bricks',1024,(150,86,64),.9),'plaster':('plastered_wall_04',512,(236,230,216),.7),'rubble':('stone_wall_04',1024,(128,122,112),1),'concrete':('concrete_floor_worn_001',1024,(168,164,155),.9),'asphalt':('asphalt_02',1024,(84,84,86),1),'grass':('leafy_grass',1024,(98,112,52),1),'litter':('brown_mud_leaves_01',1024,(104,84,58),1),'dirt':('dirt_floor',1024,(160,116,80),1),'soil':('farm_soil',1024,(88,62,44),1),'cream':('marble_01',1024,(222,206,176),.9),'stone':('granite_tile_03',1024,(150,146,138),1),'grey':('granite_tile',512,(120,120,118),1),'wood':('plank_flooring_04',1024,(112,68,44),.9),'veneer':('oak_veneer_01',1024,(205,190,170),1.1),'bark':('palm_tree_bark',512,(168,158,138),1),'bark2':('bark_willow',1024,(98,82,68),1),'fabric':('rough_linen',512,(232,230,226),.8)}
def tex(k):
    s,n,c,q=T[k]; im=Image.open(f't/{s}_diff.jpg').convert('RGB').resize((n,n),Image.LANCZOS); a=np.asarray(im,float)
    if k in('plaster','fabric','veneer'): g=a.mean(2,keepdims=True); a=g*.6+a*.4
    m=a.mean((0,1)); a=(a/m-1)*q+1; Image.fromarray(np.clip(a*np.array(c),0,255).astype('uint8')).save(A+k+'.webp',quality=80,method=6)
    Image.open(f't/{s}_nor_gl.jpg').convert('RGB').resize((n,n) if n<1024 or k in('roof','laterite','rubble','bark2') else (512,512),Image.LANCZOS).save(A+k+'_n.webp',quality=84,method=6); return k
def bleed(im):  # fill transparent pixels with the mean leaf colour so edges stay green
    a=np.asarray(im).copy(); m=a[...,3]>128; c=a[m][:,:3].mean(0); a[a[...,3]<8,:3]=c; return Image.fromarray(a)
def cut(src):
    d=Image.open(f's/{src}.jpg').convert('RGB'); al=Image.open(f's/{src}_alpha.png').convert('L').resize(d.size); d.putalpha(al); return d
def leaves():
    im=cut('island_tree_02'); W=im.width; boxes=[(.015,.02,.15,.40),(.16,.02,.34,.40),(.355,.02,.50,.36),(.51,.03,.655,.37),(.69,.02,.83,.42),(.01,.62,.185,.98),(.21,.57,.36,1),(.42,.60,.57,1)]
    out=[]
    for b in boxes:
        c=im.crop([int(v*W) for v in b]); a=np.asarray(c.getchannel('A').filter(ImageFilter.MinFilter(5)).filter(ImageFilter.MaxFilter(5))); c.putalpha(Image.fromarray(a)); bb=c.getbbox(); out.append(c.crop(c.getchannel('A').getbbox()))
    return out
def tone(im,r,g,b):
    a=np.asarray(im).astype(float); a[...,0]*=r;a[...,1]*=g;a[...,2]*=b; return Image.fromarray(np.clip(a,0,255).astype('uint8'))
def paste(C,leaf,x,y,ang,w,h):  # leaf image: tip up, stem at bottom centre; stem goes to (x,y), pointing along ang (deg from up)
    l=leaf.resize((max(2,int(w)),max(2,int(h))),Image.LANCZOS); s=int(2*h+4); t=Image.new('RGBA',(s,s)); t.paste(l,(s//2-l.width//2,s//2-l.height)); t=t.rotate(-ang,Image.BICUBIC); C.alpha_composite(t,(int(x-s//2)+400,int(y-s//2)+400))
def cards(_):
    random.seed(4); L=leaves(); N=1024
    # broadleaf twig cluster
    C=Image.new('RGBA',(N+800,N+800))
    for k in range(9):
        a=k*40+random.uniform(-12,12); r=0
        for i in range(9):
            r=60+i*46; x=N/2+math.sin(math.radians(a))*r; y=N/2-math.cos(math.radians(a))*r
            sh=random.uniform(.8,1.25); paste(C,tone(random.choice(L),sh*.92,sh*1.05,sh*.8),x,y,a+(1 if i%2 else -1)*random.uniform(30,70),random.uniform(58,80),random.uniform(130,175))
    C=C.crop((400,400,400+N,400+N)); bleed(C.resize((512,512),Image.LANCZOS)).save(A+'leaf.webp',quality=82,method=6,exact=True)
    # tamarind: feathery compound leaves
    J=cut('jacaranda_tree'); n=J.width; s1=J.crop((int(.16*n),int(.01*n),n,int(.48*n))); s1=s1.rotate(90,expand=True); s2=J.crop((int(.24*n),int(.58*n),n,n)).rotate(-90,expand=True)
    C=Image.new('RGBA',(N+800,N+800))
    for k in range(17):
        sh=random.uniform(.8,1.2); a=k*137.5; r=random.uniform(0,150); h=random.uniform(300,400); paste(C,tone(random.choice([s1,s2]),sh*1.0,sh*1.08,sh*.8),N/2+math.sin(math.radians(a))*r,N/2-math.cos(math.radians(a))*r,a+random.uniform(-15,15),h*.52,h)
    C=C.crop((400,400,400+N,400+N)); bleed(C.resize((512,512),Image.LANCZOS)).save(A+'pinnate.webp',quality=82,method=6,exact=True)
    # arecanut frond: stem along the vertical centre, long narrow drooping leaflets
    W,H=512,1536; C=Image.new('RGBA',(W+800,H+800)); 
    for i in range(46):
        t=i/45; y=H-40-t*(H-150); ln=250*min(1,.55+t*2.2)*(1-.55*max(0,t-.62)/.38)
        for s in(-1,1): sh=random.uniform(.78,1.2); paste(C,tone(random.choice(L[:2]+L[4:5]),sh*.8,sh*1.0,sh*.75),W/2+s*3,y+random.uniform(-6,6),s*(74-36*t+random.uniform(-6,6)),34,ln*random.uniform(.92,1.05))
    st=np.zeros((H,W,4),'uint8'); 
    for y in range(20,H): w=int(2+6*(y/H)); st[y,W//2-w:W//2+w]=(150,160,84,255)
    C.alpha_composite(Image.fromarray(st),(400,400)); C=C.crop((400,400,400+W,400+H)); bleed(C.resize((256,768),Image.LANCZOS)).save(A+'frond.webp',quality=84,method=6,exact=True)
def sky(j):
    k,s=j; im=Image.open(f's/{s}.jpg').convert('RGB'); w,h=im.size; t=np.asarray(im.resize((512,256),Image.BOX).filter(ImageFilter.GaussianBlur(2)),float).sum(2)[:131]; y,x=np.unravel_index(t.argmax(),t.shape)
    im.crop((0,0,w,int(h*.5))).resize((4096,1024),Image.LANCZOS).save(A+k+'.webp',quality=82,method=5); return k,'sun u',x/512,'elev',90-y/256*180
if __name__=='__main__':
    with P(6) as p:
        a=p.map(tex,T); b=p.submit(cards,0); c=p.map(sky,[('sky_day','kloofendal_48d_partly_cloudy_puresky'),('sky_eve','qwantani_sunset_puresky')]); print(list(a)); b.result(); print(list(c))
