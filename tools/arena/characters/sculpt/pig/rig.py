import bpy, math, re
import numpy as np
from mathutils import Matrix, Vector, Euler, Quaternion

V = lambda *a: Vector(a)
SHOULDER, ELBOW, WRIST = V(10.2, .4, 56), V(18.2, 1, 47.9), V(25.5, -.6, 40.4)
HIP, KNEE, ANKLE = V(4.8, .4, 27), V(5.6, -.5, 16), V(5.9, .7, 4.6)
ALONG = (WRIST - ELBOW).normalized(); FORWARD = V(0, -1, 0)
def grown(p):
    t = min(1, max(0, (p.z - 60) / 6)); t = t * t * (3 - 2 * t); c = V(0, .8, 62)
    return c + (p - c) * (1 + .17 * t) + V(0, 0, .6 * t)
BONES = [
    ('root', None, V(0, 0, 0), V(0, 6, 0), 0), ('pelvis', 'root', V(0, .3, 28.5), V(0, .2, 34.5), 7.4), ('spine', 'pelvis', V(0, .2, 34.5), V(0, -.1, 45.5), 7.6),
    ('chest', 'spine', V(0, -.1, 45.5), V(0, .3, 56.3), 7), ('neck', 'chest', V(0, .4, 56.5), V(0, .4, 62.5), 5.6), ('head', 'neck', V(0, .4, 62.5), grown(V(0, -1, 76)), 8),
    ('tuft', 'head', grown(V(0, .4, 75)), grown(V(0, -.6, 80)), 2), ('gun', 'root', V(0, 0, 100), V(0, -4, 100), 1),
    ('tail1', 'pelvis', V(0, 8.4, 30), V(0, 12, 31.2), 1.4), ('tail2', 'tail1', V(0, 12, 31.2), V(0, 16.6, 30.6), 1.4),
]
SIDES = [
    ('ear1', 'head', grown(V(4.6, 2.4, 72.4)), grown(V(11.8, 2, 76.6)), 2), ('ear2', 'ear1', grown(V(11.8, 2, 76.6)), grown(V(16.2, -7.4, 70)), 2),
    ('clavicle', 'chest', V(1.4, .4, 56.6), SHOULDER, 3.6), ('upperarm', 'clavicle', SHOULDER, ELBOW, 3.8), ('forearm', 'upperarm', ELBOW, WRIST, 2.2),
    ('hand', 'forearm', WRIST, WRIST + ALONG * 3.4, 1.5), ('fingers1', 'hand', WRIST + ALONG * 3.4, WRIST + ALONG * 5.0, 1.0), ('fingers2', 'fingers1', WRIST + ALONG * 5.0, WRIST + ALONG * 6.8, .9),
    ('thumb', 'hand', WRIST + ALONG * .9 + V(0, -1, 0), WRIST + ALONG * 3.6 + V(-.6, -2.5, -.5), .8),
    ('thigh', 'pelvis', HIP, KNEE, 4), ('shin', 'thigh', KNEE, ANKLE, 3), ('foot', 'shin', ANKLE, V(6.4, -3.2, 1.4), 2.2), ('toe', 'foot', V(6.4, -3.2, 1.4), V(6.2, -7, 1.2), 2),
    ('hand_ik', 'root', WRIST, WRIST + ALONG * 3.4, 0), ('elbow_pole', 'root', ELBOW + V(1, 13, -1), ELBOW + V(1, 16, -1), 0),
    ('foot_ik', 'root', ANKLE, V(6.4, -3.2, 1.4), 0), ('knee_pole', 'root', KNEE + V(0, -18, 0), KNEE + V(0, -21, 0), 0),
]
CENTRE = {b[0] for b in BONES}
mirror = lambda v: V(-v.x, v.y, v.z)


def angle(base, end, pole):
    n = (end.tail_local - base.head_local).cross(pole - base.head_local); p = n.cross(base.tail_local - base.head_local); x = base.matrix_local.col[0].xyz
    a = x.angle(p); return -a if x.cross(p).angle(base.tail_local - base.head_local) < 1 else a


