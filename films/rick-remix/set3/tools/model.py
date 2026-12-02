# Set3 way b: Blender-modelled detailed props for SH020, SH110 and SH180, exported as .glb into set3/blend/.
#   /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python films/rick-remix/set3/tools/model.py -- <piece|all>
# Film coordinates = Blender's (x right, y into the set, z up, metres): the throne and the castle are modelled where set3.js
# stands them (raw placement); the dragon head is local (snout +x, base at the origin); the haystack and the bush are local.
# Detail is geometry (bevels, stone courses, buttons, crockets, scales by displacement); colour is flat per material.
import bpy, bmesh, math, os, sys, random
from mathutils import Vector

OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'blend')
os.makedirs(OUT, exist_ok=True)
R = random.Random(7)

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)

MATS = {}
def mat(name, rgb, metal=0.0, rough=0.6):
    if name in MATS: return MATS[name]
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = (*rgb, 1); b.inputs['Metallic'].default_value = metal; b.inputs['Roughness'].default_value = rough
    MATS[name] = m; return m

def setmat(o, m):
    o.data.materials.clear(); o.data.materials.append(m); return o

def box(lo, hi, m, bevel=0.0, name='box'):
    c = [(a + b) / 2 for a, b in zip(lo, hi)]; s = [abs(b - a) for a, b in zip(lo, hi)]
    bpy.ops.mesh.primitive_cube_add(size=1, location=c); o = bpy.context.object; o.name = name; o.scale = s
    bpy.ops.object.transform_apply(scale=True)
    if bevel > 0: md = o.modifiers.new('bv', 'BEVEL'); md.width = bevel; md.segments = 2; md.limit_method = 'ANGLE'
    return setmat(o, m)

def cyl(at, r, h, m, r2=None, seg=24, name='cyl'):
    bpy.ops.mesh.primitive_cone_add(vertices=seg, radius1=r, radius2=r if r2 is None else r2, depth=h, location=(at[0], at[1], at[2]))
    o = bpy.context.object; o.name = name; return setmat(o, m)

