import bpy, pickle, os, sys
import numpy as np
from pathlib import Path
REPO = Path(__file__).resolve().parents[5]
sys.modules['numpy._core'] = np.core; sys.modules['numpy._core.multiarray'] = np.core.multiarray; sys.modules['numpy._core.numeric'] = np.core.numeric
sys.dont_write_bytecode = True; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

SOURCE = f'{REPO}/tools/arena/characters/flamingo.blend'
NAMES = {1: ('Track blue', '3548b8'), 2: ('Vermilion trim', 'd8382f'), 3: ('Ear pink', 'f28a8c'), 4: ('Harness webbing', '9a93a4'), 5: ('Short fur', 'fbe9d0'), 6: ('Ruff fur', 'fff1dc'), 7: ('Nose pink', 'ee6f78'), 8: ('Ink navy', '231f42'), 9: ('Iris blue', '5a8fc0'), 10: ('Buckle steel', 'b4aebc'), 11: ('Brass', 'f0ad4e'), 12: ('White stripe', 'fff0d8'), 13: ('Seam', '1c1f58'), 14: ('Trouser blue', '2f40a6'), 15: ('Glint', 'fff6e4')}

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
with bpy.data.libraries.load(SOURCE) as (have, get):
    get.materials = list(have.materials)
mats = {m.pass_index: m for m in bpy.data.materials}
for m in mats.values():
    m.use_fake_user = True
    if m.pass_index in NAMES:
        name, code = NAMES[m.pass_index]; m.name = name; m.diffuse_color = (*((int(code[i:i+2], 16) / 255) ** 2.2 for i in (0, 2, 4)), 1)

GROUPS = {'Head': ('Head', 'Eye', 'Iris', 'Pupil', 'Lash', 'Blush', 'Nose', 'Mouth', 'Muzzle', 'Cheek', 'Crown', 'Nape'), 'Ears': ('Ear',), 'Wounds': ('Wound', 'Grave', 'Shot'), 'Legs': ('Trouser', 'Foot', 'Claws'), 'Tail': ('Cotton', 'Bob'), 'Hands': ('Paw', 'Pistol', 'Long gun')}
cols = {}
def collection(name):
    key = next((g for g, starts in GROUPS.items() if name.startswith(starts)), 'Jacket')
    if key not in cols: cols[key] = bpy.data.collections.new(key); scene.collection.children.link(cols[key])
    return cols[key]


def add(name, verts, polys, part):
    me = bpy.data.meshes.new(name); me.from_pydata(verts.tolist(), [], polys); me.update()
    ob = bpy.data.objects.new(name, me); collection(name).objects.link(ob)
    me.materials.append(mats[part['mat']]); me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    if part['faces']:
        s = ob.modifiers.new('Relax', 'CORRECTIVE_SMOOTH' if False else 'SMOOTH'); s.factor = .5; s.iterations = 6
        k = ob.modifiers.new('Reduce', 'DECIMATE'); k.ratio = min(1, part['faces'] * 2 / len(me.polygons))
        dg = bpy.context.evaluated_depsgraph_get(); done = bpy.data.meshes.new_from_object(ob.evaluated_get(dg)); ob.modifiers.clear()
        ob.data = done; bpy.data.meshes.remove(me); done.name = name
    ob['bones'] = part['bones']
    return ob


for p in pickle.load(open('/tmp/new3d/parts.pkl', 'rb')):
    v = p['verts']
    if p['mirror']:
        add(p['name'] + '.L', v, p['polys'], p)
        add(p['name'] + '.R', v * np.array([-1, 1, 1], np.float32), [q[::-1] for q in p['polys']], p)
    else: add(p['name'], v, p['polys'], p)
print('OBJECTS', len(bpy.data.objects), 'FACES', sum(len(o.data.polygons) for o in bpy.data.objects))
if not os.environ.get('NORIG'):
    import rig; rig.build(scene)
bpy.ops.outliner.orphans_purge(do_recursive=True)
bpy.ops.wm.save_as_mainfile(filepath=os.environ.get('OUT', '/tmp/new3d/model.blend'), compress=True)
