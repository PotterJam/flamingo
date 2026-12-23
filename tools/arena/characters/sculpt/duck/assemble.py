import bpy, pickle, os, sys
import numpy as np
from pathlib import Path
REPO = Path(__file__).resolve().parents[5]
sys.modules['numpy._core'] = np.core; sys.modules['numpy._core.multiarray'] = np.core.multiarray; sys.modules['numpy._core.numeric'] = np.core.numeric
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

SOURCE = f'{REPO}/tools/arena/characters/flamingo.blend'
NAMES = ['', 'Flight green', 'Lacquer orange', 'Sheepskin', 'Harness leather', 'Down', 'Crest', 'Bill', 'Ink', 'Glove', 'Buckle', 'Zip brass', 'Porcelain', 'Thread', 'Trouser twill', 'Knit rib']
COLOURS = [0, 0x2f6a68, 0xf0701f, 0xf6dcb8, 0x855348, 0xffc93f, 0xffbd2e, 0xff8c25, 0x241a30, 0x4a3850, 0xb7a29a, 0xe8a551, 0xfff0d8, 0x6b3a34, 0x24465a, 0x234650]

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
with bpy.data.libraries.load(SOURCE) as (have, get):
    get.materials = list(have.materials)
mats = {m.pass_index: m for m in bpy.data.materials}
for i, m in mats.items():
    m.use_fake_user = True
    if i < 16: m.name = NAMES[i]; m.diffuse_color = [((COLOURS[i] >> k & 255) / 255) ** 2.2 for k in (16, 8, 0)] + [1]; m.use_nodes = False

GROUPS = {'Head': ('Head', 'Face', 'Eye', 'Iris', 'Pupil', 'Lash', 'Blush', 'Bill', 'Nostril', 'Shut'), 'Wounds': ('Wound', 'Grave', 'Shot'), 'Feathers': ('Feather', 'Crown volume'), 'Legs': ('Trouser', 'Cargo', 'Web', 'Claw', 'Tail'), 'Hands': ('Glove', 'Gauntlet', 'Pistol', 'Long gun')}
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
