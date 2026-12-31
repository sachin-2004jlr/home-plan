import bpy,json,math,os,sys,random,numpy as np
from mathutils import Matrix,Vector,Euler
D=os.path.dirname(os.path.abspath(__file__)).replace('\\','/')+'/'; J=json.load(open(D+'out/scene.json')); B=open(D+'out/scene.bin','rb').read(); TI=json.load(open(D+'tx/info.json'))
rng=np.random.default_rng(3); random.seed(3)
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene; C=Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1))); Ci=C.inverted()
lib=bpy.data.collections.new('LIB'); world=bpy.data.collections.new('WORLD'); S.collection.children.link(world)
PX=lambda p:(p-310)/15.1-12.86
# ---------------- node helper ----------------
class N:
    def __init__(s,name):
        s.m=bpy.data.materials.new(name); s.m.use_nodes=True; s.t=s.m.node_tree; s.t.nodes.clear(); s.out=s.n('ShaderNodeOutputMaterial')
    def n(s,k,ins={},**p):
        x=s.t.nodes.new(k)
        for a,v in p.items(): setattr(x,a,v)
        for a,v in ins.items(): s.set(x.inputs[a],v)
        return x
    def set(s,i,v):
        if isinstance(v,bpy.types.NodeSocket): s.t.links.new(v,i)
        elif isinstance(v,bpy.types.Node): s.t.links.new(v.outputs[0],i)
        else: i.default_value=v
    def math(s,op,a,b=0.,c=0.,clamp=False): return s.n('ShaderNodeMath',{0:a,1:b,2:c},operation=op,use_clamp=clamp).outputs[0]
    def mix(s,f,a,b,mode='MIX'):
        x=s.n('ShaderNodeMix',data_type='RGBA',blend_type=mode); s.set(x.inputs[0],f); s.set(x.inputs[6],a); s.set(x.inputs[7],b); return x.outputs[2]
    def img(s,f,vec=None,data=False,ext='REPEAT'):
        i=bpy.data.images.load(f,check_existing=True); i.colorspace_settings.name='Non-Color' if data else 'sRGB'; x=s.n('ShaderNodeTexImage',image=i,extension=ext)
        if vec is not None: s.set(x.inputs[0],vec)
        return x
    def ramp(s,v,a,b,lo=0.,hi=1.): return s.n('ShaderNodeMapRange',{0:v,1:a,2:b,3:lo,4:hi},interpolation_type='SMOOTHSTEP').outputs[0]
    def noise(s,scale,detail=4,vec=None,rough=.55):
        x=s.n('ShaderNodeTexNoise',{'Scale':scale,'Detail':detail,'Roughness':rough}); s.set(x.inputs[0],vec if vec is not None else s.pos()); return x.outputs[0]
    def pos(s): return s.n('ShaderNodeNewGeometry').outputs[0]
    def done(s,sh): s.t.links.new(sh.outputs[0] if isinstance(sh,bpy.types.Node) else sh,s.out.inputs[0]); return s.m
    def bsdf(s,**k): return s.n('ShaderNodeBsdfPrincipled',{a.replace('_',' '):v for a,v in k.items()})
WHITE=(1,1,1,1); lin=lambda h:tuple(((v/255+.055)/1.055)**2.4 if v>10 else v/255/12.92 for v in((h>>16)&255,(h>>8)&255,h&255))+(1,)
MAT={}
def pbr(name,tex=None,rough=.6,tint=WHITE,nor=1.,bevel=0.,metal=0.,vary=.12,coat=0.,sheen=0.,disp=0.,base=None,grime=0.,vc=True,uvk=1.):
    m=N(name); uv=m.n('ShaderNodeTexCoord').outputs[2]
    if uvk!=1: uv=m.n('ShaderNodeVectorMath',{0:uv,3:uvk},operation='SCALE').outputs[0]
    col=base or WHITE; R=rough; norm=None
    if tex:
        s,mr=TI[tex]; col=m.img(f'{D}tx/{tex}.jpg',uv).outputs[0]; r=m.img(f'{D}a/t/{s}_Rough.jpg',uv,True).outputs[0]; R=m.math('MULTIPLY',r,rough/mr,clamp=True); nm=m.n('ShaderNodeNormalMap',{'Strength':nor,'Color':m.img(f'{D}a/t/{s}_nor_gl.jpg',uv,True).outputs[0]}); norm=nm.outputs[0]
    if tint!=WHITE: col=m.mix(1.,col,tint,'MULTIPLY')
    if vc: col=m.mix(1.,col,m.n('ShaderNodeVertexColor',layer_name='Col').outputs[0],'MULTIPLY')
    if vary:
        v=m.ramp(m.noise(.9,6),.3,.7,1-vary,1+vary*.5); col=m.mix(1.,col,m.n('ShaderNodeCombineColor',{0:v,1:v,2:v}).outputs[0],'MULTIPLY'); R=m.math('MULTIPLY',R,m.ramp(m.noise(3.1,7),.3,.72,.8,1.25),clamp=True)
    if grime: # rain splash and dust close to the ground, streaks
        z=m.n('ShaderNodeSeparateXYZ',{0:m.pos()}).outputs[2]; g=m.math('MULTIPLY',m.ramp(z,1.5,0.),m.ramp(m.noise(2.3,8),.3,.65)); col=m.mix(m.math('MULTIPLY',g,grime),col,(.19,.115,.065,1),'MIX')
    if bevel:
        bv=m.n('ShaderNodeBevel',{'Radius':bevel},samples=2)
        if norm is not None: m.t.links.new(norm,bv.inputs[1])
        norm=bv.outputs[0]
    b=m.bsdf(Base_Color=col,Roughness=R,Metallic=metal); 
    if norm is not None: m.t.links.new(norm,b.inputs['Normal'])
    if coat: b.inputs['Coat Weight'].default_value=coat; b.inputs['Coat Roughness'].default_value=.12
    if sheen: b.inputs['Sheen Weight'].default_value=sheen
    MAT[name]=m.done(b); return m