def skeleton(scene):
    arm = bpy.data.objects.new('Pig rig', bpy.data.armatures.new('Pig rig')); scene.collection.objects.link(arm)
    bpy.context.view_layer.objects.active = arm; arm.select_set(True); bpy.ops.object.mode_set(mode='EDIT')
    every = list(BONES)
    for n, p, a, b, r in SIDES:
        for s, f in (('.L', lambda v: v.copy()), ('.R', mirror)): every.append((n + s, p if p in CENTRE else p + s, f(a), f(b), r))
    for n, p, a, b, r in every:
        e = arm.data.edit_bones.new(n); e.head, e.tail = a, b; e.use_deform = r > 0
        along = (b - a).normalized(); e.align_roll(V(0, 0, 1) if abs(along.y) > .8 else V(0, -1, 0))
        if p: e.parent = arm.data.edit_bones[p]
    bpy.ops.object.mode_set(mode='POSE')
    b = arm.data.bones
    for s in ('.L', '.R'):
        for low, up, target, pole in (('forearm', 'upperarm', 'hand_ik', 'elbow_pole'), ('shin', 'thigh', 'foot_ik', 'knee_pole')):
            c = arm.pose.bones[low + s].constraints.new('IK'); c.target = c.pole_target = arm; c.subtarget, c.pole_subtarget = target + s, pole + s
            c.chain_count = 2; c.pole_angle = angle(b[up + s], b[low + s], b[pole + s].head_local)
        for bone, target in (('hand', 'hand_ik'), ('foot', 'foot_ik')):
            c = arm.pose.bones[bone + s].constraints.new('COPY_ROTATION'); c.target = arm; c.subtarget = target + s
    for pb in arm.pose.bones: pb.rotation_mode = 'QUATERNION'
    for s in ('.L', '.R'): arm.pose.bones['hand' + s].scale = (1.12, 1.12, 1.12)
    bpy.ops.object.mode_set(mode='OBJECT')
    for part, names in (('Controls', ('root', 'gun', 'hand_ik', 'elbow_pole', 'foot_ik', 'knee_pole')), ('Deform', ())):
        col = arm.data.collections.new(part)
        for bone in arm.data.bones:
            if bool(names) == bone.name.startswith(names or '~'): col.assign(bone)
    return arm, {n: (a, b, r) for n, p, a, b, r in every}


def bind(ob, arm, bones):
    v = np.empty(len(ob.data.vertices) * 3, np.float32); ob.data.vertices.foreach_get('co', v); v = v.reshape(-1, 3)
    names, ds = [], []
    left = v[:, 0] > 0
    for n in ob['bones']:
        def dist(key):
            a, b, r = bones[key]; a, b = np.array(a), np.array(b); q = v.copy()
            if key in ('pelvis', 'spine', 'chest'): q[:, 0] /= 1.55
            d = b - a; t = np.clip(((q - a) @ d) / (d @ d), 0, 1); return np.linalg.norm(q - a - t[:, None] * d, axis=1) - r
        if n in bones: names.append(n); ds.append(dist(n))
        else:
            for s, on in (('.L', left), ('.R', ~left)):
                if on.any(): names.append(n + s); ds.append(np.where(on, dist(n + s), 1e6))
    ds = np.array(ds); soft = .75 if len(names) > 1 else 1
    if 'chest' in ob['bones'] or 'pelvis' in ob['bones'] or 'neck' in ob['bones']: soft = 1.1
    if 'fingers1' in ob['bones']: soft = .28
    w = np.exp(-(ds - ds.min(0)) / soft); w[w < .02] = 0; w /= w.sum(0)
    for n, row in zip(names, w):
        g = ob.vertex_groups.new(name=n)
        q = np.round(row * 200).astype(int)
        for level in np.unique(q[q > 0]): g.add(np.nonzero(q == level)[0].tolist(), level / 200, 'REPLACE')
    m = ob.modifiers.new('Rig', 'ARMATURE'); m.object = arm; m.use_deform_preserve_volume = True
    ob.parent = arm


