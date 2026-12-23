import bpy, pickle, os, sys
import numpy as np
from pathlib import Path
REPO = Path(__file__).resolve().parents[5]
sys.modules['numpy._core'] = np.core; sys.modules['numpy._core.multiarray'] = np.core.multiarray; sys.modules['numpy._core.numeric'] = np.core.numeric
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

SOURCE = f'{REPO}/tools/arena/characters/flamingo.blend'
PAINT = {1: ('Persimmon', 'ed6231'), 2: ('Webbing', '9a8d94'), 3: ('Patch red', 'c92738'), 4: ('Navy knit', '34335a'), 5: ('Pad green', '93bb3c'), 6: ('Amber tape', 'f0a02f'), 7: ('Wet green', '86b53a'), 8: ('India', '2a2440'), 9: ('Amber iris', 'ffae35'), 10: ('Buckle steel', '9a90a6'), 11: ('Brass', 'f3b04a'), 12: ('Cream', 'ffeccb'), 13: ('Freckles', '4b7a32'), 14: ('Slate twill', '4b4560'), 15: ('Throat', 'ffd266')}

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
with bpy.data.libraries.load(SOURCE) as (have, get):
    get.materials = list(have.materials)
mats = {m.pass_index: m for m in bpy.data.materials}
for m in mats.values(): m.use_fake_user = True
for i, (label, tint) in PAINT.items():
    mats[i].name = label; mats[i].diffuse_color = (*[(int(tint[k:k+2], 16) / 255) ** 2.2 for k in (0, 2, 4)], 1)

GROUPS = {'Head': ('Head', 'Throat', 'Mouth', 'Nostril', 'Eye', 'Iris', 'Pupil', 'Lash', 'Shut', 'Spot', 'Blush'), 'Wounds': ('Wound', 'Grave', 'Shot'), 'Legs': ('Trouser', 'Knee', 'Cargo', 'Foot'), 'Hands': ('Hand', 'Pistol', 'Long gun')}
cols = {}
def collection(name):
    key = 'Jacket' if name.startswith('Harness') else next((g for g, starts in GROUPS.items() if name.startswith(starts)), 'Jacket')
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


for p in pickle.load(open('/tmp/frog3d/parts.pkl', 'rb')):
    v = p['verts']
    if p['mirror']:
        add(p['name'] + '.L', v, p['polys'], p)
        add(p['name'] + '.R', v * np.array([-1, 1, 1], np.float32), [q[::-1] for q in p['polys']], p)
    else: add(p['name'], v, p['polys'], p)
print('OBJECTS', len(bpy.data.objects), 'FACES', sum(len(o.data.polygons) for o in bpy.data.objects))
if not os.environ.get('NORIG'):
    import rig; rig.build(scene)
bpy.ops.outliner.orphans_purge(do_recursive=True)
bpy.ops.wm.save_as_mainfile(filepath=os.environ.get('OUT', '/tmp/frog3d/model.blend'), compress=True)