c4=lambda h:lin(h)
pbr('plaster','plaster',.9,nor=.6,bevel=.006,grime=.55,vary=.09); pbr('oxide','concrete',.27,tint=(.5,.12,.08,1),nor=.05,bevel=.006,vary=.28,coat=.25); pbr('cream','cream',.17,nor=.3,vary=.06); pbr('grey','grey',.45,bevel=.004); pbr('stone','stone',.6,nor=.8,bevel=.008,vary=.2)
pbr('laterite','laterite',.93,nor=1.3,bevel=.012,vary=.3,grime=.4); pbr('rubble','rubble',.93,nor=1.4,bevel=.015,vary=.2,grime=.4); pbr('concrete','concrete',.9,bevel=.01,vary=.25,grime=.3); pbr('asphalt','asphalt',.9,vary=.25)
pbr('teak','veneer',.38,tint=c4(0x8a5236),nor=.7,bevel=.004,coat=.12,vary=.2); pbr('oak','veneer',.42,tint=c4(0xc99566),nor=.7,bevel=.004,coat=.1,vary=.15); pbr('wood','wood',.3,nor=.8,coat=.15); pbr('ceiling','wood',.5,nor=.8); pbr('roof','roof',.9,tint=(.35,.3,.28,1)); pbr('earth','earth' if 'earth' in TI else 'soil',1.,nor=1.6,vary=.3)
pbr('paint',None,.5,bevel=.003,vary=.08); pbr('gloss',None,.09,bevel=.006,vary=.03,coat=.4); pbr('metal',None,.28,metal=.95,bevel=.002,vary=.12); pbr('fabric','fabric',.95,nor=1.,sheen=.35,vary=.08); pbr('cloth','fabric',.9,nor=.7,sheen=.3,vary=.05); pbr('bark2','bark2',.95,nor=1.4)
def tile_floor():
    m=N('bath'); uv=m.n('ShaderNodeTexCoord').outputs[2]; b=m.n('ShaderNodeTexBrick',{'Vector':uv,'Color1':(.42,.53,.58,1),'Color2':(.5,.6,.65,1),'Mortar':(.72,.74,.73,1),'Scale':4.,'Mortar Size':.012,'Brick Width':1.,'Row Height':1.,'Bias':0.},offset=0.); bp=m.n('ShaderNodeBump',{'Strength':.35,'Distance':.002,'Height':b.outputs[1]},invert=True); return m.done(m.bsdf(Base_Color=b.outputs[0],Roughness=m.math('MULTIPLY_ADD',b.outputs[1],.5,.1),Normal=bp.outputs[0]))
MAT['bath']=tile_floor()
def glass():
    m=N('glass'); f=m.n('ShaderNodeFresnel',{'IOR':1.5}); lp=m.n('ShaderNodeLightPath'); cam=m.math('MULTIPLY',f.outputs[0],m.math('SUBTRACT',1.,m.math('MAXIMUM',lp.outputs['Is Shadow Ray'],lp.outputs['Is Diffuse Ray']))); return m.done(m.n('ShaderNodeMixShader',{0:cam,1:m.n('ShaderNodeBsdfTransparent',{0:(.93,.96,.95,1)}).outputs[0],2:m.n('ShaderNodeBsdfGlossy',{'Roughness':.01}).outputs[0]}))
MAT['glass']=glass()
def lamp(): m=N('lamp'); return m.done(m.n('ShaderNodeEmission',{0:(1.,.78,.54,1),1:2.6}))
MAT['lamp']=lamp()
import glob
for i in range(1,5):
    m=N(f'pic{i}'); f=(glob.glob(D+f'src/assets/pic{i}.*'))[0]; MAT[f'pic{i}']=m.done(m.bsdf(Base_Color=m.img(f,m.n('ShaderNodeTexCoord').outputs[2]).outputs[0],Roughness=.3,Coat_Weight=1.,Coat_Roughness=.03))
def hill():
    m=N('hill'); n=m.noise(.06,8); c=m.mix(m.ramp(n,.3,.7),(.018,.034,.012,1),(.075,.1,.035,1)); return m.done(m.bsdf(Base_Color=c,Roughness=1.,Normal=m.n('ShaderNodeBump',{'Strength':1.,'Distance':5.,'Height':m.noise(.12,9)}).outputs[0]))
MAT['hill']=hill()
def terracotta(name,inst):
    m=N(name); r=m.n('ShaderNodeObjectInfo').outputs['Random'] if inst else m.noise(2.2,2); base=m.n('ShaderNodeValToRGB',{0:r}); e=base.color_ramp.elements; e[0].color=(.27,.075,.032,1); e[1].color=(.5,.17,.075,1); a=e.new(.12); a.color=(.13,.05,.03,1); a=e.new(.5); a.color=(.4,.115,.05,1)
    n=m.noise(1.1,9,rough=.65); f=m.noise(38,6); c=m.mix(m.math('MULTIPLY',m.ramp(n,.47,.7),.75),base.outputs[0],(.045,.038,.028,1)); c=m.mix(m.math('MULTIPLY',m.ramp(m.noise(6.,7),.6,.75),.45),c,(.16,.17,.1,1)); c=m.mix(m.ramp(f,.2,.8,0.,.3),c,(.62,.32,.2,1)); return m.done(m.bsdf(Base_Color=c,Roughness=.88,Normal=m.n('ShaderNodeBump',{'Strength':.35,'Distance':.004,'Height':f}).outputs[0]))
MAT['tile']=terracotta('tile',True); MAT['ridge']=terracotta('ridge',False)
def leafmat(name,col,rough=.42,trans=.4,vary=True,alpha=None,nor=None,vc=False):
    m=N(name); b=m.bsdf(Base_Color=col(m) if callable(col) else col,Roughness=rough,**{'Specular_IOR_Level':.45}); c=b.inputs['Base Color'].links[0].from_socket if b.inputs['Base Color'].links else col
    if vary: h=m.n('ShaderNodeHueSaturation',{'Color':c,'Hue':m.math('MULTIPLY_ADD',m.n('ShaderNodeObjectInfo').outputs['Random'],.035,.485),'Value':m.math('MULTIPLY_ADD',m.n('ShaderNodeObjectInfo').outputs['Random'],.45,.78)}); c=h.outputs[0]; m.set(b.inputs['Base Color'],c)
    if nor is not None: m.set(b.inputs['Normal'],nor(m))
    t=m.n('ShaderNodeBsdfTranslucent',{0:m.mix(1.,c,(1.25,1.3,.55,1),'MULTIPLY')}); sh=m.n('ShaderNodeMixShader',{0:trans,1:b.outputs[0],2:t.outputs[0]})
    if alpha is not None: sh=m.n('ShaderNodeMixShader',{0:m.math('GREATER_THAN',alpha(m),.4),1:m.n('ShaderNodeBsdfTransparent').outputs[0],2:sh.outputs[0]})
    return m.done(sh)
# ---------------- house, walls, fittings: exact geometry from the plan ----------------
def mesh(name,P,I,U=None,Co=None,mat=None,No=None,smooth=False):
    P=np.asarray(P,np.float32); me=bpy.data.meshes.new(name); n=len(I)//3; me.vertices.add(len(P)); me.vertices.foreach_set('co',P.ravel()); me.loops.add(n*3); me.loops.foreach_set('vertex_index',np.asarray(I,np.int32)); me.polygons.add(n); me.polygons.foreach_set('loop_start',np.arange(0,n*3,3,dtype=np.int32)); me.polygons.foreach_set('loop_total',np.full(n,3,np.int32))
    if U is not None: me.uv_layers.new(name='UVMap').data.foreach_set('uv',np.asarray(U,np.float32)[I].ravel())
    if Co is not None: a=me.color_attributes.new('Col','FLOAT_COLOR','POINT'); a.data.foreach_set('color',np.c_[Co,np.ones(len(Co))].astype(np.float32).ravel())
    if mat: me.materials.append(mat)
    me.update(calc_edges=True); me.validate(clean_customdata=False)
    if No is not None and len(me.loops)==len(I): me.normals_split_custom_set_from_vertices(np.asarray(No,np.float32).tolist())
    elif smooth: me.polygons.foreach_set('use_smooth',np.ones(n,bool))
    return me
