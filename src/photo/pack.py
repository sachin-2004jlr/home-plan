# python pack.py <developed dir> <spots.json> <site dir> : web-size pictures + distance maps
import sys,os,glob,json,base64,numpy as np
from PIL import Image
from concurrent.futures import ThreadPoolExecutor as P
Image.MAX_IMAGE_PIXELS=None; src,sp,out=sys.argv[1:4]; S=json.load(open(sp)); have=[k for k in S if os.path.exists(f'{src}/{k}.png')]
for d in('full','mid','low'): os.makedirs(f'{out}/pano/{d}',exist_ok=True)
def go(k):
    f=f'{src}/{k}.png'; t=f'{out}/pano/full/{k}.webp'
    if os.path.exists(t) and os.path.getmtime(t)>os.path.getmtime(f): return 0
    im=Image.open(f).convert('RGB'); W=im.width; im.save(t,quality=88,method=4); (im.resize((4096,2048),Image.LANCZOS) if W>4096 else im).save(f'{out}/pano/mid/{k}.webp',quality=86,method=4); im.resize((1536,768),Image.LANCZOS).save(f'{out}/pano/low/{k}.webp',quality=74,method=5); return os.path.getsize(t)
with P(4) as p: n=list(p.map(go,have))
D={}
for k in have:
    z=np.load(f'{src}/{k}_z.npy')[:256,:512]; z=z.reshape(128,2,256,2).min((1,3)).clip(.15,250); D[k]=base64.b64encode(np.round(np.log(z/.15)/np.log(250/.15)*255).astype(np.uint8).tobytes()).decode()
for k in have: S[k]['to']=[t for t in S[k]['to'] if t in have]
json.dump({'spots':{k:S[k] for k in have},'depth':D,'base':'pano/'},open(f'{out}/src/photo/data.json','w'),separators=(',',':')); print(len(have),'spots, new',sum(1 for x in n if x),round(sum(n)/1e6,1),'MB')
