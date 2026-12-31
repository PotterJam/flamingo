import bpy, math, re
import numpy as np
from mathutils import Matrix, Vector, Euler, Quaternion

V = lambda *a: Vector(a)
SHOULDER, ELBOW, WRIST = V(15.4, .4, 52.6), V(23.9, 1, 44.0), V(31.9, -.6, 35.8)
HIP, KNEE, ANKLE = V(5.8, .3, 31.2), V(6.7, -.5, 17.7), V(7.1, .7, 4.6)
ALONG = (WRIST - ELBOW).normalized(); FORWARD = V(0, -1, 0)
BALL, TOE = V(7.8, -4.2, 1.2), V(7.8, -8.8, 1.1)

BONES = [
    ('root', None, V(0, 0, 0), V(0, 6, 0), 0), ('pelvis', 'root', V(0, .3, 33), V(0, .2, 38.5), 8.4), ('spine', 'pelvis', V(0, .2, 38.5), V(0, -.1, 47), 8.8),
    ('chest', 'spine', V(0, -.1, 47), V(0, .4, 55.5), 8.6), ('belly', 'pelvis', V(0, -3, 41.5), V(0, -7.5, 41), 4.9), ('collar', 'chest', V(0, 2, 57), V(0, 8.5, 60), 6),
    ('neck1', 'chest', V(0, .4, 55.5), V(0, .4, 59.5), 6), ('neck2', 'neck1', V(0, .4, 59.5), V(0, .2, 63.5), 6), ('head', 'neck2', V(0, .2, 63.5), V(0, -2, 74), 8),
    ('ruff', 'head', V(0, 2, 68), V(0, 9, 66), 7), ('gun', 'root', V(0, 0, 100), V(0, -4, 100), 1),
]
SIDES = [
    ('clavicle', 'chest', V(2.4, .4, 53.6), SHOULDER, 4.4), ('upperarm', 'clavicle', SHOULDER, ELBOW, 4.6), ('forearm', 'upperarm', ELBOW, WRIST, 3),
    ('hand', 'forearm', WRIST, WRIST + ALONG * 3.9, 1.7), ('fingers1', 'hand', WRIST + ALONG * 3.9, WRIST + ALONG * 5.3, .9), ('fingers2', 'fingers1', WRIST + ALONG * 5.3, WRIST + ALONG * 7.4, .75),
    ('thumb', 'hand', WRIST + ALONG * .9 + V(0, -1.3, 0), WRIST + ALONG * 3.8 + V(-.7, -3.0, -.7), .8), ('ear', 'head', V(4.8, -.4, 72), V(9.2, 2.6, 77.4), 3.2),
    ('thigh', 'pelvis', HIP, KNEE, 5), ('shin', 'thigh', KNEE, ANKLE, 3.8), ('foot', 'shin', ANKLE, BALL, 2.5), ('toe', 'foot', BALL, TOE, 2.3),
    ('hand_ik', 'root', WRIST, WRIST + ALONG * 3.9, 0), ('elbow_pole', 'root', ELBOW + V(1, 13, -1), ELBOW + V(1, 16, -1), 0),
    ('foot_ik', 'root', ANKLE, BALL, 0), ('knee_pole', 'root', KNEE + V(0, -18, 0), KNEE + V(0, -21, 0), 0),
]
CENTRE = {b[0] for b in BONES}
mirror = lambda v: V(-v.x, v.y, v.z)


def angle(base, end, pole):
    n = (end.tail_local - base.head_local).cross(pole - base.head_local); p = n.cross(base.tail_local - base.head_local); x = base.matrix_local.col[0].xyz
    a = x.angle(p); return -a if x.cross(p).angle(base.tail_local - base.head_local) < 1 else a