def sphere(at, r, m, scale=(1, 1, 1), seg=24, name='sph'):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=max(8, seg // 2), radius=r, location=at)
    o = bpy.context.object; o.name = name; o.scale = scale; bpy.ops.object.transform_apply(scale=True); return setmat(o, m)

def smooth(o, sub=1):
    if sub: md = o.modifiers.new('sub', 'SUBSURF'); md.levels = sub; md.render_levels = sub
    for p in o.data.polygons: p.use_smooth = True
    return o

def displace(o, kind='VORONOI', size=0.05, strength=0.02, sub=2):
    md = o.modifiers.new('sub', 'SUBSURF'); md.levels = sub; md.render_levels = sub
    t = bpy.data.textures.new(f'{o.name}_t', kind)
    if kind == 'VORONOI': t.noise_scale = size; t.distance_metric = 'DISTANCE'
    else: t.noise_scale = size
    d = o.modifiers.new('disp', 'DISPLACE'); d.texture = t; d.strength = strength; d.texture_coords = 'OBJECT'
    for p in o.data.polygons: p.use_smooth = True
    return o

def export(name):
    for o in bpy.context.scene.objects: o.select_set(True)
    bpy.context.view_layer.objects.active = next(iter(bpy.context.scene.objects))
    bpy.ops.object.convert(target='MESH')     # apply modifiers
    p = os.path.join(OUT, f'{name}.glb')
    bpy.ops.export_scene.gltf(filepath=p, export_format='GLB', export_apply=True, export_yup=True, use_selection=False)
    print('wrote', p, len(bpy.context.scene.objects), 'objects', sum(len(o.data.polygons) for o in bpy.context.scene.objects if o.type == 'MESH'), 'faces')

# ---------------------------------------------------------------- the dragon head (snout +x, z up, base at the origin)
def dragon():
    reset(); MATS.clear()
    gold = mat('gold', (0.86, 0.6, 0.16), metal=0.85, rough=0.28); mouth = mat('mouth', (0.38, 0.04, 0.05), rough=0.7)
    teeth = mat('teeth', (0.95, 0.93, 0.86), rough=0.35); dark = mat('dark', (0.08, 0.04, 0.03), rough=0.5); bronze = mat('ball', (0.62, 0.36, 0.12), metal=0.9, rough=0.22)
    # the skull as overlapping solids (cranium, a tapering snout, the nose pad, brow ridges, the neck), fused by a voxel
    # remesh into one sculpted surface, then fine scales pressed in by a Voronoi displacement
    def taper(o, k):
        xs = [v.co.x for v in o.data.vertices]; x0, x1 = min(xs), max(xs)
        for v in o.data.vertices: f = 1 - k * (v.co.x - x0) / (x1 - x0); v.co.y *= f; v.co.z *= f
    parts = [sphere((0.0, 0, 0.1), 0.2, gold, (1.25, 0.95, 0.9), seg=32), sphere((0.36, 0, 0.06), 0.22, gold, (1.6, 0.62, 0.5), seg=32),
             sphere((0.66, 0, 0.06), 0.09, gold, (1.0, 1.35, 0.8)), sphere((-0.32, 0, 0.06), 0.2, gold, (1.6, 0.9, 0.9), seg=32)]
    taper(parts[1], 0.4)
    for s in (-1, 1): b = sphere((0.12, s * 0.1, 0.2), 0.09, gold, (1.7, 0.7, 0.6)); taper(b, 0.5); parts.append(b)
    for o in parts: o.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]; bpy.ops.object.join(); head = bpy.context.object; head.name = 'head'
    rm = head.modifiers.new('rm', 'REMESH'); rm.mode = 'VOXEL'; rm.voxel_size = 0.012; bpy.ops.object.modifier_apply(modifier='rm')
    sm = head.modifiers.new('sm', 'SMOOTH'); sm.iterations = 6; bpy.ops.object.modifier_apply(modifier='sm')
    displace(head, 'VORONOI', 0.03, 0.006, sub=0)
    # the lower jaw, opened 28 degrees
    jaw = sphere((0.3, 0, -0.08), 0.2, gold, (1.55, 0.5, 0.28), seg=32, name='jaw'); jaw.rotation_euler = (0, math.radians(18), 0); displace(jaw, 'VORONOI', 0.035, 0.01, sub=1)
    sphere((0.28, 0, -0.02), 0.14, mouth, (2.0, 0.62, 0.42), name='mouth'); sphere((0.3, 0, -0.07), 0.1, mouth, (1.8, 0.4, 0.2), name='tongue')
    for t in range(7):
        for s in (-1, 1):
            x = 0.12 + 0.075 * t; y = s * (0.11 - 0.008 * t); L = 0.11 if t == 6 else 0.05 + 0.012 * (t % 2)
            c = cyl((x, y, -0.03 - L / 2), 0.015, L, teeth, r2=0.0, seg=10, name='toothU'); c.rotation_euler = (math.pi, 0, 0)
            z = -0.1 - 0.045 * (x - 0.1) / 0.5
            cyl((x + 0.02, y * 0.9, z + L * 0.4), 0.013, L * 0.85, teeth, r2=0.0, seg=10, name='toothL')
    for s in (-1, 1):
        sphere((0.7, s * 0.05, 0.1), 0.028, dark, (1, 0.7, 0.6), name='nostril')
        sphere((0.2, s * 0.155, 0.14), 0.032, dark, (1.2, 0.6, 0.7), name='eye')
        # the long horns swept back: a curve with a taper
        cu = bpy.data.curves.new('horn', 'CURVE'); cu.dimensions = '3D'; sp = cu.splines.new('BEZIER'); sp.bezier_points.add(2)
        for i, (p, r) in enumerate([((-0.12, s * 0.12, 0.25), 1.0), ((-0.4, s * 0.17, 0.42), 0.6), ((-0.72, s * 0.2, 0.52), 0.05)]):
            bp = sp.bezier_points[i]; bp.co = p; bp.handle_left_type = bp.handle_right_type = 'AUTO'; bp.radius = r
        cu.bevel_depth = 0.055; cu.bevel_resolution = 4; cu.resolution_u = 12
        ho = bpy.data.objects.new('horn', cu); bpy.context.collection.objects.link(ho); ho.data.materials.append(gold)
        for k in range(3):   # small cheek spikes
            c = cyl((-0.05 - 0.07 * k, s * 0.2, 0.0), 0.025, 0.12, gold, r2=0.0, seg=10, name='cheek'); c.rotation_euler = (s * math.radians(70), math.radians(-30), 0)
    for k in range(4):   # crest spikes along the top
        c = cyl((0.02 - 0.12 * k, 0, 0.3 - 0.03 * k), 0.035, 0.18 - 0.02 * k, gold, r2=0.0, seg=12, name='spike'); c.rotation_euler = (0, math.radians(-25), 0)
    sphere((0.47, 0, -0.06), 0.095, bronze, seg=32, name='ball')
    export('dragon')

