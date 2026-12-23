import bpy, math, random
import numpy as np
from mathutils import Matrix, Vector, Euler

HEAD = {'neck2', 'head', 'ruff', 'ear'}
def chunk(bone, x):
    base, _, side = bone.partition('.')
    if base in HEAD: return 'head'
    if base in ('neck1', 'collar'): return 'collar'
    if base in ('chest', 'spine', 'clavicle', 'belly'): return 'coat' + ('.L' if x > 0 else '.R')
    if base == 'pelvis': return 'hips'
    if base in ('foot', 'toe', 'shin'): return 'boot.' + side
    return {'upperarm': 'sleeve', 'forearm': 'paw', 'hand': 'paw', 'fingers1': 'paw', 'fingers2': 'paw', 'thumb': 'paw', 'thigh': 'thigh'}.get(base, 'hips') + ('.' + side if side and base != 'pelvis' else '')

LAND = {
    'head': ((-6, -15, 9), (-52, 18, -24)), 'collar': ((20, 5, 3), (24, 10, 60)), 'coat.L': ((9, 14, 6), (-78, 24, -50)), 'coat.R': ((-15, 9, 6), (-86, -16, 48)),
    'hips': ((13, -14, 5), (-90, 0, 68)), 'sleeve.L': ((31, 19, 4), (0, 40, 74)), 'sleeve.R': ((-29, -4, 4), (0, -28, -38)), 'paw.L': ((33, -9, 4), (20, 10, 110)), 'paw.R': ((-27, -24, 4), (0, 40, -24)),
    'thigh.L': ((26, -26, 5), (84, 0, 34)), 'thigh.R': ((-31, 17, 5), (88, 0, -72)), 'boot.L': ((8, -34, 6), (-24, 60, 28)), 'boot.R': ((-4, 34, 6), (30, -66, 160)),
}
LOOSE = ('Harness back', 'Harness strap.L', 'Pocket flap.R', 'Buckle.R', 'Cargo pocket.L')


def scatter(scene):
    scene.frame_set(1); bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); rng = random.Random(7); made, groups = [], {}
    sources = [o for o in bpy.data.objects if o.type == 'MESH' and not o.name.startswith(('Pistol', 'Long gun', 'Wound', 'Grave', 'Shot'))]
    for ob in sources:
        names = [g.name for g in ob.vertex_groups]; me = ob.evaluated_get(dg).to_mesh(); m = ob.matrix_world
        co = [m @ v.co for v in me.vertices]; best = [max(v.groups, key=lambda g: g.weight).group if v.groups else 0 for v in me.vertices]
        loose = ob.name.startswith(LOOSE); keys = [('loose ' + ob.name) if loose else chunk(names[b], c.x) for b, c in zip(best, co)]
        faces = {}
        for q in me.polygons: faces.setdefault(keys[q.vertices[0]], []).append(tuple(q.vertices))
        for key, polys in faces.items():
            used = sorted({i for q in polys for i in q}); at = {i: n for n, i in enumerate(used)}
            groups.setdefault(key, []).append((ob.name, [co[i] for i in used], [tuple(at[i] for i in q) for q in polys], ob.data.materials[0]))
        ob.evaluated_get(dg).to_mesh_clear()
    col = bpy.data.collections.new('Blast'); scene.collection.children.link(col)
    def add(name, verts, polys, mat):
        me = bpy.data.meshes.new(name); me.from_pydata(verts, [], polys); me.materials.append(mat); me.polygons.foreach_set('use_smooth', [True] * len(polys)); o = bpy.data.objects.new(name, me); col.objects.link(o); made.append(o)
    mats = {m.pass_index: m for m in bpy.data.materials}
    for key, bits in groups.items():
        cloud = np.array([v for _, vs, _, _ in bits for v in vs]); mid = Vector((cloud.max(0) + cloud.min(0)) / 2)
        if key in LAND: place, turn = LAND[key]
        else:
            a, r = rng.uniform(0, 6.28), rng.uniform(20, 38); place, turn = (math.cos(a) * r, math.sin(a) * r, 2.5), (rng.uniform(60, 110), rng.uniform(-30, 30), rng.uniform(0, 360))
        spin = Euler([math.radians(a) for a in turn]).to_matrix(); put = [[spin @ (v - mid) for v in vs] for _, vs, _, _ in bits]
        low = min(v.z for vs in put for v in vs); shift = Vector((place[0], place[1], -low))
        for (name, _, polys, mat), vs in zip(bits, put): add(f'Piece {key} {name}', [v + shift for v in vs], polys, mat)
        if key in LAND and not key.startswith('boot'):
            for _ in range(3):
                bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=1, location=(0, 0, 0)); o = bpy.context.object; s = Vector((rng.uniform(1.2, 2.8), rng.uniform(1, 2.2), rng.uniform(.8, 1.6))); c = shift + Vector((rng.uniform(-5, 5), rng.uniform(-5, 5), rng.uniform(.6, 3)))
                vs = [Vector((v.co.x * s.x, v.co.y * s.y, v.co.z * s.z)) * (1 + .3 * math.sin(v.co.x * 5 + v.co.y * 7)) + c for v in o.data.vertices]; polys = [tuple(q.vertices) for q in o.data.polygons]; bpy.data.objects.remove(o)
                add(f'Piece gore {key}', vs, polys, mats[rng.choice((16, 16, 17))])