class Pose:
    def __init__(self, arm, frame): self.arm, self.f = arm, frame; self.done = set()
    def key(self, pb):
        for c in ('location', 'rotation_quaternion'): pb.keyframe_insert(c, frame=self.f)
        self.done.add(pb.name)
    def turn(self, name, x=0, y=0, z=0, move=(0, 0, 0)):
        pb = self.arm.pose.bones[name]; r = self.arm.data.bones[name].matrix_local.to_3x3()
        d = Euler([math.radians(a) for a in (x, y, z)], 'XYZ').to_matrix()
        pb.rotation_quaternion = (r.inverted() @ d @ r).to_quaternion(); pb.location = r.inverted() @ Vector(move); self.key(pb)
    def place(self, name, at, along=None, face=None):
        pb = self.arm.pose.bones[name]; bone = self.arm.data.bones[name]; m = bone.matrix_local.copy()
        if along is not None:
            y = Vector(along).normalized(); f = Vector(face); f = (f - y * f.dot(y)).normalized()
            old = bone.matrix_local.to_3x3(); y0 = old.col[1].normalized(); f0 = Vector(self.rest_face(name)); f0 = (f0 - y0 * f0.dot(y0)).normalized()
            new = Matrix((y, f, y.cross(f))).transposed(); was = Matrix((y0, f0, y0.cross(f0))).transposed()
            m = (new @ was.inverted() @ old).to_4x4()
        m.translation = Vector(at); b = bone.matrix_local.inverted() @ m
        pb.location = b.translation; pb.rotation_quaternion = b.to_quaternion(); self.key(pb)
    def rest_face(self, name):
        if name.startswith('hand'):
            s = 1 if name.endswith('.L') else -1; return (.7 * s, 0, .7)
        return (0, 0, 1)
    def stream(self, names, dirs, face, parent='chest', move=(0, 0, 0)):
        bpy.context.view_layer.update(); rest = self.arm.data.bones
        D = (self.arm.pose.bones[parent].matrix @ rest[parent].matrix_local.inverted()).to_3x3(); f = Vector(face); shift = D.inverted() @ Vector(move)
        for n, d in zip(names, dirs):
            y = Vector(d).normalized(); b = rest[n]; y0 = (b.tail_local - b.head_local).normalized(); f0 = V(0, 1, .35)
            frame = lambda y, f: (lambda g: Matrix((y, g, y.cross(g))).transposed())((f - y * f.dot(y)).normalized())
            want = frame(y, f) @ frame(y0, f0).inverted(); local = D.inverted() @ want; m = rest[n].matrix_local.to_3x3()
            pb = self.arm.pose.bones[n]; pb.rotation_quaternion = (m.inverted() @ local @ m).to_quaternion(); pb.location = m.inverted() @ shift; shift = V(0, 0, 0); self.key(pb); D = want
    def finish(self):
        for pb in self.arm.pose.bones:
            if pb.name in self.done: continue
            pb.location = (0, 0, 0); pb.rotation_quaternion = (1, 0, 0, 0); self.key(pb)


def curl(p, s, first, second, thumb=0):
    side = 1 if s == '.L' else -1
    for n, a in (('fingers1', first), ('fingers2', second)):
        pb = p.arm.pose.bones[n + s]; r = p.arm.data.bones[n + s].matrix_local.to_3x3(); axis = r.inverted() @ V(0, -1, 0)
        pb.rotation_quaternion = Quaternion(axis, math.radians(-a) * side); pb.location = (0, 0, 0); p.key(pb)
    pb = p.arm.pose.bones['thumb' + s]; r = p.arm.data.bones['thumb' + s].matrix_local.to_3x3()
    pb.rotation_quaternion = Quaternion(r.inverted() @ ALONG if side > 0 else r.inverted() @ mirror(ALONG), math.radians(thumb) * side); pb.location = (0, 0, 0); p.key(pb)


def foot(p, s, x, y, z=0, pitch=0, out=8):
    side = 1 if s == '.L' else -1; o, a = math.radians(out) * side, math.radians(pitch)
    flat = V(math.sin(o), -math.cos(o), 0); rest = math.atan2(-3.2, 3.93)
    ahead = flat * math.cos(rest - a) + V(0, 0, math.sin(rest - a)); up = V(0, 0, math.cos(rest - a)) - flat * math.sin(rest - a)
    p.place('foot_ik' + s, (x * side, y, 4.6 + z), ahead, up)


