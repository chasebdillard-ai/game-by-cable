#!/usr/bin/env python3
"""Fetch the Poly Haven CC0 assets used by the Godot build (textures, models, HDRIs).
Writes into assets/ and appends nothing to ASSETS.md (that table is kept by hand)."""
import json, os, sys, urllib.request, concurrent.futures as cf
ROOT = os.path.join(os.path.dirname(__file__), '..', 'assets')
TEX = {  # id: resolution
  'cobblestone_floor_08': '2k', 'asphalt_02': '2k', 'concrete_pavement': '2k', 'brick_wall_001': '2k',
  'red_brick_plaster_patch_02': '1k', 'plastered_wall_04': '1k', 'plaster_stone_wall_01': '1k',
  'stone_wall': '1k', 'painted_metal_shutter': '1k', 'terracotta_floor_tiles': '1k', 'old_wood_floor': '1k',
  'gingham_check': '1k', 'wood_planks': '1k', 'concrete_floor_02': '1k', 'roof_3': '1k', 'worn_plaster_wall': '1k',
  'factory_brick': '1k', 'dark_brick_wall': '1k', 'corrugated_iron': '1k', 'weathered_planks': '1k',
  # city expansion (2026-12-27): beach, hills, lawns, rail ballast, plaza paving
  'coast_sand_01': '1k', 'aerial_grass_rock': '1k', 'leafy_grass': '1k', 'gravel': '1k', 'granite_tile': '1k',
}
MODELS = ['street_lamp_01', 'street_lamp_02', 'fire_hydrant', 'metal_trash_can', 'wooden_crate_01', 'wooden_barrels_01',
  'painted_wooden_bench', 'water_manhole_cover', 'round_wooden_table_01', 'dining_chair_02', 'wine_bottles_01', 'wine_barrel_01',
  'CashRegister_01', 'hanging_industrial_lamp', 'standing_chalkboard_01', 'potted_plant_02', 'wall_clock', 'fancy_picture_frame_01',
  'bar_chair_round_01', 'ceiling_fan', 'modular_fire_escape', 'planter_box_01', 'industrial_wall_lamp', 
  'wooden_display_shelves_01', 'outdoor_table_chair_set_01',
  'barrel_03', 'wooden_crate_02', 'old_tyre', 'cardboard_box_01', 'trashbag', 'modular_electricity_poles',
  # G4: hideout apartment + garage, trawler, rooftop laundry
  'old_bed_frame', 'Sofa_01', 'ArmChair_01', 'WoodenTable_01', 'electric_stove', 'pot_enamel_01', 'tool_cart',
  'lifebuoy', 'wicker_basket_01', 'metal_jerrycan']
HDRI = {'kloppenheim_02_puresky': '2k'}

def get(url, path):
    if os.path.exists(path) and os.path.getsize(path) > 0: return
    os.makedirs(os.path.dirname(path), exist_ok=True)
    req = urllib.request.Request(url, headers={'User-Agent': 'GameByCable-asset-fetch'})
    with urllib.request.urlopen(req, timeout=120) as r, open(path + '.part', 'wb') as f: f.write(r.read())
    os.rename(path + '.part', path)

def files(i):
    req = urllib.request.Request(f'https://api.polyhaven.com/files/{i}', headers={'User-Agent': 'GameByCable-asset-fetch'})
    return json.load(urllib.request.urlopen(req, timeout=60))

jobs = []
for i, res in TEX.items():
    f = files(i)
    for key, name in (('Diffuse', 'diff'), ('nor_gl', 'nor'), ('arm', 'arm'),):
        if key in f and res in f[key]:
            jobs.append((f[key][res]['jpg']['url'], f'{ROOT}/tex/{i}/{i}_{name}.jpg'))
    if 'arm' in f: pass
for i in MODELS:
    f = files(i)['gltf']['1k']['gltf']
    jobs.append((f['url'], f'{ROOT}/models/{i}/{i}.gltf'))
    for p, v in f.get('include', {}).items(): jobs.append((v['url'], f'{ROOT}/models/{i}/{p}'))
for i, res in HDRI.items():
    jobs.append((files(i)['hdri'][res]['hdr']['url'], f'{ROOT}/hdri/{i}_{res}.hdr'))
with cf.ThreadPoolExecutor(12) as ex:
    for fut in [ex.submit(get, u, p) for u, p in jobs]: fut.result()
print('ok', len(jobs))
