import bpy, math, os, sys
"""where the game must draw the gun or bat: x, y, angle, length"""
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import rig
s = bpy.context.scene; arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
for o in bpy.data.objects: o.hide_viewport = o.type == 'MESH'
for f in [1, 77, *range(68, 77), *range(113, 122), *range(155, 162)]:
    s.frame_set(f); g = arm.evaluated_get(bpy.context.evaluated_depsgraph_get()).pose.bones['gun']; d = (g.tail - g.head).normalized(); yaw = math.atan2(d.x, -d.y); L = math.hypot(d.x, d.y)
    back = 3.64 if rig.LONG(f) else 4.19; _, (cx, cy) = rig.view(f); r = 0 if rig.BAT(f) else back * L + 2 * d.z
    print('G', f, [round((g.head.x - cx) / rig.SCALE - math.sin(yaw) * r, 1), round((cy - g.head.y) / rig.SCALE - math.cos(yaw) * r, 1), round(-yaw, 2), round(L, 2)])
