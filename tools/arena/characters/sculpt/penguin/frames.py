import bpy, math, os, sys
from mathutils import Vector
"""FRAMES=1,68 : for each built frame an overhead cel view plus 3D views with the gun, and the drawn gun's placement"""
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import rig
s = bpy.context.scene; O = '/tmp/pframes'; os.makedirs(O, exist_ok=True); over = s.camera
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
for a in bpy.data.actions:
    curves = a.layers[0].strips[0].channelbags[0].fcurves
    for c in [c for c in curves if c.data_path in ('hide_render', 'hide_viewport')]: curves.remove(c)
s.render.engine = 'BLENDER_WORKBENCH'; s.view_settings.view_transform = 'Standard'; s.view_settings.exposure = .55
s.world = s.world or bpy.data.worlds.new('Look'); s.world.color = (.035, .035, .035)
sh = s.display.shading; sh.light = 'STUDIO'; sh.show_cavity = True; sh.cavity_type = 'BOTH'; sh.color_type = 'MATERIAL'; s.display.render_aa = '8'; s.render.use_compositing = False
s.render.resolution_x = s.render.resolution_y = 480; s.render.resolution_percentage = 100; s.render.image_settings.file_format = 'PNG'
data = bpy.data.cameras.new('W'); cam = bpy.data.objects.new('W', data); s.collection.objects.link(cam); data.lens = 85; data.clip_end = 5000
def vis(f, k):
    for o in bpy.data.objects: 
        if o.type == 'MESH': o.hide_render = o.hide_viewport = rig.hidden(o.name, f)[k]
for f in map(int, os.environ['FRAMES'].split(',')):
    vis(f, 1); s.frame_set(f); dg = bpy.context.evaluated_depsgraph_get(); b = arm.evaluated_get(dg).pose.bones
    miss = [round((b['hand.' + q].head - b['hand_ik.' + q].head).length, 1) for q in 'RL']
    bill = bpy.data.objects['Bill'].evaluated_get(dg); m = bill.to_mesh(); tip = min((bill.matrix_world @ v.co).y for v in m.vertices)
    g = b['gun']; d = g.tail - g.head; d.normalize(); yaw = math.atan2(d.x, -d.y); L = math.hypot(d.x, d.y); long = rig.LONG(f)
    back = 3.64 if long else 4.19; _, (cx, cy) = rig.view(f); lift = 2 * d.z
    x = (g.head.x - cx) / rig.SCALE - math.sin(yaw) * (back * L + lift); y = (cy - g.head.y) / rig.SCALE - math.cos(yaw) * (back * L + lift)
    print('G', f, [round(x, 1), round(y, 1), round(-yaw, 2), round(L, 2)], 'miss', miss, 'beak', round(tip, 1), 'gun', [round(q, 1) for q in g.head])
    s.camera = over; vis(f, 0); s.render.filepath = f'{O}/{f}-top.png'; bpy.ops.render.render(write_still=True)
    vis(f, 1); s.camera = cam
    for tag, az, el, dist, z in (('l', 50, 16, 190, 56), ('r', -75, 8, 190, 54)):
        a, e = math.radians(az), math.radians(el); v = Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)))
        cam.location = Vector((0, -6, z)) + v * dist; cam.rotation_euler = (-v).to_track_quat('-Z', 'Y').to_euler(); s.render.filepath = f'{O}/{f}-{tag}.png'; bpy.ops.render.render(write_still=True)
