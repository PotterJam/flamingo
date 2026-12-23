import bpy, math, random
import numpy as np
from mathutils import Matrix, Vector, Euler

HEAD = {'neck2', 'head', 'ear'}
def chunk(bone, x):
    base, _, side = bone.partition('.')
    if base in HEAD: return 'head'
    if base.startswith('tail'): return 'tail' if base < 'tail5' else 'tail end'
    if base in ('chest', 'spine', 'clavicle'): return 'coat' + ('.L' if x > 0 else '.R')
    if base == 'pelvis': return 'hips'
    if base in ('foot', 'toe', 'shin'): return 'shoe.' + side
    return {'upperarm': 'sleeve', 'forearm': 'hand', 'hand': 'hand', 'fingers1': 'hand', 'fingers2': 'hand', 'thumb': 'hand', 'thigh': 'thigh'}.get(base, 'hips') + ('.' + side if side and base != 'pelvis' else '')

LAND = {
    'head': ((3, 9, 9), (-62, 24, 28)), 'tail': ((-21, 24, 3), (0, 0, 60)), 'tail end': ((24, 22, 3), (0, 10, -70)), 'coat.L': ((13, -7, 6), (-70, 30, -64)), 'coat.R': ((-13, 3, 6), (-86, -16, 42)),
    'hips': ((2, -15, 5), (-90, 0, 68)), 'sleeve.L': ((28, 9, 4), (0, 40, 74)), 'sleeve.R': ((-27, -14, 4), (0, -28, -38)), 'hand.L': ((31, -16, 4), (20, 10, 110)), 'hand.R': ((-15, -29, 4), (0, 40, -24)),
    'thigh.L': ((19, -26, 5), (84, 0, 34)), 'thigh.R': ((-31, 5, 5), (88, 0, -72)), 'shoe.L': ((8, -36, 6), (-24, 60, 28)), 'shoe.R': ((-6, 33, 6), (30, -66, 160)),
}
LOOSE = ('Ruff back', 'Ruff high.R', 'Nape', 'Crown rear', 'Epaulette.L', 'Buckle.R', 'Clasp', 'Ear.R', 'Ear lining.R', 'Ear tuft 0.R', 'Ear tuft 1.R')


def scatter(scene):
    scene.frame_set(1); bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); rng = random.Random(7); made, groups = [], {}
    sources = [o for o in bpy.data.objects if o.type == 'MESH' and not o.name.startswith(('Pistol', 'Long gun', 'Wound', 'Grave', 'Shot'))]
    for ob in sources:
        names = [g.name for g in ob.vertex_groups]; me = ob.evaluated_get(dg).to_mesh(); m = ob.matrix_world
        co = [m @ v.co for v in me.vertices]; best = [max(v.groups, key=lambda g: g.weight).group if v.groups else 0 for v in me.vertices]
        loose = ob.name.startswith(LOOSE); keys = [('loose ear' if ob.name.startswith('Ear') else 'loose ' + ob.name) if loose else chunk(names[b], c.x) for b, c in zip(best, co)]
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
        if key in LAND and not key.startswith('shoe'):
            for _ in range(3):
                bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=1, location=(0, 0, 0)); o = bpy.context.object; s = Vector((rng.uniform(1.2, 2.8), rng.uniform(1, 2.2), rng.uniform(.8, 1.6))); c = shift + Vector((rng.uniform(-5, 5), rng.uniform(-5, 5), rng.uniform(.6, 3)))
                vs = [Vector((v.co.x * s.x, v.co.y * s.y, v.co.z * s.z)) * (1 + .3 * math.sin(v.co.x * 5 + v.co.y * 7)) + c for v in o.data.vertices]; polys = [tuple(q.vertices) for q in o.data.polygons]; bpy.data.objects.remove(o)
                add(f'Piece gore {key}', vs, polys, mats[rng.choice((16, 16, 17))])