def ears(p, lift=0, sweep=0, flop=0, left=(0, 0, 0), right=(0, 0, 0)):
    for s, k, own in (('.L', 1, left), ('.R', -1, right)):
        a, b, c = lift + own[0], sweep + own[1], flop + own[2]
        p.turn('ear1' + s, x=-b * .25, y=-a * k, z=b * k); p.turn('ear2' + s, x=-c * .8, y=-(a * .5 + c * .5) * k, z=(b * .6 + c * .2) * k)


def relaxed(p):
    p.turn('root'); p.turn('pelvis', y=-5, z=8, move=(-1.4, 0, -.5)); p.turn('spine', x=-3, y=5, z=-3); p.turn('chest', x=2, y=4, z=-5); p.turn('neck', x=0, z=8); p.turn('head', x=-3, y=-4, z=14); ears(p, 4)
    foot(p, '.R', 4.4, .6, out=12); foot(p, '.L', 7.6, -3, out=26); p.place('knee_pole.L', (11, -22, 18)); p.place('knee_pole.R', (-6, -20, 18))
    p.place('hand_ik.L', (13.6, -3, 36), (-.75, -.45, -.5), (.5, -.75, .4)); p.place('elbow_pole.L', (30, 12, 50)); curl(p, '.L', 35, 40)
    p.place('hand_ik.R', (-17, -1.6, 35), (.1, -.25, -1), (-1, -.2, 0)); p.place('elbow_pole.R', (-20, 18, 44)); curl(p, '.R', 40, 45, 10)


def portrait(p):
    p.turn('root'); p.turn('pelvis', z=6); p.turn('spine', x=-4); p.turn('chest', x=-4, z=4); p.turn('neck', x=-6, z=-12); p.turn('head', x=-12, y=4, z=-26); ears(p, 6)
    foot(p, '.R', 6, .6, out=14); foot(p, '.L', 7, -2.6, out=22); p.place('knee_pole.L', (11, -22, 18)); p.place('knee_pole.R', (-8, -20, 18))
    for s, k in (('.L', 1), ('.R', -1)): p.place('hand_ik' + s, (k * 13, -3, 39), (-.75 * k, -.45, -.5), (.5 * k, -.75, .4)); p.place('elbow_pole' + s, (k * 30, 10, 50)); curl(p, s, 35, 40)


MARKERS = [('Healthy', 1), ('Hurt', 13), ('Critical', 25), ('Shot', 37), ('Blast', 38), ('Legs', 39), ('Knockdown', 51), ('Dash', 62), ('Recoil', 68), ('Shotgun', 77), ('Shotgun recoil', 113), ('Strikes', 122), ('Reactions', 133), ('Guard', 143), ('Swing', 155), ('Bat', 161), ('Relaxed', 173), ('Portrait', 174), ('Rest', 175)]
WHOLE, NICKED, TORN = ('Ear.', 'Ear well.', 'Ear crease'), ('Nicked ear',), ('Torn ear',)
LOST = ('Buckle.R', 'Collar snap.R')
LEGS = ('Trousers', 'Cargo', 'Sole', 'Boot', 'Toe', 'Knee pad')
SHEET, SCALE = 172, 1.06
MELEE = lambda f: 122 <= f <= SHEET
TORSO = lambda f: f <= 36 or 68 <= f <= 121 or 143 <= f <= 154 or 161 <= f <= SHEET
LONG = lambda f: 77 <= f <= 121
BAT = lambda f: 155 <= f <= SHEET
def harm(f):
    return 2 if f == 37 else (f - 1) // 12 if f <= 36 else (f - 68) // 3 if 68 <= f <= 76 else (f - 77) // 12 if 77 <= f <= 112 else (f - 113) // 3 if 113 <= f <= 121 else 0
CENTRES = {37: (3, -7.4), 38: (-1, -2.5), 51: (0, 0), 52: (0, 3), 53: (-3, 6), 54: (-5, 8), 55: (-4, 8), 56: (-4, 8), 57: (0, 5), 58: (0, 0), 62: (0, -1), 63: (0, 2), 64: (0, 5), 65: (0, 4.4), 66: (0, 0)}
FLAT = re.compile('stitching|seam|Blush|Nostril|Pupil|Lash|Brow|glint|Iris|Eye white|stripe'); SOFT = re.compile('^(Head|Bristle|Curly)')
TINY = re.compile('Buckle|stud|snap|ring|tab|Hoof'); TIGHT = re.compile('Trotter|Cuff|Boot|Toe|Collar|Snout|Harness|Tuft')


