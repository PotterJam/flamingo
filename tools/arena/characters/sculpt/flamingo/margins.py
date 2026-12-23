import bpy
import numpy as np
s = bpy.context.scene
for f in range(1, s.frame_end + 1):
    s.frame_set(f); dg = bpy.context.evaluated_depsgraph_get(); lo, hi, who = np.full(2, 1e9), np.full(2, -1e9), ['', '', '', '']; far = 0
    cam = s.camera; half = cam.data.ortho_scale / 2; c = np.array(cam.location)[:2]
    for o in bpy.data.objects:
        if o.type != 'MESH' or o.hide_render: continue
        e = o.evaluated_get(dg); me = e.to_mesh(); v = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', v)
        v = (v.reshape(-1, 3) @ np.array(o.matrix_world.to_3x3()).T + np.array(o.matrix_world.translation))[:, :2] - c; e.to_mesh_clear()
        far = max(far, np.hypot(*v.T).max())
        for k in (0, 1):
            if v[:, k].min() < lo[k]: lo[k] = v[:, k].min(); who[k] = o.name
            if v[:, k].max() > hi[k]: hi[k] = v[:, k].max(); who[k + 2] = o.name
    room = [half + lo[0], half + lo[1], half - hi[0], half - hi[1]]; k = int(np.argmin(room))
    print('M', f, 'half', round(half, 1), 'room L/front/R/back', [round(float(r), 1) for r in room], 'radius', round(float(far) / s['Model scale'], 1), '<<< ' + who[k] if room[k] < .9 else '')
