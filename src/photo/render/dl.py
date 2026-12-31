import json,subprocess,os,sys
from concurrent.futures import ThreadPoolExecutor as P
UA='asset-fetch/1.0'; O='a/'
TEX="clay_roof_tiles_02 large_red_bricks plastered_wall_04 stone_wall_04 concrete_floor_worn_001 asphalt_02 leafy_grass brown_mud_leaves_01 dirt_floor farm_soil marble_01 granite_tile_03 granite_tile plank_flooring_04 oak_veneer_01 palm_tree_bark bark_willow rough_linen".split()
M2="jacaranda_tree island_tree_02 grass_medium_02 grass_bermuda_01 shrub_02 shrub_03 shrub_04 fern_02 Sofa_01 dining_chair_02 Rockingchair_01 covered_car modern_arm_chair_01 potted_plant_02 potted_plant_04 modern_wooden_cabinet modern_coffee_table_01 weed_plant_02 pachira_aquatica_01 calathea_orbifolia_01 anthurium_botany_01 periwinkle_plant flower_gazania wicker_basket_01".split()
M1="round_wooden_table_01 side_table_01 brass_vase_02 antique_ceramic_vase_01 ceramic_vase_01 brass_diya_lantern brass_pan_01 brass_pot_01 brass_pot_02 carved_wooden_elephant ceiling_fan cement_bag fancy_picture_frame_01 metal_jug planter_pot_clay plastic_crate_02 hand_truck wooden_bowl_01 wall_clock wooden_ladder wooden_broom garden_hose_wall_mounted_01 shrub_sorrel_01 classic_laptop Television_01 bananas food_apple_01 food_lime_01 wooden_bucket_02 watering_can_metal_01 book_encyclopedia_set_01 decorative_book_set_01 throw_pillows_01 bark_debris_01 dandelion_01".split()
def api(s): return json.loads(subprocess.run(['curl','-s','-m','60','-A',UA,'https://api.polyhaven.com/files/'+s],capture_output=True).stdout)
def get(j):
    u,f=j
    if os.path.exists(f) and os.path.getsize(f)>300: return
    os.makedirs(os.path.dirname(f),exist_ok=True); r=subprocess.run(['curl','-sfL','--retry','3','-m','500','-A',UA,'-o',f,u]); return None if r.returncode==0 else u
jobs=[]
with P(10) as p:
    al=TEX+M2+M1; F=dict(zip(al,p.map(api,al)))
    for s in TEX:
        d=F[s]; 
        for k in ('Diffuse','nor_gl','Rough','Displacement'):
            if k in d: e=d[k]['2k']; e=e.get('jpg') or e.get('png'); jobs.append((e['url'],f'{O}t/{s}_{k}.jpg'))
            else: print('miss',s,k,list(d))
    for L,r in((M2,'2k'),(M1,'1k')):
        for s in L:
            d=F[s]
            if 'gltf' not in d: print('no gltf',s); continue
            g=d['gltf'].get(r) or d['gltf']['1k']; g=g['gltf']; jobs.append((g['url'],f'{O}m/{s}/{s}.gltf')); jobs+=[(v['url'],f'{O}m/{s}/{k}') for k,v in g['include'].items()]
            for kk,vv in d.items():
                if 'lpha' in kk.lower():
                    x=vv.get(r) or vv['1k']; e=x.get('png') or x.get('jpg'); jobs.append((e['url'],f"{O}m/{s}/alpha_{kk}.png"))
    for h in('kloofendal_48d_partly_cloudy_puresky','qwantani_sunset_puresky'):
        d=api(h); jobs.append((d['hdri']['4k']['hdr']['url'],f'{O}h/{h}.hdr'))
    print(len(jobs),'files'); print('failed',[r for r in p.map(get,jobs) if r])
