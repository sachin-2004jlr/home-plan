# smaller textures for things that are small in view; roughness/height as single channel
import glob,os
from PIL import Image
from concurrent.futures import ThreadPoolExecutor as P
BIG=('jacaranda','island_tree','Sofa_01','covered_car')
def go(f):
    im=Image.open(f); w=im.size; s=f.replace('\\','/').split('/')
    if s[1]=='t': im=im.convert('L')
    elif s[2] in BIG: return
    lim=2048 if s[1]=='t' else 1024
    if max(w)>lim: im=im.resize((lim,lim),Image.LANCZOS)
    elif s[1]!='t': return
    im.save(f,quality=93) if f.endswith('.jpg') else im.save(f)
with P(8) as p: list(p.map(go,glob.glob('a/t/*_Rough.jpg')+glob.glob('a/t/*_Displacement.jpg')+glob.glob('a/m/*/textures/*')+glob.glob('a/m/*/alpha_*')))
