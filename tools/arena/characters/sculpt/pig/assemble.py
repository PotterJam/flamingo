import bpy, pickle, os, sys
import numpy as np
from pathlib import Path
REPO = Path(__file__).resolve().parents[5]
sys.modules['numpy._core'] = np.core; sys.modules['numpy._core.multiarray'] = np.core.multiarray; sys.modules['numpy._core.numeric'] = np.core.numeric
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

SOURCE = f'{REPO}/tools/arena/characters/flamingo.blend'
PAINT = [('Flight blue', 0x86a0de), ('Harness navy', 0x34365a), ('Ear well', 0xb84a5e), ('Plum collar', 0x7c3567), ('Pig pink', 0xff9c8e), ('Straw bristle', 0xffd9ab), ('Snout', 0xf0636c), ('Ink navy', 0x241d38), ('Iris blue', 0x4a63b0), ('Buckle steel', 0x9a94ac), ('Brass orange', 0xf49a36), ('Stripe white', 0xfff0da), ('Seam blue', 0x454e92), ('Fatigue twill', 0x4a4a7c), ('Cream', 0xffecca)]

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
with bpy.data.libraries.load(SOURCE) as (have, get):
    get.materials = list(have.materials)
mats = {m.pass_index: m for m in bpy.data.materials}
linear = lambda c: (c / 255 / 12.92) if c <= 10 else ((c / 255 + .055) / 1.055) ** 2.4
for m in mats.values(): m.use_fake_user = True
for i, (name, h) in enumerate(PAINT, 1): mats[i].name = name; mats[i].diffuse_color = (*(linear(h >> k & 255) for k in (16, 8, 0)), 1)

GROUPS = {'Head': ('Head', 'Eye', 'Iris', 'Pupil', 'Lash', 'Shut', 'Brow', 'Blush', 'Snout', 'Nostril', 'Mouth', 'Bristle', 'Tuft'), 'Ears': ('Ear', 'Nicked', 'Torn'), 'Wounds': ('Wound', 'Grave', 'Shot '), 'Legs': ('Trousers', 'Knee', 'Cargo', 'Sole', 'Boot', 'Toe', 'Curly'), 'Hands': ('Trotter', 'Hoof', 'Pistol', 'Long gun')}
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


for p in pickle.load(open('/tmp/pig3d/parts.pkl', 'rb')):
    v = p['verts']
    if p['mirror']:
        add(p['name'] + '.L', v, p['polys'], p)
        add(p['name'] + '.R', v * np.array([-1, 1, 1], np.float32), [q[::-1] for q in p['polys']], p)
    else: add(p['name'], v, p['polys'], p)
print('OBJECTS', len(bpy.data.objects), 'FACES', sum(len(o.data.polygons) for o in bpy.data.objects))
if not os.environ.get('NORIG'):
    import rig; rig.build(scene)
bpy.ops.outliner.orphans_purge(do_recursive=True)
bpy.ops.wm.save_as_mainfile(filepath=os.environ.get('OUT', '/tmp/pig3d/model.blend'), compress=True)
