# Set3 way a: fetch the CC0 pieces (Poly Haven models + textures, two Quaternius dragons from Poly Pizza) into set3/cc0/,
# and write set3/cc0/LICENSES.json (id, source_url, author, licence as the source page states it on 2026-12-01).
#   .pixi/envs/default/bin/python films/rick-remix/set3/tools/fetch_cc0.py
import json, os, urllib.request
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(os.path.dirname(HERE), 'cc0')
UA = {'User-Agent': 'studio-set3-fetch/1.0'}
def get(url): return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60).read()
def save(rel, url):
    p = os.path.join(OUT, rel); os.makedirs(os.path.dirname(p), exist_ok=True)
    if not os.path.exists(p): open(p, 'wb').write(get(url))
MODELS = ['brass_goblets', 'lion_head', 'large_iron_gate', 'wooden_lantern_01', 'stone_fire_pit', 'wild_rooibos_bush', 'wooden_candlestick']
TEXTURES = ['castle_brick_07', 'castle_wall_slates', 'velour_velvet', 'quatrefoil_jacquard_fabric', 'roof_slates_02', 'cobblestone_floor_01',
            'stony_dirt_path', 'sparse_grass', 'medieval_wood', 'marble_tiles', 'dirty_carpet', 'fabric_pattern_07', 'rusty_metal_02']
lic = []
for m in MODELS:
    f = json.loads(get(f'https://api.polyhaven.com/files/{m}'))['gltf']['1k']['gltf']; info = json.loads(get(f'https://api.polyhaven.com/info/{m}'))
    save(f'models/{m}/{m}.gltf', f['url'])
    for rel, inc in f['include'].items():
        if '_nor_dx' in rel or '_ao_' in rel: continue
        save(f'models/{m}/{rel}', inc['url'])
    lic.append({'id': m, 'kind': 'model', 'source': 'Poly Haven', 'source_url': f'https://polyhaven.com/a/{m}', 'author': ', '.join(info.get('authors', {})), 'licence': 'CC0 1.0', 'dimensions_mm': info.get('dimensions')})
for t in TEXTURES:
    d = json.loads(get(f'https://api.polyhaven.com/files/{t}')); info = json.loads(get(f'https://api.polyhaven.com/info/{t}'))
    save(f'tex/{t}_diff_1k.jpg', d.get('Diffuse', d.get('col_1'))['1k']['jpg']['url'])
    lic.append({'id': t, 'kind': 'texture', 'source': 'Poly Haven', 'source_url': f'https://polyhaven.com/a/{t}', 'author': ', '.join(info.get('authors', {})), 'licence': 'CC0 1.0'})
for pid, url in [('VBvzjFIYws', 'https://static.poly.pizza/9714f533-5d2d-4cfd-b8f1-c8dfff64a672.glb'), ('LlwD0QNUPj', 'https://static.poly.pizza/90ed3740-d8c4-4910-88ce-ac2ed426022d.glb')]:
    save(f'models/dragon_{pid}.glb', url)
    lic.append({'id': pid, 'kind': 'model', 'source': 'Poly Pizza', 'source_url': f'https://poly.pizza/m/{pid}', 'author': 'Quaternius', 'licence': 'CC0 1.0'})
json.dump({'about': 'Set3 way a: every CC0 piece, licence as the source page stated on 2026-12-01. CC0 only (assets/props/list.json rule).', 'items': lic}, open(os.path.join(OUT, 'LICENSES.json'), 'w'), indent=1)
print(len(lic), 'items')