def put(me,coll=world,M=None): o=bpy.data.objects.new(me.name,me); coll.objects.link(o); o.matrix_world=M or Matrix(); return o
arr=lambda o,n,t=np.float32:np.frombuffer(B,t,n,o)
for m in J['meshes']:
    l,k=m['name'].split('|')
    if k in('bark2',): continue
    v=m['v']; f=lambda q,c:arr(m[q],v*c).reshape(-1,c) if m[q]>=0 else None; P=f('P',3); P=np.c_[P[:,0],-P[:,2],P[:,1]]; Q=f('N',3); Q=np.c_[Q[:,0],-Q[:,2],Q[:,1]] if Q is not None else None; I=arr(m['I'],m['i'],np.uint32).astype(np.int32)
    if k=='roof': P=P.copy(); P[:,2]-=.05
    col=f('C',3); o=put(mesh(l+'_'+k,P,I,f('U',2),col if col is not None else np.ones((v,3)),MAT['ridge' if l=='roof' and k=='paint' else k],Q))
    if k=='lamp': o.visible_shadow=o.visible_diffuse=o.visible_glossy=False
    if k=='glass': o.visible_diffuse=False
print('house ok',flush=True)
# ---------------- instancing through geometry nodes ----------------
def group(name,objs):
    c=bpy.data.collections.new(name); lib.children.link(c)
    for i,o in enumerate(objs):
        for q in list(o.users_collection): q.objects.unlink(o)
        o.name=f'{name}_{i:03d}'; c.objects.link(o)
    return c
def scatter(name,coll,pos,rot,scale,pick):
    pos=np.asarray(pos,np.float32).reshape(-1,3); n=len(pos); me=bpy.data.meshes.new(name); me.vertices.add(n); me.vertices.foreach_set('co',pos.ravel())
    for a,t,v in(('rot','FLOAT_VECTOR',rot),('scl','FLOAT_VECTOR',scale)): me.attributes.new(a,t,'POINT').data.foreach_set('vector',np.asarray(v,np.float32).ravel())
    me.attributes.new('pick','INT','POINT').data.foreach_set('value',np.asarray(pick,np.int32)); o=put(me); g=bpy.data.node_groups.new(name,'GeometryNodeTree'); g.interface.new_socket('G',in_out='INPUT',socket_type='NodeSocketGeometry'); g.interface.new_socket('G',in_out='OUTPUT',socket_type='NodeSocketGeometry')
    A=g.nodes.new; L=g.links.new; i=A('NodeGroupInput'); e=A('NodeGroupOutput'); ci=A('GeometryNodeCollectionInfo'); ci.inputs[0].default_value=coll; ci.inputs[1].default_value=True; ci.inputs[2].default_value=True; s=A('GeometryNodeInstanceOnPoints'); s.inputs['Pick Instance'].default_value=True
    def at(nm,t): x=A('GeometryNodeInputNamedAttribute'); x.data_type=t; x.inputs[0].default_value=nm; return x.outputs[0]
    er=A('FunctionNodeEulerToRotation'); L(at('rot','FLOAT_VECTOR'),er.inputs[0]); mp=A('GeometryNodeMeshToPoints'); L(i.outputs[0],mp.inputs[0]); L(mp.outputs[0],s.inputs[0]); L(ci.outputs[0],s.inputs['Instance']); L(er.outputs[0],s.inputs['Rotation']); L(at('scl','FLOAT_VECTOR'),s.inputs['Scale']); L(at('pick','INT'),s.inputs['Instance Index']); L(s.outputs[0],e.inputs[0]); o.modifiers.new('S','NODES').node_group=g; return o
rz=lambda n:np.c_[np.zeros(n),np.zeros(n),rng.uniform(0,6.283,n)]
one=lambda s:np.repeat(np.asarray(s,np.float32)[:,None],3,1)
# ---------------- roof tiles, one by one ----------------
def tile_mesh():
    W,L=.232,.40; nx=16; ys=[0,.012,.03,L*.5,L]; prof=lambda u:.012*math.exp(-((u-.06)/.055)**2)*1.9+.014*math.exp(-((u-.52)/.09)**2)+.012*math.exp(-((u-.97)/.05)**2)*1.7; P=[];I=[]
    for j,y in enumerate(ys):
        for i in range(nx+1): u=i/nx; P.append((u*W-W/2,-y,prof(u)+.03*(y/L)+(.004 if j==2 else 0)))
    nb=len(P); P+=[(p[0],p[1]-.001,p[2]-.016) for p in P[(len(ys)-1)*(nx+1):]]
    for j in range(len(ys)): 
        for i in range(nx): a=j*(nx+1)+i; b=a+nx+1; I+=[a,b,b+1,a,b+1,a+1]
    return mesh('tile',P,I,mat=MAT['tile'],smooth=True)
tc=group('tiles',[put(tile_mesh(),lib)]); TP=[];TR=[]
for r in J['roofq']:
    q=[C@Vector(p) for p in r['q']]; n=(q[1]-q[0]).cross(q[3]-q[0]).normalized(); n=-n if n.z<0 else n; d=Vector((0,0,-1)); d=(d-n*d.dot(n)).normalized(); e=n.cross(d)*-1; o=q[0]; pts=[((p-o).dot(e),(p-o).dot(d)) for p in q]; R=Matrix((e,-d,e.cross(-d))).transposed()
    if R.determinant()<0 or R.col[2].z<0: e=-e; pts=[(-a,b) for a,b in pts]; R=Matrix((e,-d,e.cross(-d))).transposed()
    ang=R.to_euler(); u0,u1=min(p[0] for p in pts),max(p[0] for p in pts); v0,v1=min(p[1] for p in pts),max(p[1] for p in pts)
    def inside(x,y):
        s=0
        for i in range(4):
            a,b=pts[i],pts[(i+1)%4]; c=(b[0]-a[0])*(y-a[1])-(b[1]-a[1])*(x-a[0]); ln=math.hypot(b[0]-a[0],b[1]-a[1]); c/=ln
            if s==0: s=1 if sum((b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]) for p in pts)>0 else -1
            if c*s<.02: return False
        return True
    row=0; v=v1+.04
    while v>v0:
        u=u0+(.105 if row%2 else 0)
        while u<u1+.2:
            if inside(u,min(v-.16,v1-.05)): p=o+e*u+d*(v-.32)+n*(.012+random.uniform(-.003,.003)); TP.append(p); TR.append((ang.x+random.uniform(-.01,.01),ang.y,ang.z+random.uniform(-.012,.012)))
            u+=.21
        v-=.31; row+=1
