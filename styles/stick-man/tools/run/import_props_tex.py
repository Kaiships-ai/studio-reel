# Textured CC0 props (P1q A/B, the one-line drafts' `tex` layer) -> stick-man .glb that KEEP their photo base colour.
# Runs inside Blender, headless:
#   nice -n 10 Blender -b --factory-startup --python styles/stick-man/tools/run/import_props_tex.py -- [--ids a,b]
#       [--list styles/stick-man/assets/props-tex/list.json] [--src films/kit-props-tex-src] [--out styles/stick-man/assets/props-tex]
# The flat importer (import_props.py) bakes every photo into <= 8 flat colours: the kit's look. This one is the other side of
# the A/B test: each Poly Haven model keeps its own base-colour texture (resized to the list's tex_px, JPEG), drops its normal,
# roughness and AO maps (the toon ramp lights it), is merged into one mesh (one material per source material), kept at its
# real size (Poly Haven is metres; a row marked scale_free, a rock, may be drawn at any size), pivot bottom centre, decimated to the list's tris. Writes <out>/<slug>.glb, <out>/manifest.json
# and <out>/LICENSES.md. CC0 only; the same per-file (400 KB) budget as assets/props.
import bpy, bmesh, sys, os, json, math, time
import numpy as np
from mathutils import Matrix, Vector

MAX_BYTES = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'gates', 'props.limits.json')))['fileBytes']   # tools/gates/props.limits.json, the kit's one budget

def args():
    a = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    o = {'list': 'styles/stick-man/assets/props-tex/list.json', 'src': 'films/kit-props-tex-src', 'out': 'styles/stick-man/assets/props-tex', 'ids': ''}
    for i in range(0, len(a) - 1, 2): o[a[i].lstrip('-')] = a[i + 1]
    return o

def slug(pid): return pid.lower().replace('_', '-')

def clear():
    for coll in (bpy.data.objects, bpy.data.meshes, bpy.data.materials, bpy.data.images, bpy.data.armatures, bpy.data.cameras,
                 bpy.data.lights, bpy.data.curves, bpy.data.node_groups, bpy.data.actions, bpy.data.textures):
        for x in list(coll): coll.remove(x)

def upstream_image(sock, depth=6):
    """the first image texture feeding a socket (through mix / hue / gamma nodes)"""
    if depth < 0 or not sock.is_linked: return None
    n = sock.links[0].from_node
    if n.type == 'TEX_IMAGE' and n.image: return n.image
    for i in n.inputs:
        im = upstream_image(i, depth - 1)
        if im: return im
    return None