# ---------------------------------------------------------------- the gothic throne, stood where set3.js puts it (front to -y)
def throne(cx=0.0, cy=10.4):
    reset(); MATS.clear()
    gold = mat('gold', (0.78, 0.52, 0.14), metal=0.6, rough=0.32); dgold = mat('dgold', (0.45, 0.28, 0.08), metal=0.5, rough=0.4)
    red = mat('red', (0.6, 0.06, 0.07), rough=0.75); dred = mat('dred', (0.36, 0.03, 0.04), rough=0.8); blue = mat('blue', (0.12, 0.3, 0.72), rough=0.5)
    tb = cy + 0.55
    # the back plate: a gable with a pointed top, bevelled, and a moulded rim
    bm = bmesh.new(); pts = [(-1.15, 0), (1.15, 0), (1.15, 2.95), (0, 3.8), (-1.15, 2.95)]
    vs = [bm.verts.new((cx + x, tb, z)) for x, z in pts]; f = bm.faces.new(vs); r = bmesh.ops.extrude_face_region(bm, geom=[f])
    for v in [e for e in r['geom'] if isinstance(e, bmesh.types.BMVert)]: v.co.y -= 0.14
    me = bpy.data.meshes.new('back'); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('back', me); bpy.context.collection.objects.link(o); setmat(o, gold)
    md = o.modifiers.new('bv', 'BEVEL'); md.width = 0.03; md.segments = 3
    # the quilted arch: a padded panel and a grid of buttons pulling it in
    w, z0, zs = 1.62, 0.85, 2.3
    bpy.ops.mesh.primitive_grid_add(x_subdivisions=40, y_subdivisions=60, size=1, location=(cx, tb - 0.15, z0 + zs / 2)); q = bpy.context.object
    q.rotation_euler = (math.pi / 2, 0, 0); q.scale = (w, zs, 1); bpy.ops.object.transform_apply(rotation=True, scale=True)
    bm = bmesh.new(); bm.from_mesh(q.data); cell = 0.16
    for v in bm.verts:
        x, z = v.co.x - cx, v.co.z
        if z > z0 + zs - w / 2 and math.hypot(x, z - (z0 + zs - w / 2)) > w / 2: v.co.z = z0 + zs - w / 2 + math.sqrt(max(0, (w / 2) ** 2 - x * x)) * (1 if z > 0 else 1)
        u, t = (x + z) / cell, (x - z) / cell
        d = (math.cos(u * math.pi) * math.cos(t * math.pi) + 1) / 2
        v.co.y -= 0.05 * (1 - d ** 2)
    bm.to_mesh(q.data); bm.free(); setmat(q, red); smooth(q, 0)
    for i in range(-6, 7):
        for j in range(0, 20):
            x, z = i * cell / 2 * 1.0, z0 + 0.1 + j * cell / 2
            if (i + j) % 2: continue
            if abs(x) > w / 2 - 0.06: continue
            zc = z0 + zs - w / 2
            if z > zc and math.hypot(x, z - zc) > w / 2 - 0.06: continue
            sphere((cx + x, tb - 0.16, z), 0.018, gold, seg=10, name='button')
    # the round window in the peak (a ring and a quatrefoil), the blue crest with a gold border
    bpy.ops.mesh.primitive_torus_add(major_radius=0.22, minor_radius=0.045, location=(cx, tb - 0.16, 3.3), rotation=(math.pi / 2, 0, 0)); setmat(bpy.context.object, gold)
    for k in range(4):
        a = k * math.pi / 2; bpy.ops.mesh.primitive_torus_add(major_radius=0.07, minor_radius=0.015, location=(cx + 0.08 * math.cos(a), tb - 0.17, 3.3 + 0.08 * math.sin(a)), rotation=(math.pi / 2, 0, 0)); setmat(bpy.context.object, dgold)
    sphere((cx, tb - 0.15, 3.3), 0.15, mat('ink', (0.12, 0.05, 0.04)), (1, 0.1, 1), name='hole')
    bm = bmesh.new(); sh = [(-0.21, 0.5), (0.21, 0.5), (0.21, 0.22), (0.12, 0.06), (0, 0), (-0.12, 0.06), (-0.21, 0.22)]
    vs = [bm.verts.new((cx + x, tb - 0.2, 2.4 + z)) for x, z in sh]; f = bm.faces.new(vs); r = bmesh.ops.extrude_face_region(bm, geom=[f])
    for v in [e for e in r['geom'] if isinstance(e, bmesh.types.BMVert)]: v.co.y -= 0.04
    me = bpy.data.meshes.new('crest'); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('crest', me); bpy.context.collection.objects.link(o); setmat(o, blue)
    md = o.modifiers.new('bv', 'BEVEL'); md.width = 0.012; md.segments = 2
    sphere((cx + 0.02, tb - 0.25, 2.68), 0.06, gold, (0.7, 0.4, 1.4), name='dragonmark')
    # side posts with buttresses, pinnacles with crockets and finials
    for s in (-1, 1):
        x = cx + s * 1.05
        box((x - 0.14, cy + 0.25, 0), (x + 0.14, cy + 0.55, 3.0), gold, 0.02, 'post')
        for z in (0.9, 1.8, 2.6): box((x - 0.17, cy + 0.22, z), (x + 0.17, cy + 0.58, z + 0.08), dgold, 0.01, 'band')
        box((x - 0.06, cy + 0.2, 1.1), (x + 0.06, cy + 0.24, 2.5), dgold, 0.0, 'slot')
        cyl((x, cy + 0.4, 3.4), 0.18, 0.8, gold, r2=0.0, seg=4, name='pinnacle').rotation_euler = (0, 0, math.pi / 4)
        for k in range(4):
            for a in range(4):
                ang = a * math.pi / 2 + math.pi / 4; rr = 0.16 * (1 - k / 4)
                sphere((x + rr * math.cos(ang), cy + 0.4 + rr * math.sin(ang), 3.1 + k * 0.18), 0.03, gold, seg=8, name='crocket')
        sphere((x, cy + 0.4, 3.85), 0.06, gold, seg=12, name='finial')
        # the arm: a turned post with a lion head finial, a rail back to the post
        bpy.ops.mesh.primitive_cylinder_add(vertices=20, radius=0.09, depth=0.8, location=(x, cy - 0.45, 0.7)); setmat(bpy.context.object, gold)
        for z in (0.35, 0.65, 0.95): bpy.ops.mesh.primitive_torus_add(major_radius=0.1, minor_radius=0.025, location=(x, cy - 0.45, z)); setmat(bpy.context.object, dgold)
        box((x - 0.09, cy - 0.5, 1.05), (x + 0.09, cy + 0.3, 1.13), gold, 0.02, 'rail')
        head = sphere((x, cy - 0.47, 1.27), 0.14, gold, (1, 1, 1.05), name='lion'); smooth(head, 1)
        for k in range(10):
            a = k / 10 * 2 * math.pi; c = cyl((x + 0.15 * math.cos(a), cy - 0.47 + 0.15 * math.sin(a) * 0.4 - 0.02, 1.27 + 0.15 * math.sin(a)), 0.04, 0.12, dgold, r2=0.0, seg=8, name='mane')
            c.rotation_euler = (math.pi / 2 + math.sin(a) * 0.9, math.cos(a) * 0.9, 0)
        sphere((x, cy - 0.6, 1.24), 0.05, dgold, (1, 1, 0.8), name='muzzle')
    # seat: a gold apron with trefoil cut-outs (dark insets), a red cushion with piping, the step
    box((cx - 0.92, cy - 0.45, 0.3), (cx + 0.92, cy + 0.4, 0.62), gold, 0.02, 'apron')
    for k in range(5): sphere((cx - 0.64 + k * 0.32, cy - 0.47, 0.46), 0.07, dgold, (1, 0.25, 1), name='trefoil')
    c = box((cx - 0.86, cy - 0.5, 0.62), (cx + 0.86, cy + 0.4, 0.84), red, 0.07, 'cushion'); smooth(c, 0)
    bpy.ops.mesh.primitive_torus_add(major_radius=0.86, minor_radius=0.02, location=(cx, cy - 0.05, 0.73)); t = bpy.context.object; t.scale = (1, 0.52, 1); setmat(t, gold)
    box((cx - 1.35, cy - 0.8, 0), (cx + 1.35, cy + 0.65, 0.3), dred, 0.03, 'step'); box((cx - 1.38, cy - 0.83, 0.26), (cx + 1.38, cy + 0.68, 0.31), gold, 0.01, 'steprim')
    # a gold chalice on the left arm
    bm = bmesh.new(); prof = [(0, 0), (0.07, 0), (0.025, 0.03), (0.015, 0.11), (0.075, 0.15), (0.085, 0.24), (0.07, 0.24), (0.0, 0.18)]
    me = bpy.data.meshes.new('cup'); o = bpy.data.objects.new('cup', me); bpy.context.collection.objects.link(o)
    vs = [bm.verts.new((r, 0, z)) for r, z in prof]
    for a, b in zip(vs, vs[1:]): bm.edges.new((a, b))
    bmesh.ops.spin(bm, geom=bm.verts[:] + bm.edges[:], cent=(0, 0, 0), axis=(0, 0, 1), steps=24, angle=2 * math.pi); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
    bm.to_mesh(me); bm.free(); o.location = (cx - 1.05, cy - 0.15, 1.13); setmat(o, gold); smooth(o, 0)
    export('throne')