def skeleton(scene):
    arm = bpy.data.objects.new('Bear rig', bpy.data.armatures.new('Bear rig')); scene.collection.objects.link(arm)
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
            if key in ('pelvis', 'spine', 'chest'): q[:, 0] /= 1.25
            d = b - a; t = np.clip(((q - a) @ d) / (d @ d), 0, 1); return np.linalg.norm(q - a - t[:, None] * d, axis=1) - r
        if n in bones: names.append(n); ds.append(dist(n))
        else:
            for s, on in (('.L', left), ('.R', ~left)):
                if on.any(): names.append(n + s); ds.append(np.where(on, dist(n + s), 1e6))
    ds = np.array(ds)
    if ob.name == 'Head and neck': ds[names.index('head')] -= 9 * np.clip((-v[:, 1] - 4.5) / 3, 0, 1)
    soft = .75 if len(names) > 1 else 1
    if 'chest' in ob['bones'] or 'pelvis' in ob['bones'] or 'neck1' in ob['bones']: soft = 1.1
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


def foot(p, s, x, y, z=0, pitch=0, out=10):
    side = 1 if s == '.L' else -1; o, a = math.radians(out) * side, math.radians(pitch)
    flat = V(math.sin(o), -math.cos(o), 0); rest = math.atan2(-3.4, 4.9)
    ahead = flat * math.cos(rest - a) + V(0, 0, math.sin(rest - a)); up = V(0, 0, math.cos(rest - a)) - flat * math.sin(rest - a)
    p.place('foot_ik' + s, (x * side, y, 4.6 + z), ahead, up)


def loose(p, ears=0, ruff=0, belly=0, tilt=0):
    for s, k in (('.L', 1), ('.R', -1)): p.turn('ear' + s, x=-ears, z=k * ears * .35 + tilt)
    p.turn('ruff', x=ruff, z=tilt * .6); p.turn('belly', x=belly * 2.2, move=(0, -abs(belly) * .06, -belly * .2)); p.turn('collar', x=ruff * .25)


def relaxed(p):
    p.turn('root'); p.turn('pelvis', y=-4, z=8, move=(-1.6, 0, -.5)); p.turn('spine', x=-2, y=4, z=-3); p.turn('chest', x=3, y=3, z=-5)
    p.turn('neck1', x=2, z=4); p.turn('neck2', z=5); p.turn('head', x=2, y=-4, z=10); loose(p)
    foot(p, '.R', 6.4, .6, out=14); foot(p, '.L', 9.6, -3.4, out=26); p.place('knee_pole.L', (12, -24, 18)); p.place('knee_pole.R', (-8, -22, 18))
    p.place('hand_ik.L', (18, -4, 33.5), (.1, -.35, -1), (1, -.2, 0)); p.place('elbow_pole.L', (30, 18, 42)); curl(p, '.L', 40, 45, 10)
    p.place('hand_ik.R', (-18.5, -3, 33), (.1, -.25, -1), (-1, -.2, 0)); p.place('elbow_pole.R', (-28, 18, 42)); curl(p, '.R', 40, 45, 10)


def portrait(p):
    p.turn('root'); p.turn('pelvis', y=-3, z=6, move=(-1.2, 0, 0)); p.turn('spine', x=-4, y=3); p.turn('chest', x=-4, y=4, z=4)
    p.turn('neck1', x=-2, z=8); p.turn('neck2', x=-2, z=9); p.turn('head', x=-7, z=14); loose(p, 4, 6)
    foot(p, '.R', 7.4, .6, out=18); foot(p, '.L', 9.2, -2.6, out=24); p.place('knee_pole.L', (12, -24, 18)); p.place('knee_pole.R', (-10, -22, 18))
    p.place('hand_ik.L', (15.5, -13, 47), (-.8, -.2, .4), (.2, -1, .2)); p.place('elbow_pole.L', (36, 10, 34)); curl(p, '.L', 60, 70)
    p.place('hand_ik.R', (-18.5, -3, 33), (.1, -.25, -1), (-1, -.2, 0)); p.place('elbow_pole.R', (-28, 18, 42)); curl(p, '.R', 60, 70, 10)