def base_of(m):
    """(image or None, linear rgba) of a source material's base colour"""
    if m is None or not m.use_nodes: return None, (0.6, 0.6, 0.6, 1)
    b = next((n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
    if b is None: return None, (0.6, 0.6, 0.6, 1)
    s = b.inputs['Base Color']
    return upstream_image(s), tuple(s.default_value)

def merged():
    """every mesh of the scene in world space, one bmesh; material slots kept (one per source material)"""
    mats, bm = [], bmesh.new()
    dg = bpy.context.evaluated_depsgraph_get(); dg.update()
    for inst in dg.object_instances:
        ob = inst.object
        if ob.type != 'MESH': continue
        me = ob.to_mesh()
        if me is None or not len(me.polygons): ob.to_mesh_clear(); continue
        me = me.copy(); ob.to_mesh_clear()
        me.transform(Matrix(inst.matrix_world))
        if inst.matrix_world.determinant() < 0: me.flip_normals()
        if not me.uv_layers: me.uv_layers.new(name='UVMap')
        for u in list(me.uv_layers)[1:]: me.uv_layers.remove(u)
        me.uv_layers[0].name = 'UVMap'
        src = list(me.materials) or [None]; remap = []
        for m in src:
            if m not in mats: mats.append(m)
            remap.append(mats.index(m))
        mi = np.empty(len(me.polygons), dtype=np.int32); me.polygons.foreach_get('material_index', mi)
        me.polygons.foreach_set('material_index', np.array(remap, dtype=np.int32)[np.clip(mi, 0, len(remap) - 1)])
        bm.from_mesh(me); bpy.data.meshes.remove(me)
    out = bpy.data.meshes.new('prop'); bm.to_mesh(out); bm.free()
    if not len(out.polygons): raise RuntimeError('no mesh in the file')
    return out, mats

def bounds(me):
    v = np.empty(len(me.vertices) * 3, dtype=np.float64); me.vertices.foreach_get('co', v); v = v.reshape(-1, 3)
    return v.min(0), v.max(0)

def decimate(me, limit):
    scn = bpy.context.scene; n0 = len(me.polygons)
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.triangulate(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    tries = 0
    while len(me.polygons) > limit and tries < 6:
        tries += 1
        ob = bpy.data.objects.new('dec', me); scn.collection.objects.link(ob)
        mod = ob.modifiers.new('d', 'DECIMATE'); mod.ratio = min(1.0, limit / len(me.polygons) * 0.95); mod.use_collapse_triangulate = True
        dg = bpy.context.evaluated_depsgraph_get(); dg.update()
        nm = bpy.data.meshes.new_from_object(ob.evaluated_get(dg)); scn.collection.objects.unlink(ob); bpy.data.objects.remove(ob)
        old = me; me = nm
        if old.users == 0: bpy.data.meshes.remove(old)
    return me, n0

def finish(me):
    for a in [a.name for a in me.color_attributes]: me.color_attributes.remove(me.color_attributes[a])
    me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    me.set_sharp_from_angle(angle=math.radians(35))
    return me

def materials(me, src, px, pid):
    """one material per source material: its base-colour photo (px, sRGB, clamped like the flat kit: max 0.90, never black) or its colour"""
    me.materials.clear(); seen = {}
    for i, m in enumerate(src):
        img, rgba = base_of(m)
        nm = bpy.data.materials.new(f'tex_{pid}_{i}'); nm.use_nodes = True
        b = next(n for n in nm.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
        b.inputs['Roughness'].default_value = 0.75; b.inputs['Metallic'].default_value = 0.0
        if img is not None:
            if img.name not in seen:
                c = img.copy(); c.name = f'{pid}_{len(seen)}'; w, h = c.size
                if max(w, h) > px: c.scale(max(1, round(w * px / max(w, h))), max(1, round(h * px / max(w, h))))
                p = np.empty(len(c.pixels), dtype=np.float32); c.pixels.foreach_get(p); p = p.reshape(-1, 4)
                mx = p[:, :3].max(1); f = np.where(mx > 0.90, 0.90 / np.maximum(mx, 1e-6), 1.0); p[:, :3] *= f[:, None]
                p[:, :3] = np.maximum(p[:, :3], 0.03); p[:, 3] = 1.0; c.pixels.foreach_set(p.reshape(-1)); c.update()
                seen[img.name] = c
            t = nm.node_tree.nodes.new('ShaderNodeTexImage'); t.image = seen[img.name]
            nm.node_tree.links.new(t.outputs['Color'], b.inputs['Base Color'])
        else:
            b.inputs['Base Color'].default_value = (*[min(0.9 ** 2.2, max(0.003, v)) for v in rgba[:3]], 1)
        me.materials.append(nm)
    return len(seen)

def export(me, path, q):
    scn = bpy.context.scene
    for ob in list(scn.collection.all_objects): bpy.data.objects.remove(ob)
    ob = bpy.data.objects.new(os.path.splitext(os.path.basename(path))[0], me); scn.collection.objects.link(ob)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_active_scene=True, export_apply=True, export_yup=True,
        export_texcoords=True, export_normals=True, export_image_format='JPEG', export_jpeg_quality=q, export_materials='EXPORT',
        export_draco_mesh_compression_enable=False, export_animations=False, export_cameras=False, export_lights=False, export_extras=False)

def main():
    o = args(); root = os.getcwd()
    items = json.load(open(os.path.join(root, o['list'])))['items']; ids = [x for x in o['ids'].split(',') if x]
    out = os.path.join(root, o['out']); os.makedirs(out, exist_ok=True); mp = os.path.join(out, 'manifest.json')
    man = json.load(open(mp)) if os.path.exists(mp) else {'props': {}, 'failed': {}}
    for it in [it for it in items if not ids or it['id'] in ids]:
        t0 = time.time(); s = slug(it['id'])
        try:
            if not it['licence'].startswith('CC0'): raise RuntimeError(f'licence {it["licence"]!r} is not CC0')
            d = os.path.join(root, o['src'], it['id']); f = next((os.path.join(d, x) for x in sorted(os.listdir(d)) if x.endswith('.gltf')), None)
            if not f: raise RuntimeError('no .gltf downloaded')
            clear(); bpy.ops.import_scene.gltf(filepath=f)
            me, src = merged(); notes = []
            lo, hi = bounds(me); dim = hi - lo; want = max(it['size_mm']) / 1000 if it.get('size_mm') else 0
            if want and not (0.8 <= want / max(dim) <= 1.25):
                me.transform(Matrix.Scale(want / max(dim), 4)); notes.append(f'scaled x{want / max(dim):.3f} to the source size {want:.2f} m')
            me, n0 = decimate(me, it['tris'])
            if n0 > it['tris']: notes.append(f'decimated {n0} -> {len(me.polygons)} tris')
            me = finish(me); ntex = materials(me, src, it['tex_px'], it['id'])
            lo, hi = bounds(me); me.transform(Matrix.Translation(Vector((-(lo[0] + hi[0]) / 2, -(lo[1] + hi[1]) / 2, -lo[2]))))
            path = os.path.join(out, s + '.glb')
            for q in (82, 70, 58):
                export(me, path, q)
                if os.path.getsize(path) <= MAX_BYTES: break
            if os.path.getsize(path) > MAX_BYTES: raise RuntimeError(f'{os.path.getsize(path) // 1024} KB over the {MAX_BYTES // 1024} KB budget')
            lo, hi = bounds(me)
            man['props'][s] = {'id': it['id'], 'name': it['name'], 'file': f'{s}.glb', 'bytes': os.path.getsize(path), 'tris': len(me.polygons),
                'size': [round(float(x), 3) for x in hi - lo], 'lo': [round(float(x), 3) for x in lo], 'hi': [round(float(x), 3) for x in hi],
                'materials': len(me.materials), 'textures': ntex, 'jpeg_q': q, 'stands_for': it['stands_for'], 'scale_free': bool(it.get('scale_free')), 'source_url': it['source_url'],
                'licence': it['licence'], 'author': it.get('author', ''), 'notes': '; '.join(notes), 'sec': round(time.time() - t0, 2)}
            man['failed'].pop(it['id'], None)
            print('PROP', s, json.dumps(man['props'][s]), flush=True)
        except Exception as e:
            man['failed'][it['id']] = {'slug': s, 'reason': f'{type(e).__name__}: {e}'[:300]}
            print('FAIL', it['id'], man['failed'][it['id']], flush=True)
        man['totals'] = {'props': len(man['props']), 'failed': len(man['failed']), 'bytes': sum(p['bytes'] for p in man['props'].values()),
                         'tris': sum(p['tris'] for p in man['props'].values())}
        with open(mp, 'w') as fh: json.dump(man, fh, indent=1)
    with open(os.path.join(out, 'LICENSES.md'), 'w') as fh:
        fh.write('# Textured CC0 props (assets/props-tex)\n\nEvery model is CC0 1.0 (public domain) from Poly Haven; no attribution is required. Listed for the record.\n\n| file | model | author | source |\n|---|---|---|---|\n')
        for k, v in sorted(man['props'].items()): fh.write(f"| {v['file']} | {v['name']} | {v['author']} | {v['source_url']} |\n")
    print('PROPS total', man['totals'], flush=True)

main()