# ---------------------------------------------------------------- the castle wall and gatehouse at night (front face at y = wy)
def castle(wy=24.0, top=7.5, gx=3.6, gw=3.0, gh=4.6):
    reset(); MATS.clear()
    stone = [mat(f'stone{i}', c) for i, c in enumerate([(0.25, 0.25, 0.47), (0.3, 0.3, 0.54), (0.22, 0.21, 0.42), (0.34, 0.33, 0.58)])]
    mortar = mat('mortar', (0.2, 0.19, 0.36)); slate = mat('slate', (0.2, 0.22, 0.45), rough=0.5); iron = mat('iron', (0.1, 0.08, 0.08), rough=0.5)
    wood = mat('wood', (0.35, 0.2, 0.1)); red = mat('banner', (0.62, 0.07, 0.09)); gold = mat('gold', (0.85, 0.6, 0.2), metal=0.5)
    glow = mat('window_e_', (1.0, 0.62, 0.25)); glow.node_tree.nodes['Principled BSDF'].inputs['Emission Color'].default_value = (1.0, 0.6, 0.25, 1); glow.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 3.0
    # the wall core (mortar colour) with an arch hole, then stone courses laid over its front face
    box((-30, wy + 0.05, 0), (30, wy + 1.6, top), mortar, 0.0, 'core')
    gate_hole = box((gx - gw / 2, wy - 0.5, -0.1), (gx + gw / 2, wy + 2, gh - gw / 2), mortar, 0.0, 'hole')
    cyl_h = cyl((gx, wy + 0.75, gh - gw / 2), gw / 2, 2.5, mortar, seg=32, name='holearch'); cyl_h.rotation_euler = (math.pi / 2, 0, 0)
    for cut in (gate_hole, cyl_h):
        md = bpy.data.objects['core'].modifiers.new('cut', 'BOOLEAN'); md.object = cut; md.operation = 'DIFFERENCE'
    bpy.context.view_layer.objects.active = bpy.data.objects['core']; bpy.ops.object.modifier_apply(modifier='cut'); bpy.ops.object.modifier_apply(modifier='cut.001')
    bpy.data.objects.remove(gate_hole); bpy.data.objects.remove(cyl_h)
    sh, sw = 0.42, 0.8
    def course(x0, x1, z0, z1, y, skip=None):
        bm = bmesh.new(); n = 0
        for j in range(int((z1 - z0) / sh)):
            z = z0 + j * sh; x = x0 - (j % 2) * sw / 2
            while x < x1:
                w = sw * (0.75 + 0.5 * R.random()); a, b = max(x, x0), min(x + w, x1)
                if b - a > 0.15 and not (skip and skip(a, b, z)):
                    m = bmesh.ops.create_cube(bm, size=1)['verts']
                    for v in m: v.co = Vector((a + 0.03 + (v.co.x + 0.5) * (b - a - 0.06), y - 0.06 - (v.co.y + 0.5) * (0.06 + 0.05 * R.random()), z + 0.03 + (v.co.z + 0.5) * (sh - 0.06)))
                    n += 1
                x += w
        me = bpy.data.meshes.new('course'); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('course', me); bpy.context.collection.objects.link(o)
        for i in range(4): o.data.materials.append(stone[i])
        for p in o.data.polygons: p.material_index = (p.index // 6) % 4 if R.random() < 0.6 else R.randrange(4)
        md = o.modifiers.new('bv', 'BEVEL'); md.width = 0.035; md.segments = 2
        return o
    inside_gate = lambda a, b, z: b > gx - gw / 2 - 0.05 and a < gx + gw / 2 + 0.05 and z < gh + 0.1
    course(-30, 30, 0, top, wy + 0.05, inside_gate)
    for x in [x * 1.3 for x in range(-23, 23)]: box((x, wy + 0.02, top), (x + 0.75, wy + 1.6, top + 0.85), stone[(int(x * 10) % 4)], 0.03, 'merlon')
    for x in [x * 0.9 for x in range(-33, 33)]: box((x, wy - 0.15, top - 0.35), (x + 0.4, wy + 0.1, top - 0.05), stone[1], 0.02, 'corbel')
    # the gate: voussoirs round the arch, a portcullis, warm light behind, an iron-banded door ajar
    for k in range(15):
        a = math.pi * k / 14; r0 = gw / 2
        b = box((-0.2, -0.12, -0.12), (0.2, 0.12, 0.12), stone[3], 0.02, 'vous'); b.location = (gx + (r0 + 0.2) * math.cos(a), wy - 0.05, gh - gw / 2 + (r0 + 0.2) * math.sin(a)); b.rotation_euler = (0, -a + math.pi / 2, 0)
    box((gx - gw / 2, wy + 1.3, 0), (gx + gw / 2, wy + 1.4, gh), glow, 0.0, 'gatelight')
    for x in [gx - gw / 2 + 0.15 + 0.27 * i for i in range(11)]: box((x, wy + 0.5, 0), (x + 0.07, wy + 0.6, gh), iron, 0.01, 'bar')
    for z in [0.5 + 0.65 * i for i in range(7)]: box((gx - gw / 2, wy + 0.48, z), (gx + gw / 2, wy + 0.62, z + 0.07), iron, 0.01, 'rail')
    for s in (-1, 1):
        x = gx + s * (gw / 2 + 0.7)
        box((x - 0.05, wy - 0.3, 3.5), (x + 0.05, wy - 0.02, 4.2), iron, 0.01, 'torchbracket'); cyl((x, wy - 0.25, 4.25), 0.09, 0.15, iron, r2=0.13, name='cup')
        sphere((x, wy - 0.25, 4.45), 0.13, glow, (1, 1, 1.6), name='flame')
    # the gatehouse keep: stone courses, a stepped crenellation, slit windows lit, a slate spire
    def tower_sq(x, w, h, d=4.0):
        box((x - w / 2, wy - 1.0, 0), (x + w / 2, wy - 1.0 + d, h), mortar, 0.0, 'keep')
        course(x - w / 2, x + w / 2, 0, h, wy - 1.0)
        box((x - w / 2 - 0.25, wy - 1.3, h - 0.4), (x + w / 2 + 0.25, wy - 1.0 + d + 0.3, h), stone[1], 0.03, 'parapet')
        for k in range(5): box((x - w / 2 - 0.25 + k * (w + 0.5) / 5, wy - 1.35, h), (x - w / 2 - 0.25 + k * (w + 0.5) / 5 + (w + 0.5) / 9, wy - 1.0 + d + 0.3, h + 1.0), stone[k % 4], 0.03, 'merlon')
        for (wx, wz) in [(0, h - 4), (-1, 5.5), (1, 5.5), (0, 2.6)]:
            box((x + wx - 0.22, wy - 1.08, wz), (x + wx + 0.22, wy - 1.0, wz + 0.75), glow, 0.0, 'win')
            box((x + wx - 0.32, wy - 1.12, wz + 0.75), (x + wx + 0.32, wy - 1.02, wz + 0.85), stone[3], 0.01, 'lintel')
    tower_sq(-1.2, 4.4, 13.5)
    cyl((-1.2, wy + 1.0, 16.6), 2.0, 4.6, slate, r2=0.0, seg=4, name='spire').rotation_euler = (0, 0, math.pi / 4)
    for s in (-1, 1): cyl((-1.2 + s * 2.3, wy - 1.0, 14.8), 0.35, 1.6, slate, r2=0.0, seg=8, name='turret')
    cyl((-1.2, wy + 1.0, 19.4), 0.03, 1.4, iron, name='mast'); box((-1.17, wy + 0.98, 19.6), (-0.4, wy + 1.0, 20.0), red, 0.0, 'pennant')
    # round towers with corbelled tops and slate cones
    for (x, h) in [(-10, 11.0), (9.5, 12.0), (15, 10.0)]:
        bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=2.0, depth=h, location=(x, wy + 1.5, h / 2)); t = bpy.context.object; setmat(t, stone[0])
        bm = bmesh.new(); bm.from_mesh(t.data)
        for v in bm.verts: pass
        bm.free()
        for j in range(int(h / sh)):
            for k in range(28):
                a = (k + (j % 2) * 0.5) / 28 * 2 * math.pi
                if math.sin(a) > 0.2: continue
                b = box((-0.2, -0.04, -0.18), (0.2, 0.04, 0.18), stone[(j + k) % 4], 0.02, 'tstone'); b.location = (x + 2.02 * math.cos(a), wy + 1.5 + 2.02 * math.sin(a), j * sh + 0.21); b.rotation_euler = (0, 0, a + math.pi / 2)
        cyl((x, wy + 1.5, h + 0.2), 2.3, 0.5, stone[1], seg=32, name='corbelring')
        cyl((x, wy + 1.5, h + 2.3), 2.5, 4.2, slate, r2=0.0, seg=32, name='cone')
        box((x - 0.2, wy - 0.55, h * 0.6), (x + 0.2, wy - 0.45, h * 0.6 + 0.7), glow, 0.0, 'win')
    # banners hung from the keep and the wall, gold borders
    for x in (-2.4, 0.0): box((x - 0.36, wy - 1.12, 7.2), (x + 0.36, wy - 1.06, 10.8), red, 0.0, 'banner'); box((x - 0.06, wy - 1.14, 8.2), (x + 0.06, wy - 1.13, 9.6), gold, 0.0, 'emblem')
    for x in (6.0, 11.5): box((x - 0.36, wy - 0.08, 3.2), (x + 0.36, wy - 0.03, 6.8), red, 0.0, 'banner'); box((x - 0.06, wy - 0.1, 4.4), (x + 0.06, wy - 0.09, 5.6), gold, 0.0, 'emblem')
    export('castle')

