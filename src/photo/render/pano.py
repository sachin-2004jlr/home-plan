# blender -b house.blend -P pano.py -- W spp outdir device name,x,y,z ...   -> multilayer EXR (colour + distance). Skips finished ones.
import bpy,sys,time,os,json,ctypes
ctypes.windll.kernel32.SetThreadExecutionState(0x80000001) # keep the laptop awake only while this runs
k=ctypes.windll.kernel32; k.GetCurrentProcess.restype=ctypes.c_void_p; k.SetPriorityClass(ctypes.c_void_p(k.GetCurrentProcess()),0x4000) # give way to the user's own programs
a=sys.argv[sys.argv.index('--')+1:]; W,n,out,dev=int(a[0]),int(a[1]),a[2],a[3]; S=bpy.context.scene; S.render.resolution_x=W; S.render.resolution_y=W//2; S.render.resolution_percentage=100; c=S.camera; c.data.type='PANO'; c.data.panorama_type='EQUIRECTANGULAR'; Y=S.cycles; Y.samples=n; Y.adaptive_threshold=.05; Y.adaptive_min_samples=max(8,n//3)
Y.denoising_input_passes='RGB_ALBEDO_NORMAL'; Y.denoising_prefilter='ACCURATE'; Y.denoising_quality='HIGH'
if dev!='CPU':
    p=bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type='ONEAPI'; p.get_devices()
    for d in p.devices: d.use=d.type=='ONEAPI' or dev=='BOTH'
    Y.device='GPU'
S.view_layers[0].use_pass_z=True; S.render.image_settings.file_format='OPEN_EXR_MULTILAYER'; S.render.image_settings.color_depth='16'; S.render.image_settings.exr_codec='DWAA'; os.makedirs(out,exist_ok=True)
SP=json.load(open(os.path.dirname(os.path.abspath(bpy.data.filepath))+'/../spots.json'))
for nm in (a[4:] or list(SP)):
    x,y,z=SP[nm]['p']; f=f'{out}/{nm}.exr'
    if os.path.exists(f): continue
    t=time.time(); c.location=(x,-z,y); c.rotation_euler=(1.5707963,0,0); S.render.filepath=f'{out}/_tmp.exr'; bpy.ops.render.render(write_still=True); os.replace(f'{out}/_tmp.exr',f); print('PANO',nm,round(time.time()-t,1),flush=True)