MARKERS = [('Healthy', 1), ('Hurt', 13), ('Critical', 25), ('Shot', 37), ('Blast', 38), ('Legs', 39), ('Knockdown', 51), ('Dash', 62), ('Recoil', 68), ('Shotgun', 77), ('Shotgun recoil', 113), ('Strikes', 122), ('Reactions', 133), ('Guard', 143), ('Swing', 155), ('Bat', 161), ('Relaxed', 173), ('Portrait', 174), ('Rest', 175)]
LOST = ('Harness strap.R', 'Buckle.R', 'Buckle keeper.R', 'Collar snap.L')
LEGS = ('Trouser', 'Cargo', 'Sole', 'Boot')
SHEET, SCALE = 172, 1.03
MELEE = lambda f: 122 <= f <= SHEET
TORSO = lambda f: f <= 36 or 68 <= f <= 121 or 143 <= f <= 154 or 161 <= f <= SHEET
LONG = lambda f: 77 <= f <= 121
BAT = lambda f: 155 <= f <= SHEET
def harm(f):
    return 2 if f == 37 else (f - 1) // 12 if f <= 36 else (f - 68) // 3 if 68 <= f <= 76 else (f - 77) // 12 if 77 <= f <= 112 else (f - 113) // 3 if 113 <= f <= 121 else 0
CENTRES = {37: (0, 0), 38: (0, 0), 51: (0, 2), 52: (0, 6), 53: (0, -4), 54: (0, 2), 55: (0, 2), 56: (0, 2), 57: (0, 0), 58: (0, 2), 62: (0, 2), 63: (0, 4), 64: (0, 5), 65: (0, 3), 66: (0, 0)}
FLAT = re.compile('stitching|seam|Zip|Scratches|Nostril|Mouth|Pupil|Lash|glint|Iris|Eye white|badge paw'); SOFT = re.compile('^(Brow|Head|Muzzle|Ear|Paw fur)')
TINY = re.compile('[Bb]uckle|stud|snap|keeper|Nose'); TIGHT = re.compile('Paw|Cuff|flap|Boot|Collar|strap|claws')


CALM = [('Fur', 2.4), ('Grave fur', 2.4), ('Head', 2.4), ('Muzzle', 1.4), ('Ear', .9), ('Shirt', 1), ('Jacket', .8), ('Collar', .8), ('Paw claws', .13), ('Paw', .8), ('Cuff', .6), ('Brow', .6), ('Trousers', .5)]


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
    piece, legs = name.startswith('Piece'), name.startswith(LEGS)
    gone = (f != 38) if piece else f == 38 or (name.startswith('Wound') and not harm(f)) or (name.startswith('Grave') and harm(f) < 2) or (name.startswith('Shot ') and f != 37) or (name.startswith(LOST) and harm(f) == 2) or name == ('Pistol' if LONG(f) else 'Long gun') or (MELEE(f) and name == 'Pistol') or (not BAT(f) and name == 'Bat')
    aside = f <= SHEET and (name in ('Pistol', 'Long gun', 'Bat') or 'stitching' in name or (TORSO(f) and legs) or (39 <= f <= 50 and not legs))
    return gone or aside, gone


def build(scene):
    from moves import LIVING, HURT, CRITICAL, FALL, DASH, KICK, SHOULDERED, SHOVE, STRIDES, shot, stand
    from melee import STRIKES, REACTIONS, GUARD
    from bat import SWING, READY
    from blast import scatter
    arm, bones = skeleton(scene)
    for ob in list(bpy.data.objects):
        if ob.type == 'MESH': bind(ob, arm, bones); del ob['bones']
    order = LIVING + HURT + CRITICAL + [shot, stand] + STRIDES + FALL + DASH + KICK + SHOULDERED + SHOVE + STRIKES + REACTIONS + GUARD + SWING + READY + [relaxed, portrait, lambda p: None]
    for f, fn in enumerate(order, 1): p = Pose(arm, f); fn(p); p.finish()
    scatter(scene)
    for ob in bpy.data.objects:
        if ob.type != 'MESH': continue
        name = ob.name.split(' ', 2)[-1] if ob.name.startswith('Piece') else ob.name
        ob['Ink'] = 0 if FLAT.search(name) else 1 if SOFT.search(name) else 2; ob['Smooth'] = next((v for k, v in CALM if name.startswith(k)), .08 if TINY.search(name) else .13 if TIGHT.search(name) else .2)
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