scatter('roof_tiles',tc,TP,TR,np.ones((len(TP),3)),np.zeros(len(TP))); print('tiles',len(TP),flush=True)
# ---------------- scanned models ----------------
LOADED={}
def fixmat(src,name,mt,out):
    g=json.load(open(f'{D}a/m/{src}/{src}.gltf')); gm=next((x for x in g['materials'] if x['name']==mt.name.split('.')[0]),None) or next((x for x in g['materials'] if mt.name.startswith(x['name'])),None); 
    uri=lambda t:f"{D}a/m/{src}/"+g['images'][g['textures'][t['index']]['source']]['uri'] if t else None; pb=gm.get('pbrMetallicRoughness',{}); d=uri(pb.get('baseColorTexture')); arm=uri(pb.get('metallicRoughnessTexture')); nr=uri(gm.get('normalTexture')); nm=gm['name']
    if 'glass' in nm: return MAT['glass']
    if 'flame' in nm: m=N(nm); return m.done(m.n('ShaderNodeEmission',{0:(1,.5,.15,1),1:12.}))
    al=[f for f in glob.glob(f'{D}a/m/{src}/alpha_*') if 'glass' not in f]; al=[f for f in al if ('leaves' not in f and 'bristles' not in f) or ('leaves' in f and 'leaves' in nm) or ('bristles' in f and 'bristles' in nm)]
    uvs=lambda m:m.n('ShaderNodeTexCoord').outputs[2]; plant=any(k in src for k in('tree','grass','shrub','fern','plant','calath','anthur','periw','gazan','weed','dandel','pachira')) and not any(k in nm for k in('pot','bark','trunk','branches'))
    if src=='potted_plant_04': plant=False
    if src=='island_tree_02' and nm=='island_tree_02': plant=False
    if plant:
        k=(.8,1.0,.6,1) if 'tree' in src else (.95,1.05,.75,1)
        return leafmat(nm,lambda m:m.mix(1.,m.img(d,uvs(m)).outputs[0],k,'MULTIPLY'),.5,.32,True,(lambda m:m.img(al[0],uvs(m),True).outputs[0]) if al else None,(lambda m:m.n('ShaderNodeNormalMap',{'Color':m.img(nr,uvs(m),True).outputs[0]}).outputs[0]) if nr else None)
    m=N(nm); c=m.img(d,uvs(m)).outputs[0] if d else tuple(pb.get('baseColorFactor',WHITE))
    k={'covered_car':2.1,'Sofa_01':1.3}.get(src); 
    if k: c=m.mix(1.,c,(k,k,k,1),'MULTIPLY')
    b=m.bsdf(Base_Color=c,Roughness=.5)
    if arm and os.path.exists(arm): s=m.n('ShaderNodeSeparateColor',{0:m.img(arm,uvs(m),True).outputs[0]}); m.set(b.inputs['Roughness'],s.outputs[1]); m.set(b.inputs['Metallic'],s.outputs[2])
    if nr: m.set(b.inputs['Normal'],m.n('ShaderNodeNormalMap',{'Color':m.img(nr,uvs(m),True).outputs[0]}).outputs[0])
    sh=b
    if al: sh=m.n('ShaderNodeMixShader',{0:m.math('GREATER_THAN',m.img(al[0],uvs(m),True).outputs[0],.4),1:m.n('ShaderNodeBsdfTransparent').outputs[0],2:b.outputs[0]})
    return m.done(sh)
def load(src):
    if src in LOADED: return LOADED[src]
    old=set(bpy.data.objects); oi=set(bpy.data.materials); bpy.ops.import_scene.gltf(filepath=f'{D}a/m/{src}/{src}.gltf'); new=[o for o in bpy.data.objects if o not in old]; out=[]; done={}
    for o in new:
        if o.type!='MESH': continue
        o.data.transform(o.matrix_world)
        for i,mt in enumerate(o.data.materials):
            if mt.name not in done: done[mt.name]=fixmat(src,o.name,mt,out)
            o.data.materials[i]=done[mt.name]
        o.parent=None; o.matrix_world=Matrix(); [c.objects.unlink(o) for c in list(o.users_collection)]; o.use_fake_user=True; out.append(o)
    for o in new:
        if o.type!='MESH': bpy.data.objects.remove(o)
    LOADED[src]=out; return out
def bounds(os_):
    a=np.concatenate([np.array([v for v in (o.data.vertices[0].co,)]) if False else co(o) for o in os_]); return a.min(0),a.max(0)
def co(o): a=np.empty(len(o.data.vertices)*3,np.float32); o.data.vertices.foreach_get('co',a); return a.reshape(-1,3)
def joined(name,os_,ctr=None,base=None):
    lo,hi=bounds([o for o in os_ if 'dirt' not in o.name] or os_); c=Vector(((lo[0]+hi[0])/2,(lo[1]+hi[1])/2,lo[2] if base is None else base)); dup=[]
    for o in os_: q=o.copy(); q.data=o.data.copy(); q.data.transform(Matrix.Translation(-c)); lib.objects.link(q); dup.append(q)
    if len(dup)>1:
        S.collection.children.link(lib) if lib.name not in S.collection.children else None
        with bpy.context.temp_override(active_object=dup[0],selected_editable_objects=dup,selected_objects=dup,object=dup[0]): bpy.ops.object.join()
    dup[0].name=name; return dup[0]
variants=lambda src,flt=None:[joined(src+'_v',[o]) for o in load(src) if not flt or flt in o.name]
FL={'crop_a':('weed_plant_02','_02_b'),'crop_b':('weed_plant_02','_02_d'),'sorrel_s':('shrub_sorrel_01','_01_f')}; SKIP={'potted_plant_02':None}; PM={}
for k,L in J['placed']:
    l,name=k.split('|'); src,flt=FL.get(name,(name,None))
    if name not in PM: PM[name]=group('m_'+name,[joined(name,[o for o in load(src) if not flt or flt in o.name],base=0. if name=='potted_plant_02' else None)])
    pp,rr,ss=[],[],[]
    for m,_ in L:
        M=C@Matrix([m[i::4] for i in range(4)])@Ci; t,r,s=M.decompose(); pp.append(t); rr.append(r.to_euler()); ss.append(s)
    scatter('p_'+k.replace('|','_'),PM[name],pp,rr,ss,np.zeros(len(pp)))
print('models ok',flush=True)
# ---------------- arecanut palms, every leaflet modelled ----------------
def palmleaf(m):
    uv=m.n('ShaderNodeSeparateXYZ',{0:m.n('ShaderNodeTexCoord').outputs[2]}); v=m.ramp(m.math('SINE',m.math('MULTIPLY',uv.outputs[0],38.)),-1.,1.,.85,1.1); c=m.mix(uv.outputs[1],(.052,.115,.018,1),(.1,.16,.026,1)); c=m.mix(m.ramp(m.math('ADD',uv.outputs[1],m.math('MULTIPLY',m.noise(5.),.35)),1.08,1.25),c,(.3,.22,.06,1)); return m.mix(1.,c,m.n('ShaderNodeCombineColor',{0:v,1:v,2:v}).outputs[0],'MULTIPLY')
MAT['palm']=leafmat('palm',palmleaf,.36,.36); MAT['palmdry']=leafmat('palmdry',(.26,.16,.075,1),.8,.2)
def trunkmat():
    m=N('ptrunk'); z=m.n('ShaderNodeSeparateXYZ',{0:m.n('ShaderNodeTexCoord').outputs[3]}); h=m.math('ADD',z.outputs[2],m.math('MULTIPLY',m.noise(7.,3,m.n('ShaderNodeTexCoord').outputs[3]),.05)); r=m.math('FRACT',m.math('DIVIDE',h,.135)); ring=m.ramp(m.math('ABSOLUTE',m.math('SUBTRACT',r,.5)),.41,.5); n=m.noise(9.,8,m.n('ShaderNodeTexCoord').outputs[3]); c=m.mix(m.ramp(n,.35,.65),(.2,.18,.14,1),(.42,.4,.34,1)); c=m.mix(m.math('MULTIPLY',m.ramp(m.noise(2.4,5,m.n('ShaderNodeTexCoord').outputs[3]),.55,.7),.6),c,(.11,.15,.07,1)); c=m.mix(m.ramp(z.outputs[2],4.5,9.),c,(.13,.19,.06,1)); c=m.mix(ring,c,(.5,.47,.4,1)); return m.done(m.bsdf(Base_Color=c,Roughness=.85,Normal=m.n('ShaderNodeBump',{'Strength':.5,'Distance':.006,'Height':m.math('ADD',m.math('MULTIPLY',ring,-1.),n)}).outputs[0]))
