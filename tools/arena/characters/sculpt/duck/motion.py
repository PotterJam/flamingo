import bpy, math, os, sys
from mathutils import Vector
"""FRAMES=2,3 : whole body from the side and from overhead, gun included, to /tmp/motion"""
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import rig
s = bpy.context.scene; O = '/tmp/motion'; os.makedirs(O, exist_ok=True)
for a in bpy.data.actions:
    curves = a.layers[0].strips[0].channelbags[0].fcurves
    for c in [c for c in curves if c.data_path in ('hide_render', 'hide_viewport')]: curves.remove(c)
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
s.render.engine = 'BLENDER_WORKBENCH'; s.view_settings.view_transform = 'Standard'; s.view_settings.exposure = .55
s.world = s.world or bpy.data.worlds.new('Look'); s.world.color = (.035, .035, .035)
sh = s.display.shading; sh.light = 'STUDIO'; sh.show_cavity = True; sh.cavity_type = 'BOTH'; sh.color_type = 'MATERIAL'; s.display.render_aa = '5'; s.render.use_compositing = False
s.render.resolution_x = s.render.resolution_y = 360; s.render.resolution_percentage = 100; s.render.image_settings.file_format = 'PNG'
data = bpy.data.cameras.new('W'); cam = bpy.data.objects.new('W', data); s.collection.objects.link(cam); s.camera = cam; data.type = 'ORTHO'; data.clip_end = 5000; data.ortho_scale = 100
for f in map(int, os.environ['FRAMES'].split(',')):
    for o in bpy.data.objects:
        if o.type == 'MESH': o.hide_render = o.hide_viewport = rig.hidden(o.name, f)[1]
    s.frame_set(f); b = arm.evaluated_get(bpy.context.evaluated_depsgraph_get()).pose.bones
    far = {q: round((b[a + '.' + q].head - b[t + '.' + q].head).length, 1) for q in 'RL' for a, t in (('hand', 'hand_ik'),)}
    toe = {q: round((b['foot.' + q].head - b['foot_ik.' + q].head).length, 1) for q in 'RL'}
    low = 9
    dg = bpy.context.evaluated_depsgraph_get()
    for o in bpy.data.objects:
        if o.type == 'MESH' and not o.hide_render and o.name.startswith(('Web', 'Jacket', 'Bill', 'Feather', 'Collar', 'Trousers', 'Glove')):
            e = o.evaluated_get(dg); m = e.to_mesh(); low = min(low, min((o.matrix_world @ v.co).z for v in m.vertices)); e.to_mesh_clear()
    print('P', f, 'hand miss', far, {q: [round(x, 1) for x in b['hand.' + q].head - b['hand_ik.' + q].head] for q in 'RL' if far[q] > .8}, 'foot miss', toe, 'lowest', round(low, 1))
    for tag, az, el, z in (('s', 82, 6, 42), ('t', 0, 90, 0)):
        a, e = math.radians(az), math.radians(el); v = Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)))
        cam.location = Vector((0, 0, z)) + v * 300; cam.rotation_euler = (-v).to_track_quat('-Z', 'Y').to_euler() if el < 89 else (0, 0, 0)
        s.render.filepath = f'{O}/{f}-{tag}.png'; bpy.ops.render.render(write_still=True)
