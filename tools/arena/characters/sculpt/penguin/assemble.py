import bpy, pickle, os, sys
import numpy as np
from pathlib import Path
REPO = Path(__file__).resolve().parents[5]
sys.modules['numpy._core'] = np.core; sys.modules['numpy._core.multiarray'] = np.core.multiarray; sys.modules['numpy._core.numeric'] = np.core.numeric
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

SOURCE = f'{REPO}/tools/arena/characters/flamingo.blend'
LOOKS = [('Flight cloth', 0x3f4a8a), ('Lens', 0xf4521c), ('Silk', 0x515789), ('Harness', 0xb3a596), ('Storm collar', 0xe9d8c0), ('Feathers', 0x2b2c58), ('Beak', 0xff8f24), ('Kohl', 0x16142a), ('Signal orange', 0xf8601a), ('Steel', 0x9b97a6), ('Lens streak', 0xffcf74), ('Face', 0xf7ecd9), ('Stitching', 0x7a4a3a), ('Trousers', 0x2a2c55), ('Milk', 0xfff8e6)]

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
with bpy.data.libraries.load(SOURCE) as (have, get):
    get.materials = list(have.materials)
mats = {m.pass_index: m for m in bpy.data.materials}
for m in mats.values(): m.use_fake_user = True
for i, (name, tone) in enumerate(LOOKS, 1):
    linear = [((c / 255 + .055) / 1.055) ** 2.4 if c > 10 else c / 3294.6 for c in (tone >> 16, tone >> 8 & 255, tone & 255)]; mats[i].name = name; mats[i].diffuse_color = (*linear, 1)
    for node in mats[i].node_tree.nodes if mats[i].use_nodes else ():
        if node.type == 'BSDF_PRINCIPLED': node.inputs['Base Color'].default_value = (*linear, 1)

GROUPS = {'Head': ('Head', 'Face', 'Eye', 'Iris', 'Pupil', 'Lash', 'Blush', 'Bill', 'Mouth', 'Nostril', 'Goggle'), 'Wounds': ('Wound', 'Grave', 'Shot'), 'Feathers': ('Feather', 'Tail'), 'Pack': ('Pack', 'Ribbon'), 'Legs': ('Trouser', 'Ankle', 'Webbed', 'Claws'), 'Hands': ('Glove', 'Gauntlet', 'Forearm', 'Pistol', 'Long gun')}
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


for p in pickle.load(open('/tmp/peng3d/parts.pkl', 'rb')):
    v = p['verts']
    if p['mirror']:
        add(p['name'] + '.L', v, p['polys'], p)
        add(p['name'] + '.R', v * np.array([-1, 1, 1], np.float32), [q[::-1] for q in p['polys']], p)
    else: add(p['name'], v, p['polys'], p)
print('OBJECTS', len(bpy.data.objects), 'FACES', sum(len(o.data.polygons) for o in bpy.data.objects))
if not os.environ.get('NORIG'):
    import rig; rig.build(scene)
bpy.ops.outliner.orphans_purge(do_recursive=True)
bpy.ops.wm.save_as_mainfile(filepath=os.environ.get('OUT', '/tmp/peng3d/model.blend'), compress=True)
