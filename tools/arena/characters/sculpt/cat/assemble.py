import bpy, pickle, os, sys
import numpy as np
from pathlib import Path
REPO = Path(__file__).resolve().parents[5]
sys.modules['numpy._core'] = np.core; sys.modules['numpy._core.multiarray'] = np.core.multiarray; sys.modules['numpy._core.numeric'] = np.core.numeric
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

SOURCE = f'{REPO}/tools/arena/characters/flamingo.blend'
NAMES = ['', 'Mulberry', 'Welt', 'Ear tuft', 'Hide', 'Wrap', 'Black fur', 'Nose', 'Sumi', 'Amber', 'Nickel', 'Gilt', 'Ivory', 'Coral', 'Trouser twill', 'Cream']

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
with bpy.data.libraries.load(SOURCE) as (have, get):
    get.materials = list(have.materials)
mats = {m.pass_index: m for m in bpy.data.materials}
PREVIEW = [None, 0x943968, 0x5c2450, 0x6a5a80, 0xa87a5c, 0xc2a07c, 0x3b3153, 0xf47f80, 0x1a1324, 0xffb32e, 0xa39ab0, 0xffc447, 0xfff0c7, 0xf0787c, 0x34293f, 0xffe9c0]
linear = lambda c: c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4
for i, m in mats.items():
    m.use_fake_user = True
    if i < len(NAMES):
        m.name = NAMES[i]; rgb = [linear((PREVIEW[i] >> k & 255) / 255) for k in (16, 8, 0)]; m.diffuse_color = (*rgb, 1)
        if m.node_tree:
            for n in m.node_tree.nodes:
                if n.type == 'BSDF_PRINCIPLED': n.inputs['Base Color'].default_value = (*rgb, 1)
                if n.type == 'EMISSION': n.inputs['Color'].default_value = (*rgb, 1)

GROUPS = {'Head': ('Head', 'Eye', 'Iris', 'Pupil', 'Lash', 'Brow', 'Blush', 'Nose', 'Mouth', 'Whisker'), 'Wounds': ('Wound', 'Grave', 'Shot'), 'Fur': ('Ruff', 'Nape', 'Crown', 'Ear'), 'Tail': ('Tail',), 'Legs': ('Trousers', 'Trouser', 'Belt', 'Gaiter', 'Foot', 'Toe'), 'Hands': ('Paw', 'Forearm', 'Pistol', 'Long gun')}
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


for p in pickle.load(open('/tmp/cat3d/parts.pkl', 'rb')):
    v = p['verts']
    if p['mirror']:
        add(p['name'] + '.L', v, p['polys'], p)
        add(p['name'] + '.R', v * np.array([-1, 1, 1], np.float32), [q[::-1] for q in p['polys']], p)
    else: add(p['name'], v, p['polys'], p)
print('OBJECTS', len(bpy.data.objects), 'FACES', sum(len(o.data.polygons) for o in bpy.data.objects))
if not os.environ.get('NORIG'):
    import rig; rig.build(scene)
bpy.ops.outliner.orphans_purge(do_recursive=True)
bpy.ops.wm.save_as_mainfile(filepath=os.environ.get('OUT', '/tmp/cat3d/model.blend'), compress=True)