def view(f):
    if TORSO(f): return 56 if LONG(f) or MELEE(f) else 48, (0, -2.6)
    if 39 <= f <= 50: return 64, (0, -2.6)
    return 96, CENTRES.get(f, (0, -2.6))


def camera(scene):
    data = bpy.data.cameras.new('Overhead'); cam = bpy.data.objects.new('Overhead', data); scene.collection.objects.link(cam); scene.camera = cam
    data.type = 'ORTHO'; data.clip_end = 1000; scene['Model scale'] = SCALE
    for f in range(1, SHEET + 1):
        width, (x, y) = view(f); data.ortho_scale = width * SCALE; cam.location = (x, y, 300)
        data.keyframe_insert('ortho_scale', frame=f); cam.keyframe_insert('location', frame=f)


def hidden(name, f):
    piece, legs, hurt = name.startswith('Piece'), name.startswith(LEGS), harm(f) if f != 38 else 0
    right = name.endswith('.R')
    wrong = (name.startswith('Shut') and not (f == 37 or 133 <= f <= 142 or (right and hurt == 2))) or (name.startswith(WHOLE) and hurt >= (1 if right else 3)) or (name.startswith(NICKED) and not (right and hurt == 1)) or (name.startswith(TORN) and not (right and hurt == 2))
    gone = (f != 38) if piece else f == 38 or wrong or (name.startswith('Wound') and not hurt) or (name.startswith('Grave') and hurt < 2) or (name.startswith('Shot ') and f != 37) or (name.startswith(LOST) and hurt == 2) or name == ('Pistol' if LONG(f) else 'Long gun') or (MELEE(f) and name == 'Pistol') or (not BAT(f) and name == 'Bat')
    aside = f <= SHEET and (name in ('Pistol', 'Long gun', 'Bat') or 'stitching' in name or (TORSO(f) and (legs or name == 'Curly tail')) or (39 <= f <= 50 and not legs))
    return gone or aside, gone


def build(scene):
    from moves import LIVING, HURT, CRITICAL, FALL, DASH, KICK, SHOULDERED, SHOVE, shot, stand
    from melee import STRIKES, REACTIONS, GUARD
    from bat import SWING, READY
    from blast import scatter
    arm, bones = skeleton(scene)
    for ob in list(bpy.data.objects):
        if ob.type == 'MESH': bind(ob, arm, bones); del ob['bones']
    order = LIVING + HURT + CRITICAL + [shot, stand] + LIVING + FALL + DASH + KICK + SHOULDERED + SHOVE + STRIKES + REACTIONS + GUARD + SWING + READY + [relaxed, portrait, lambda p: None]
    for f, fn in enumerate(order, 1): p = Pose(arm, f); fn(p); p.finish()
    scatter(scene)
    for ob in bpy.data.objects:
        if ob.type != 'MESH': continue
        name = ob.name.split(' ', 2)[-1] if ob.name.startswith('Piece') else ob.name
        ob['Ink'] = 0 if FLAT.search(name) else 1 if SOFT.search(name) else 2; ob['Smooth'] = .08 if TINY.search(name) else .13 if TIGHT.search(name) else .2
        for k, path in enumerate(('hide_render', 'hide_viewport')):
            last = None
            for f in range(1, len(order) + 1):
                now = hidden(ob.name, f)[k]
                if now != last: setattr(ob, path, now); ob.keyframe_insert(path, frame=f); last = now
    camera(scene)
    for a in bpy.data.actions:
        for bag in a.layers[0].strips[0].channelbags:
            for c in bag.fcurves:
                for k in c.keyframe_points: k.interpolation = 'CONSTANT'
    for n, f in MARKERS: scene.timeline_markers.new(n, frame=f)
    scene.frame_end = SHEET; scene.frame_set(1); arm.show_in_front = True; arm.data.display_type = 'STICK'
    print('RIG', len(arm.data.bones), 'bones')