MAT['ptrunk']=trunkmat()
def solidmat(n,c,r=.5,var=.2): m=N(n); return m.done(m.bsdf(Base_Color=m.mix(m.ramp(m.noise(14.,5),.3,.7),tuple(v*(1-var) for v in c[:3])+(1,),c),Roughness=r))
MAT['shaft']=solidmat('shaft',(.13,.22,.05,1),.35); MAT['nut']=solidmat('nut',(.55,.17,.025,1),.35,.4); MAT['nutg']=solidmat('nutg',(.12,.2,.04,1),.35); MAT['rachis']=solidmat('rachis',(.2,.26,.07,1),.45)
class Geo:
    def __init__(s): s.P=[];s.I=[];s.U=[];s.m=[];s.mats=[]
    def add(s,P,I,U,mat):
        b=len(s.P); s.P+=P; s.U+=U; s.I+=[b+i for i in I]; 
        if mat not in s.mats: s.mats.append(mat)
        s.m+=[s.mats.index(mat)]*(len(I)//3)
    def tube(s,pts,rad,mat,k=8):
        P=[];U=[];I=[]
        for i,(p,r) in enumerate(zip(pts,rad)):
            t=(pts[min(i+1,len(pts)-1)]-pts[max(i-1,0)]).normalized(); a=t.cross(Vector((0,1,.01))).normalized(); b=t.cross(a)
            for j in range(k+1): w=j/k*6.2832; P.append(p+a*math.cos(w)*r+b*math.sin(w)*r); U.append((j/k,i))
        for i in range(len(pts)-1):
            for j in range(k): q=i*(k+1)+j; I+=[q,q+1,q+k+2,q,q+k+2,q+k+1]
        s.add(P,I,U,mat)
    def obj(s,name): me=mesh(name,[tuple(p) for p in s.P],np.array(s.I),s.U,smooth=True); [me.materials.append(MAT[m]) for m in s.mats]; me.polygons.foreach_set('material_index',np.array(s.m,np.int32)); return put(me,lib)
def frond(g,o,az,up,L,mat,R,droop=1.55,flat=False):
    n=14; pts=[]; p=Vector(o); an=up; tan=[]
    for i in range(n+1):
        d=Vector((math.cos(az)*math.cos(an),math.sin(az)*math.cos(an),math.sin(an))); pts.append(p.copy()); tan.append(d); p=p+d*L/n; an-=droop/n*(.45+i/n*1.1) if not flat else 0.
        if flat: an=.06*math.sin(i)
    g.tube(pts,[.022*(1-.85*i/n)+.002 for i in range(n+1)],'rachis' if mat=='palm' else mat,5); nl=44
    for i in range(nl):
        t=.1+.9*i/(nl-1); f=t*n; k=min(n-1,int(f)); b=pts[k].lerp(pts[k+1],f-k); d=tan[k].lerp(tan[k+1],f-k).normalized(); side=d.cross(Vector((0,0,1))).normalized(); nrm=side.cross(d); ln=(.62*math.sin(math.pi*min(1,.18+t*.75))**.6*(1. if t<.93 else .75))*L/2.3
        for s in(-1,1):
            a=math.radians(62-34*t+R.uniform(-7,7)); dr=(side*s*math.sin(a)+d*math.cos(a)+nrm*(R.uniform(.12,.34) if not flat else 0)).normalized(); w=.027*R.uniform(.8,1.15)*(1.5 if t>.95 else 1); q=b.copy(); P=[];U=[];I=[]; m=5; sag=R.uniform(.5,1.15)*(0.15 if flat else 1); ld=ln*R.uniform(.88,1.08)
            for j in range(m+1):
                u=j/m; ww=w*(.35+1.3*u if u<.3 else (.95 if u<.65 else .95*(1-(u-.65)/.35)+.04)); wd=(dr.cross(nrm)).normalized(); P+=[q-wd*ww+nrm*.006,q-nrm*.004,q+wd*ww+nrm*.006]; U+=[(0,u),(.5,u),(1,u)]; q=q+dr*ld/m; dr=(dr+Vector((0,0,-1))*sag*.33*(u+.25)).normalized()
                if j<m: z=j*3; I+=[z,z+1,z+4,z,z+4,z+3,z+1,z+2,z+5,z+1,z+5,z+4]
            g.add(P,I,U,mat)
def areca(H,seed):
    R=random.Random(seed); g=Geo(); bx,by=R.uniform(-.25,.25),R.uniform(-.25,.25); pt=lambda t:Vector((bx*t*t,by*t*t,H*t)); g.tube([pt(i/16)-Vector((0,0,.05*(i==0))) for i in range(17)],[.078*(1.45 if i==0 else 1.12 if i==1 else 1-.28*i/16) for i in range(17)],'ptrunk',14); T=pt(1)
    g.tube([T+Vector((0,0,z)) for z in(-.02,.06,.25,.6,.95,1.1)],[.06,.082,.088,.074,.05,.036],'shaft',12); n=R.choice([8,9,9,10])
    for i in range(n): frond(g,T+Vector((0,0,1.02-.05*i)),i*2.4+R.uniform(-.2,.2),1.35-i*.135+R.uniform(-.06,.06),R.uniform(2.0,2.45),'palm',R)
    if R.random()<.7: frond(g,T+Vector((0,0,.1)),R.uniform(0,6),-.6,2.1,'palmdry',R,.9)
    for b in range(R.choice([2,3])):
        a=b*2.2+R.uniform(0,1); ax=Vector((math.cos(a),math.sin(a),0)); mt='nut' if b%2==0 else 'nutg'
        for s in range(9):
            d=(ax*R.uniform(.5,1)+Vector((-ax.y,ax.x,0))*R.uniform(-.5,.5)).normalized(); q=[T+ax*.06+Vector((0,0,-.05)),T+d*.2+Vector((0,0,-.12)),T+d*.3+Vector((0,0,-.35-R.uniform(0,.15)))]; g.tube(q,[.008,.005,.003],'rachis',4)
            for k in range(7):
                c=q[1].lerp(q[2],k/6)+Vector((R.uniform(-.035,.035),R.uniform(-.035,.035),0)); P=[];U=[];I=[]
                for i in range(6):
                    for j in range(8): th=i/5*math.pi; ph=j/7*6.2832; P.append(c+Vector((.02*math.sin(th)*math.cos(ph),.02*math.sin(th)*math.sin(ph),.029*math.cos(th)))); U.append((0,0))
                for i in range(5):
                    for j in range(7): z=i*8+j; I+=[z,z+8,z+9,z,z+9,z+1]
                g.add(P,I,U,mt)
    return g.obj('areca')
pal=group('areca',[areca(h,i) for i,h in enumerate((7.6,8.3,8.9,9.5,8.0))]); L=[o for k in range(3) for o in J['scat'][k]]; n=len(L)
scatter('palms',pal,[(o['x'],-o['z'],0) for o in L],np.c_[rng.normal(0,.018,(n,2)),[o['r'] for o in L]],one([o['s'] for o in L]),rng.integers(0,5,n))
g=Geo(); frond(g,Vector((0,0,.04)),0,0,2.2,'palmdry',random.Random(5),flat=True); fd=[g.obj('fd')]; g=Geo(); frond(g,Vector((0,0,.05)),0,0,1.8,'palmdry',random.Random(6),flat=True); fd.append(g.obj('fd')); fall=group('fallen',fd)
print('palms ok',n,flush=True)
# ---------------- trees ----------------
def scaled(src,H,flt=None):
    o=joined(src,load(src)); lo,hi=bounds([o]); print(src,'size',(hi-lo).round(2),len(o.data.polygons)); return o,H/float(hi[2]-lo[2])
def thin(o,keep,grow):
    # drop whole leaves at random and enlarge the rest slightly: same look, a third of the memory
    me=o.data; n=len(me.polygons); mi=np.empty(n,np.int32); me.polygons.foreach_get('material_index',mi); names=[m.name for m in me.materials]; leaf=np.isin(mi,[i for i,a in enumerate(names) if 'leaves' in a]); nv=len(me.vertices); ls=np.empty(n,np.int32); me.polygons.foreach_get('loop_start',ls); lv=np.empty(len(me.loops),np.int32); me.loops.foreach_get('vertex_index',lv); T=lv.reshape(-1,3); lab=np.arange(nv,dtype=np.int32); F=T[leaf]
    P=co(o); key=np.unique((P*4000).round().astype(np.int64),axis=0,return_inverse=True)[1].ravel(); first=np.full(key.max()+1,nv,np.int64); np.minimum.at(first,key,np.arange(nv)); lab=first[key].astype(np.int32)
    for _ in range(60):
        m=lab[F].min(1); new=lab.copy(); [np.minimum.at(new,F[:,j],m) for j in range(3)]; new=new[new]
        if (new==lab).all(): break
        lab=new
    r=rng.random(nv); kf=~leaf|(r[lab[T[:,0]]]<keep); lf=kf&leaf; used=np.zeros(nv,bool); used[T[lf].ravel()]=True; cnt=np.bincount(lab[used],minlength=nv).clip(1); ctr=np.stack([np.bincount(lab[used],P[used,j],nv)/cnt for j in range(3)],1); P[used]=ctr[lab[used]]+(P[used]-ctr[lab[used]])*grow
    uv=np.empty(len(me.loops)*2,np.float32); me.uv_layers[0].data.foreach_get('uv',uv); UV=np.zeros((nv,2),np.float32); UV[lv]=uv.reshape(-1,2); T2=T[kf]; u,inv=np.unique(T2.ravel(),return_inverse=True); me2=mesh(o.name+'_t',P[u],inv.astype(np.int32),UV[u],smooth=True); [me2.materials.append(m) for m in me.materials]; me2.polygons.foreach_set('material_index',mi[kf]); print('leaves',len(np.unique(lab[F])),'faces',n,'->',len(T2)); q=bpy.data.objects.new(o.name+'_t',me2); lib.objects.link(q); bpy.data.objects.remove(o); bpy.data.meshes.remove(me); return q
def scaled(src,H,flt=None):
    o=joined(src,load(src)); [bpy.data.objects.remove(x) for x in LOADED.pop(src)]; o=thin(o,*((.34,1.55) if src[0]=='j' else (.5,1.3))); lo,hi=bounds([o]); print(src,'size',(hi-lo).round(2),len(o.data.polygons)); return o,H/float(hi[2]-lo[2])
isl,ks=scaled('island_tree_02',1.); jac,kj=scaled('jacaranda_tree',1.); ti,tj=group('isl',[isl]),group('jac',[jac])
tm=next(t for t in J['trees'] if t['mat']=='pinnate')['m']; scatter('tamarind',tj,[(tm[12],-tm[14],.35)],[(0,0,1.)],one([10.5*kj]),[0])
big=[(o,7.2) for k in(3,4) for o in J['scat'][k]]; scatter('gardentrees',ti,[(o['x'],-o['z'],0) for o,_ in big],[(0,0,o['r']) for o,_ in big],one([h*o['s']*ks for o,h in big]),[0]*len(big))
far=[o for k in(5,6,7) for o in J['scat'][k]]; nf=len(far); mixj=[i%4==0 for i in range(nf)]
for nm,c,k,sel in(('far1',ti,ks,False),('far2',tj,kj,True)):
    q=[o for o,b in zip(far,mixj) if b==sel]; scatter(nm,c,[(o['x'],-o['z'],-.1) for o in q],[(0,0,o['r']) for o in q],one([8.*o['s']*k for o in q]),[0]*len(q))
# belts of trees behind the plot, so the view ends in greenery and not at a bare plain
P=[]
while len(P)<5200:
    a=rng.uniform(0,6.283); r=70+490*rng.random()**1.25; x,z=22+math.cos(a)*r,-28+math.sin(a)*r
    if 40<z<78 and abs(x)<500 or(-27<x<72 and -112<z<62) or math.sin(x*.035+1)+math.sin(z*.041)+rng.uniform(-.9,.9)<.1: continue
    P.append((x,-z,-.2+max(0,(r-430)*.05)))
n=len(P); P=np.array(P); j=rng.random(n)<.4; h=rng.uniform(6.5,12.5,n); scatter('belt',ti,P[~j],rz((~j).sum()),one(h[~j]*ks),np.zeros((~j).sum())); scatter('belt2',tj,P[j],rz(j.sum()),one(h[j]*1.15*kj),np.zeros(j.sum())); q=[(x+rng.normal(0,.3),y+rng.normal(0,.3),0) for bx,by,w,d in((-95,40,52,60),(85,-20,60,70),(-60,-110,60,45),(40,-120,70,40)) for x in np.arange(bx,bx+w,3.) for y in np.arange(by,by+d,3.)]; q=[p for p in q if not(-79<p[1]<-42) and not(-24<p[0]<69 and -60<p[1]<108)]; nq=len(q); scatter('palmbelt',pal,q,rz(nq),one(rng.uniform(.9,1.15,nq)),rng.integers(0,5,nq))
# ---------------- shrubs, flowers, grass ----------------
sh=variants('shrub_02')+variants('shrub_04')+variants('shrub_03')+variants('calathea_orbifolia_01')[:3]+variants('anthurium_botany_01')[:3]; hs=[float(bounds([o])[1][2]) for o in sh]; print('shrub h',[round(h,2) for h in hs]); shc=group('shrubs',sh); L=[o for k in(8,9,10) for o in J['scat'][k]]; pp,ss,pk,rr=[],[],[],[]
for o in L:
    for j in range(3): k=random.randrange(len(sh)); pp.append((o['x']+random.uniform(-.35,.35)*(j>0),-o['z']+random.uniform(-.35,.35)*(j>0),0)); s=min(6.,(1.05 if j==0 else .7)*o['s']/hs[k]); ss.append(s); pk.append(k)
scatter('shrubbery',shc,pp,rz(len(pp)),one(ss),pk)
flo=variants('flower_gazania')+variants('periwinkle_plant'); fh=[float(bounds([o])[1][2]) for o in flo]; fc=group('flowers',flo); pp,ss,pk=[],[],[]
for o in J['scat'][11]:
    for j in range(6): k=random.randrange(len(flo)); pp.append((o['x']+random.gauss(0,.28),-o['z']+random.gauss(0,.2),0)); ss.append(min(3.,random.uniform(.22,.38)/fh[k])); pk.append(k)
scatter('flowerbeds',fc,pp,rz(len(pp)),one(ss),pk)
pots=[t for t in J['trees'] if t['mat']=='leaf']; ex=variants('anthurium_botany_01')[:3]; eh=[float(bounds([o])[1][2]) for o in ex]; scatter('courtpots',group('courtpot',ex),[(t['m'][12],-t['m'][14],t['m'][13]+.24) for t in pots],rz(len(pots)),one([.55/eh[i%3] for i in range(len(pots))]),[i%3 for i in range(len(pots))])
im=bpy.data.images.load(D+'out/mask.png'); MW,MH=im.size; mk=np.empty(MW*MH*4,np.float32); im.pixels.foreach_get(mk); mk=mk.reshape(MH,MW,4)[::-1,:,:3].max(2); poly=np.array(J['poly'])
def inpoly(x,z):
    r=np.zeros(len(x),bool); q=poly; j=len(q)-1
    for i in range(len(q)):
        with np.errstate(divide='ignore',invalid='ignore'): r^=((q[i,1]>z)!=(q[j,1]>z))&(x<(q[j,0]-q[i,0])*(z-q[i,1])/(q[j,1]-q[i,1])+q[i,0])
        j=i
    return r
def spots(n,x0,x1,z0,z1,lim=.12):
    x=rng.uniform(x0,x1,n); z=rng.uniform(z0,z1,n); u=((x+45)/140*MW).astype(int).clip(0,MW-1); v=((z+125)/190*MH).astype(int).clip(0,MH-1); sz=lambda q:0; ok=inpoly(x,z)&(mk[v,u]<lim)&~((abs(x)<13.3)&(z>-14.3)&(z<15.4))&~((x>12)&(x<16)&(z>3.5)&(z<11.2))&~(np.hypot(x-tm[12],z-tm[14])<1.5)&~(np.hypot(x-PX(813),z-36.8)<1.1)&~((x>57)&(z>-25)); return x[ok],z[ok]
gm=variants('grass_medium_02')+[o for o in variants('grass_bermuda_01')]; gh=[bounds([o]) for o in gm]; print('grass',len(gm),[(round(float((h-l)[0]),2),round(float(h[2]),2),len(o.data.polygons)) for (l,h),o in zip(gh,gm)]); gc=group('grass',gm); tall=[i for i in range(5)]; low=[i for i in range(5,len(gm)) if len(gm[i].data.polygons)>=8]
def grass(nm,n,box,pt,s0,s1,lim=.12):
    x,z=spots(n,*box,lim); m=len(x); t=rng.random(m)<pt; pk=np.where(t,rng.choice(tall,m),rng.choice(low,m) if low else 0); s=rng.uniform(s0,s1,m); scatter(nm,gc,np.c_[x,-z,np.zeros(m)],rz(m),np.c_[s,s,s*rng.uniform(.7,1.1,m)],pk); print(nm,m)
grass('lawn',620000,(-20.4,21.3,-27,55),.4,.45,.95); grass('eastlawn',330000,(20.5,66,-27.5,-5),.35,.45,.95); grass('farmgrass',110000,(-20.5,66,-105,-26),.45,.6,1.3)
# rough field across the road, thick near the gate and thinning with distance
n=150000; x=16+rng.normal(0,26,n); z=62.6+rng.exponential(13,n); ok=(z<120); x,z=x[ok],z[ok]; m=len(x); t=rng.random(m)<.7; s=rng.uniform(.7,1.7,m)*(1+(z-62)/40); scatter('field',gc,np.c_[x,-z,np.zeros(m)],rz(m),np.c_[s,s,s*rng.uniform(.7,1.2,m)],np.where(t,rng.choice(tall,m),rng.choice(low,m)))
n=260; x=16+rng.normal(0,30,n); z=65+rng.exponential(16,n); k=rng.integers(0,len(sh),n); scatter('fieldbush',shc,np.c_[x,-z,np.zeros(n)],rz(n),one(np.minimum(5,rng.uniform(.4,1.3,n)/np.array(hs)[k])),k)
# neighbours' land and the verge outside the wall
n=170000; x=rng.uniform(-45,50,n); z=rng.uniform(-40,58,n); ok=~inpoly(x,z)&~((x>-7.5)&(x<5)&(z>22)&(z<35))&~((x>-17.2)&(x<0)&(z>22.5)&(z<34.1))&~((z>54)); dn=np.clip(1.35-np.maximum(np.abs(x)-20,0)/22,.12,1); ok&=rng.random(n)<dn; x,z=x[ok],z[ok]; m=len(x); t=rng.random(m)<.6; s=rng.uniform(.6,1.5,m); scatter('verge',gc,np.c_[x,-z,np.zeros(m)],rz(m),np.c_[s,s,s*rng.uniform(.6,1.1,m)],np.where(t,rng.choice(tall,m),rng.choice(low,m))); print('verge',m)
n=900; x=rng.uniform(-70,95,n); z=rng.uniform(-125,56,n); ok=~inpoly(x,z)&~((x>-18)&(x<14)&(z>18)); x,z=x[ok],z[ok]; m=len(x); k=rng.integers(0,8,m); scatter('wildbush',shc,np.c_[x,-z,np.zeros(m)],rz(m),one(rng.uniform(.7,1.9,m)/np.array(hs)[k]),k)
x,z=spots(1500,-20.5,66,-105,-27); m=len(x); scatter('fronds',fall,np.c_[x,-z,np.full(m,.03)],rz(m),one(rng.uniform(.75,1.05,m)),rng.integers(0,2,m))
wd=variants('weed_plant_02')+variants('dandelion_01')+variants('fern_02'); wc=group('weeds',wd); x,z=spots(9000,-20.5,66,-105,-22); m=len(x); scatter('weedy',wc,np.c_[x,-z,np.zeros(m)],rz(m),one(rng.uniform(.8,2.,m)),rng.integers(0,len(wd),m))
db=variants('bark_debris_01'); dc=group('debris',db); x,z=spots(2600,-20.5,66,-105,-22); m=len(x); scatter('debrisy',dc,np.c_[x,-z,np.zeros(m)],rz(m),one(rng.uniform(.5,1.,m)),rng.integers(0,len(db),m))
print('plants ok',flush=True)
# ---------------- ground ----------------
def ground():
    m=N('ground'); p=m.pos(); s=m.n('ShaderNodeSeparateXYZ',{0:p}); x,y=s.outputs[0],s.outputs[1]; T=lambda f,k,data=False,rot=0.:m.img(f,m.n('ShaderNodeMapping',{0:p,2:(0,0,rot),3:(1/k,)*3}).outputs[0],data).outputs[0]
    e=m.n('ShaderNodeVectorMath',{0:m.n('ShaderNodeTexNoise',{0:p,'Scale':.9,'Detail':5.}).outputs[1],1:(.5,.5,.5)},operation='SUBTRACT').outputs[0]; e=m.n('ShaderNodeVectorMath',{0:e,3:1.1},operation='SCALE').outputs[0]; q=m.n('ShaderNodeSeparateXYZ',{0:m.n('ShaderNodeVectorMath',{0:p,1:e}).outputs[0]}); uv=m.n('ShaderNodeCombineXYZ',{0:m.math('DIVIDE',m.math('ADD',q.outputs[0],45.),140.),1:m.math('SUBTRACT',1.,m.math('DIVIDE',m.math('ADD',m.math('MULTIPLY',q.outputs[1],-1.),125.),190.))})
    k=m.n('ShaderNodeSeparateColor',{0:m.img(D+'out/mask.png',uv,True,'CLIP').outputs[0]}); fine=m.noise(3.,7); mid=m.noise(.5,5); big=m.noise(.05,4)
    def pair(t,a,b): return m.mix(m.ramp(mid,.4,.6),T(f'{D}tx/{t}.jpg',a),T(f'{D}tx/{t}.jpg',b,rot=.7))
    gr=m.mix(1.,pair('grass',2.2,3.7),(.72,.66,.5,1),'MULTIPLY'); lit=pair('litter',2.6,3.9); far=m.mix(m.ramp(big,.35,.65),(.075,.105,.03,1),(.21,.18,.08,1)); far=m.mix(m.ramp(mid,.45,.7,0.,.6),far,(.16,.1,.05,1)); far=m.mix(.3,far,gr); r2=m.n('ShaderNodeVectorMath',{0:p},operation='LENGTH').outputs[1]; gr=m.mix(m.ramp(r2,25.,75.),gr,far)
    farm=m.math('MULTIPLY',m.math('MULTIPLY',m.ramp(y,25.,28.5),m.ramp(y,106.,105.)),m.math('MULTIPLY',m.ramp(x,-21.,-20.),m.ramp(x,67.,66.))); c=m.mix(m.math('MULTIPLY',farm,m.ramp(fine,.25,.5,.55,1.)),gr,lit); rut=m.ramp(m.math('ADD',k.outputs[0],m.math('MULTIPLY',m.math('SUBTRACT',fine,.5),.6)),.3,.62); c=m.mix(rut,c,pair('dirt',2.6,4.1)); so=m.ramp(k.outputs[2],.3,.7); c=m.mix(so,c,T(f'{D}tx/soil.jpg',2.4)); pv=m.ramp(m.math('ADD',k.outputs[1],m.math('MULTIPLY',m.math('SUBTRACT',fine,.5),.2)),.42,.58); co_=m.mix(1.,T(f'{D}tx/concrete.jpg',3.),m.mix(m.ramp(mid,.35,.65),(.62,.58,.5,1),(1,.98,.93,1)),'MULTIPLY'); c=m.mix(pv,c,co_)
    H=lambda t,k:T(f"{D}a/t/{TI[t][0]}_Displacement.jpg",k,True); h=m.mix(farm,H('grass',2.2),H('litter',2.6)); h=m.mix(rut,h,H('dirt',2.6)); h=m.mix(so,h,H('soil',2.4)); h=m.mix(pv,h,m.mix(.9,H('concrete',3.),(.5,.5,.5,1))); bp=m.n('ShaderNodeBump',{'Strength':1.,'Distance':.035,'Height':h}); return m.done(m.bsdf(Base_Color=c,Roughness=m.math('SUBTRACT',.97,m.math('MULTIPLY',pv,.12)),Normal=bp.outputs[0]))
z=900.; put(mesh('ground',[(-z,-z,0),(z,-z,0),(z,z,0),(-z,z,0)],np.array([0,1,2,0,2,3]),mat=ground()))
# ---------------- light ----------------
def sky():
    w=bpy.data.worlds.new('day'); S.world=w; w.use_nodes=True; t=w.node_tree; e=t.nodes.new('ShaderNodeTexEnvironment'); e.image=bpy.data.images.load(D+'a/h/kloofendal_48d_partly_cloudy_puresky.hdr'); mp=t.nodes.new('ShaderNodeMapping'); tc_=t.nodes.new('ShaderNodeTexCoord'); t.links.new(tc_.outputs[0],mp.inputs[0]); t.links.new(mp.outputs[0],e.inputs[0]); t.links.new(e.outputs[0],t.nodes['Background'].inputs[0])
    im=e.image; W,H=im.size; a=np.empty(W*H*4,np.float32); im.pixels.foreach_get(a); a=a.reshape(H,W,4)[...,:3].sum(2); v,u=np.unravel_index(a.argmax(),a.shape); u=(u+.5)/W; el=((v+.5)/H-.5)*180; az=math.pi-(u)*2*math.pi # direction = (-cos(2pi(u-.5))..)
    th=(u-.5)*2*math.pi; d=Vector((math.cos(th),-math.sin(th),0)); want=Vector((.5,-.53,0)).normalized(); rot=math.atan2(d.y,d.x)-math.atan2(want.y,want.x); mp.inputs[2].default_value=(0,0,rot); w.cycles.sampling_method='MANUAL'; w.cycles.sample_map_resolution=2048; print('sun elev',el,'max',a.max())
sky()
for i,(x,y,z) in enumerate(J['lamps']):
    l=bpy.data.lights.new('lamp','POINT'); l.energy=17; l.color=(1,.79,.58); l.shadow_soft_size=.12; o=bpy.data.objects.new('lamp',l); o.location=(x,-z,y-.06); world.objects.link(o)
# ---------------- render settings ----------------
if lib.name in S.collection.children: S.collection.children.unlink(lib)
S.render.engine='CYCLES'; c=S.cycles; c.device='CPU'; c.samples=64; c.use_adaptive_sampling=True; c.adaptive_threshold=.03; c.use_denoising=True; c.denoiser='OPENIMAGEDENOISE'; c.max_bounces=9; c.diffuse_bounces=5; c.glossy_bounces=4; c.transmission_bounces=4; c.transparent_max_bounces=24; c.caustics_reflective=c.caustics_refractive=False; c.sample_clamp_indirect=6; c.use_light_tree=True; c.film_exposure=1.; S.view_settings.view_transform='AgX'; S.view_settings.look='AgX - Medium High Contrast'; S.render.use_persistent_data=True; S.render.threads_mode='AUTO'
cam=bpy.data.cameras.new('cam'); co2=bpy.data.objects.new('cam',cam); S.collection.objects.link(co2); S.camera=co2; cam.clip_start=.03; cam.clip_end=4000
[setattr(o,'use_fake_user',False) for o in bpy.data.objects]; bpy.data.orphans_purge(do_recursive=True); bpy.ops.wm.save_as_mainfile(filepath=D+'out/house.blend',compress=False); print('SAVED',len(bpy.data.objects),flush=True)
