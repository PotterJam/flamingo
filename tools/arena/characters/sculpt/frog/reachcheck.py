import bpy
s = bpy.context.scene; arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE'); b = arm.pose.bones
for f in range(1, 122):
    if 14 <= f <= 24 or 26 <= f <= 36 or 39 <= f <= 50: continue
    s.frame_set(f); dg = bpy.context.evaluated_depsgraph_get(); a = arm.evaluated_get(dg).pose.bones
    r = lambda v: [round(x, 1) for x in v]
    miss = {q: round((a['hand.' + q].head - a['hand_ik.' + q].head).length, 1) for q in 'RL'}
    o = bpy.data.objects['Head'].evaluated_get(dg); m = o.to_mesh(); tip = min((o.matrix_world @ v.co).y for v in m.vertices)
    print('R', f, 'gun', r(a['gun'].head), 'miss', miss, 'shoulderR', r(a['upperarm.R'].head), 'beak', round(tip, 1), 'wristR', r(a['hand.R'].head))
