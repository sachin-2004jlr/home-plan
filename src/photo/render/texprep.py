import re,numpy as np,os
from PIL import Image
from concurrent.futures import ProcessPoolExecutor as P
src=open('tex.py').read(); T=eval(re.search(r'^T=(\{.*\})$',src,re.M).group(1)); os.makedirs('tx',exist_ok=True)
def go(k):
    s,n,c,q=T[k]; a=np.asarray(Image.open(f'a/t/{s}_Diffuse.jpg').convert('RGB'),np.float32)
    if k in('plaster','fabric','veneer'): g=a.mean(2,keepdims=True); a=g*.6+a*.4
    m=a.mean((0,1)); a=(a/m-1)*q+1; Image.fromarray(np.clip(a*np.array(c,np.float32),0,255).astype('uint8')).save(f'tx/{k}.jpg',quality=94)
    r=np.asarray(Image.open(f'a/t/{s}_Rough.jpg').convert('L'),np.float32); return k,s,round(float(r.mean())/255,3)
if __name__=='__main__':
    import json
    with P(5) as p: L=list(p.map(go,T))
    json.dump({k:[s,r] for k,s,r in L},open('tx/info.json','w')); print(L)
