import bpy, math, os, sys
from mathutils import Vector

"""SHOTS: name:frame:azimuth:elevation:distance:targetz[:clay], comma separated"""
s = bpy.context.scene
for o in bpy.data.objects:
    if o.type in ('ARMATURE', 'EMPTY') or o.name in ('Pistol', 'Long gun'): o.hide_render = True
s.render.engine = 'BLENDER_WORKBENCH'
s.view_settings.view_transform = 'Standard'; s.view_settings.exposure = .55
s.render.film_transparent = False; s.render.use_compositing = False
s.world = s.world or bpy.data.worlds.new('Look'); s.world.color = (.035, .035, .035)
sh = s.display.shading
sh.light = 'STUDIO'; sh.show_cavity = True; sh.cavity_type = 'BOTH'; sh.show_shadows = False; sh.show_object_outline = False
s.display.render_aa = '16' if os.environ.get('FINE') else '8'
data = bpy.data.cameras.new('Look'); cam = bpy.data.objects.new('Look', data); s.collection.objects.link(cam); s.camera = cam
data.lens = 85; data.clip_end = 5000
W, H = map(int, os.environ.get('SIZE', '700x900').split('x'))
s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = W, H, 100
s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_mode = 'RGB'


def shot(name, frame, az, el, dist, tz, clay=False):
    s.frame_set(int(frame)); a, e = math.radians(float(az)), math.radians(float(el))
    d = Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)))
    cam.location = Vector((0, 0, float(tz))) + d * float(dist)
    cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler() if float(el) < 89 else (0, 0, 0)
    sh.color_type = 'SINGLE' if clay else 'MATERIAL'; sh.single_color = (.62, .6, .58)
    s.render.filepath = f"{os.environ.get('DIR', '/tmp/bear3d/look')}/{name}.png"; bpy.ops.render.render(write_still=True)


for line in os.environ['SHOTS'].split(','):
    name, frame, az, el, dist, tz, *clay = line.split(':'); shot(name, frame, az, el, dist, tz, bool(clay))
