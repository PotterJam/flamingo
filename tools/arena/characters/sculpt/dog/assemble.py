import bpy, pickle, os, sys
import numpy as np
from pathlib import Path
REPO = Path(__file__).resolve().parents[5]
sys.modules['numpy._core'] = np.core; sys.modules['numpy._core.multiarray'] = np.core.multiarray; sys.modules['numpy._core.numeric'] = np.core.numeric
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

SOURCE = f'{REPO}/tools/arena/characters/flamingo.blend'
LOOKS = {1: ('Red canvas', 0xd33b40), 2: ('Oxblood leather', 0x812436), 3: ('White fur', 0xffe0b8), 4: ('Collar', 0xf6c991), 5: ('Tan fur', 0xf59e46), 6: ('Ear', 0xa64a2b), 7: ('Nose', 0x2b1e28), 8: ('Ink blue', 0x2c2338), 9: ('Iris', 0xb0561f),
         10: ('Steel', 0x9a90a6), 11: ('Brass', 0xffbd6d), 12: ('Eye white', 0xfff1d9), 13: ('Seam', 0x6a1c30), 14: ('Twill', 0x4b2a35), 15: ('Boot hide', 0x9e4731)}

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
with bpy.data.libraries.load(SOURCE) as (have, get):
    get.materials = list(have.materials)
mats = {m.pass_index: m for m in bpy.data.materials}
for m in mats.values(): m.use_fake_user = True
for i, (label, h) in LOOKS.items(): mats[i].name = label; mats[i].diffuse_color = (*[((h >> k & 255) / 255) ** 2.2 for k in (16, 8, 0)], 1)

GROUPS = {'Head': ('Head', 'Face', 'Eye', 'Iris', 'Pupil', 'Lash', 'Blush', 'Brow', 'Nose', 'Mouth', 'Lid', 'Crown', 'Cheek'), 'Ears': ('Ear', 'Fringe'), 'Tail': ('Tail',), 'Wounds': ('Wound', 'Grave', 'Shot'), 'Legs': ('Trousers', 'Belt', 'Cargo', 'Sole', 'Trainer', 'Toe', 'Tongue', 'Laces', 'Boot'), 'Hands': ('Paw', 'Forearm', 'Pistol', 'Long gun')}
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


for p in pickle.load(open('/tmp/dog3d/parts.pkl', 'rb')):
    v = p['verts']
    if p['mirror']:
        add(p['name'] + '.L', v, p['polys'], p)
        add(p['name'] + '.R', v * np.array([-1, 1, 1], np.float32), [q[::-1] for q in p['polys']], p)
    else: add(p['name'], v, p['polys'], p)
print('OBJECTS', len(bpy.data.objects), 'FACES', sum(len(o.data.polygons) for o in bpy.data.objects))
if not os.environ.get('NORIG'):
    import rig; rig.build(scene)
bpy.ops.outliner.orphans_purge(do_recursive=True)
bpy.ops.wm.save_as_mainfile(filepath=os.environ.get('OUT', '/tmp/dog3d/model.blend'), compress=True)