# ---------------------------------------------------------------- a haystack and a round bush (local, base at the origin)
def haystack():
    reset(); MATS.clear(); hay = mat('hay', (0.72, 0.55, 0.2), rough=0.95)
    o = sphere((0, 0, 0), 1.0, hay, (1.25, 1.0, 1.2), seg=48, name='stack'); displace(o, 'CLOUDS', 0.08, 0.06, sub=2)
    bm = bmesh.new(); bm.from_mesh(o.data)
    for v in bm.verts:
        if v.co.z < 0: v.co.z *= 0.05
    bm.to_mesh(o.data); bm.free()
    for k in range(260):
        a, z = R.random() * 2 * math.pi, R.random() * 0.9
        c = cyl((1.2 * math.cos(a) * math.sqrt(1 - z * z), 1.0 * math.sin(a) * math.sqrt(1 - z * z), z * 1.2), 0.008, 0.35, mat('straw', (0.86, 0.7, 0.32)), seg=4, name='straw')
        c.rotation_euler = (R.uniform(-1, 1), R.uniform(-1, 1), a)
    export('haystack')

def bush():
    reset(); MATS.clear(); leaf = [mat('leaf0', (0.17, 0.33, 0.3)), mat('leaf1', (0.24, 0.42, 0.37)), mat('leaf2', (0.12, 0.25, 0.24))]
    for k in range(9):
        a = k / 9 * 2 * math.pi; r = 0.45 if k else 0
        o = sphere((r * math.cos(a), r * math.sin(a), 0.55 + 0.25 * R.random()), 0.45 + 0.1 * R.random(), leaf[k % 3], seg=24, name='clump'); displace(o, 'VORONOI', 0.12, 0.06, sub=1)
    export('bush')

if __name__ == '__main__':
    which = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else 'all'
    for name, fn in [('dragon', dragon), ('throne', throne), ('castle', castle), ('haystack', haystack), ('bush', bush)]:
        if which in ('all', name): fn()
