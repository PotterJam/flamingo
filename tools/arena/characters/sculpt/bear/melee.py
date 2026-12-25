from rig import V, curl, foot, loose
from moves import LIVING, body, hand, limb, poles

PAW = 1.12


def core(p, lean=14, yaw=0, at=(0, 0, 0), roll=0, spin=0, neck=0, nod=0, tilt=0, look=0, drag=(0, 0, 0)):
    p.turn('root', z=spin)
    p.turn('pelvis', x=lean * .35, y=roll * .5, z=yaw * .4, move=at)
    p.turn('spine', x=lean * .35, y=roll * .3, z=yaw * .3)
    p.turn('chest', x=lean * .3, y=roll * .2, z=yaw * .3)
    p.turn('neck1', x=-6 + neck, y=-roll * .3, z=-yaw * .35 + look * .4)
    p.turn('neck2', x=-4 + neck * .6, y=-roll * .3, z=-yaw * .3 + look * .3)
    p.turn('head', x=-lean * .7 - 6 + nod, y=tilt, z=-yaw * .3 + look * .3)
    loose(p, *drag)


def fist(p, s, at, along, grip=1.0, roll=.35):
    side = 1 if s == '.L' else -1
    p.place('hand_ik' + s, at, along, (roll * side, 0, 1))
    curl(p, s, 78 * grip + 6, 88 * grip + 6, -24 * grip)


def legs(p, l, r, kl=(12, -30, 18), kr=(-16, -26, 16)):
    foot(p, '.L', *l)
    foot(p, '.R', *r)
    poles(p, kl=kl, kr=kr)


def jab_coil(p):
    core(p, 12, 10, (0, 3, -7), nod=2, drag=(8, 5, 3))
    fist(p, '.L', (15, -8, 48), (-.2, -1, .2))
    fist(p, '.R', (-12, -16, 50), (.4, -.8, .5))
    poles(p, el=(40, 12, 30), er=(-38, 4, 26))
    legs(p, (9, -9, 1.5, -10, 10), (10.5, 9, 0, 8, 34))


def jab_hit(p):
    core(p, 24, -68, (0, -5, -7.5), nod=2, drag=(-14, -8, -4))
    fist(p, '.L', (2.5, -39, 53), (-.05, -1, 0))
    fist(p, '.R', (-14, -13, 48), (.4, -.7, .6))
    poles(p, el=(26, -14, 24), er=(-40, 10, 26))
    legs(p, (9, -17, 0, 0, 8), (10, 11, 0, 30, 32), kl=(12, -40, 18))


def cross_coil(p):
    core(p, 6, -52, (3, 0, -8), nod=4, roll=8, drag=(10, 8, 5))
    fist(p, '.L', (12, -25, 50), (-.3, -.8, .5))
    fist(p, '.R', (-24, 9, 64), (-.1, -.6, .9), .3)
    poles(p, el=(36, -8, 26), er=(-32, 34, 40))
    legs(p, (9, -15, 0, 0, 8), (11, 10, 0, 10, 44), kl=(12, -38, 18))


def cross_hit(p):
    core(p, 32, 62, (-1, -6, -9), nod=0, roll=-6, drag=(-18, -10, -6))
    fist(p, '.R', (-3.5, -37, 53), (.08, -1, -.12), .3, .1)
    fist(p, '.L', (17, -9, 48), (-.5, -.5, .7))
    poles(p, er=(-28, -16, 26), el=(42, 10, 30))
    legs(p, (11, -18, 0, 0, 14), (7, 9, 1, 44, -6), kl=(15, -40, 18), kr=(-6, -26, 12))


def cross_through(p):
    core(p, 36, 86, (1, -5, -10), nod=6, look=10, drag=(-8, -6, 6))
    fist(p, '.R', (21, -29, 46), (.9, -.4, -.2), .3, .1)
    fist(p, '.L', (20, 2, 44), (-.4, -.7, .5))
    poles(p, er=(8, -36, 6), el=(42, 18, 30))
    legs(p, (11, -17, 0, 0, 36), (3, 4, 2, 40, -26), kl=(24, -36, 18), kr=(4, -26, 12))


def spin_load(p):
    core(p, 34, 30, (0, 0, -12), spin=130, look=26, drag=(10, 6, 5))
    fist(p, '.R', (8, -18, 42), (.8, -.5, .2))
    fist(p, '.L', (-3, -17, 48), (-.8, -.4, .3))
    poles(p, er=(-34, -10, 28), el=(34, -10, 30))
    legs(p, (9, -7, 1, 22, 2), (7, 2, 0, 8, 12))


def spin_chamber(p):
    core(p, 26, 22, (-3, 1, -7), roll=-16, spin=205, look=56, drag=(-12, -8, 3))
    fist(p, '.R', (-19, -14, 44), (.5, -.8, .2))
    fist(p, '.L', (14, -17, 46), (-.7, -.6, .3))
    poles(p, er=(-40, 0, 28), el=(38, 0, 30))
    foot(p, '.R', 3, 1, 0, 14, 20)
    limb(p, '.L', (12, 2, 24), (.7, .1, -.5), (.5, .2, .8))
    poles(p, kr=(-12, -28, 16), kl=(32, -20, 36))


def kick_open(p):
    core(p, 8, 8, (-4, 2, -1), roll=-46, spin=240, look=66, drag=(-16, -10, 2))
    fist(p, '.R', (-33, -6, 36), (-.7, -.6, .1), .5)
    fist(p, '.L', (12, -18, 44), (-.5, -.8, .1))
    poles(p, er=(-36, 24, 26), el=(40, -6, 26))
    foot(p, '.R', 2, 0, 0, 22, 40)
    limb(p, '.L', (25, 7, 40), (.7, -.4, .6), (-.4, .6, .7))
    poles(p, kr=(-18, -26, 16), kl=(26, -22, 62))


def kick_hit(p):
    core(p, 2, -8, (-1, 1, .6), roll=-62, spin=270, look=70, drag=(-20, -12, -4))
    fist(p, '.R', (-38, 6, 32), (-1, .2, .1), .4)
    fist(p, '.L', (5, -20, 42), (-.6, -.8, .1))
    poles(p, er=(-34, 28, 22), el=(38, -10, 26))
    foot(p, '.R', 0, 0, 0, 24, 70)
    limb(p, '.L', (31, 0, 45), (.35, -.75, .5), (-.8, .1, .5))
    poles(p, kr=(-24, -20, 16), kl=(24, -26, 54))


def kick_through(p):
    core(p, 14, -10, (-2, 0, -3), roll=-40, spin=325, look=40, drag=(12, 8, 5))
    fist(p, '.R', (-34, 2, 40), (-.9, -.2, .3), .5)
    fist(p, '.L', (22, -18, 45), (.5, -.8, .3))
    poles(p, er=(-34, 26, 24), el=(40, 6, 26))
    foot(p, '.R', 2, 0, 0, 16, 50)
    limb(p, '.L', (28, -7, 28), (.5, -.7, .2), (-.3, .2, .9))
    poles(p, kr=(-22, -24, 16), kl=(26, -30, 42))


def rear_up(p):
    core(p, -4, 0, (0, 0, -3), spin=360, nod=5, drag=(-10, -10, -7))
    fist(p, '.L', (32, -11, 62), (.35, -.8, .5), .3)
    fist(p, '.R', (-32, -11, 62), (-.35, -.8, .5), .3)
    poles(p, el=(38, 16, 34), er=(-38, 16, 34))
    legs(p, (12, -9, 0, 0, 24), (12, 7, 0, 6, 34), kl=(20, -34, 18), kr=(-24, -26, 16))


def snapped(p):
    core(p, -18, 16, (0, 5, -4), roll=-6, neck=-14, nod=-24, tilt=-10, look=-14, drag=(-24, -14, 6))
    fist(p, '.L', (23, -15, 42), (.4, -.8, .3), .3)
    fist(p, '.R', (-22, -12, 40), (-.4, -.8, .2), .4)
    poles(p, el=(40, 8, 26), er=(-40, 8, 24))
    legs(p, (9, -8, 1, -16, 12), (11, 10, 0, 8, 36))


def rattled(p):
    core(p, 22, 8, (0, 5, -8), roll=-8, neck=10, nod=16, tilt=-14, look=-10, drag=(18, 12, 6))
    fist(p, '.L', (14, -19, 45), (-.4, -.7, .5), .4)
    fist(p, '.R', (-18, -14, 41), (.1, -.9, .2), .4)
    poles(p, el=(38, 0, 24), er=(-40, 4, 22))
    legs(p, (9, -6, 0, 0, 14), (12, 11, 0, 18, 38))


def whipped(p):
    core(p, -4, -60, (-3, 5, -5), roll=-30, neck=-4, nod=-4, tilt=-24, look=-84, drag=(-22, -12, 7))
    fist(p, '.L', (16, -26, 46), (.3, -.9, .3), .1)
    fist(p, '.R', (-31, 14, 44), (-.7, .6, .3), .1)
    poles(p, el=(40, -6, 24), er=(-30, 34, 24))
    legs(p, (7, -8, 2, 26, -24), (14, 9, 0, 0, 46), kl=(2, -30, 18), kr=(-30, -18, 16))


def reeling(p):
    core(p, 40, -30, (-4, 5, -11), roll=-22, neck=14, nod=20, tilt=-18, look=-30, drag=(20, 14, 8))
    fist(p, '.L', (13, -22, 30), (-.1, -.7, -.6), .1)
    fist(p, '.R', (-30, -6, 30), (-.5, -.5, -.6), .1)
    poles(p, el=(38, 2, 34), er=(-38, 20, 34))
    legs(p, (6, -9, 0, 0, -14), (16, 10, 0, 0, 46), kl=(6, -32, 18), kr=(-34, -18, 16))


def folded(p):
    core(p, 26, -26, (-7, 6, -4), roll=-52, neck=4, nod=0, tilt=-26, look=-56, drag=(-20, -12, 10))
    fist(p, '.L', (25, -21, 42), (.7, -.7, .2), .1)
    fist(p, '.R', (-19, -27, 34), (.1, -1, .1), .1)
    poles(p, el=(42, 6, 34), er=(-40, -4, 32))
    limb(p, '.L', (15, -6, 9), (.7, -.5, -.4), (.2, -.2, .9))
    limb(p, '.R', (2, 5, 5.4), (.4, -.8, -.2), (.2, -.2, .9))
    poles(p, kl=(20, -34, 22), kr=(-2, -34, 18))


def launched(p):
    body(p, -56, -24, 0, (0, 4, 30), (8, -6, -8), (8, -6, -10), (-10, -10, -10), (-14, -12, -16), (-26, -18, 9))
    p.turn('root', z=-46)
    hand(p, '.L', (34, -9, 50), (.8, -.6, .3), (0, 0, 1), 14)
    hand(p, '.R', (-34, -7, 48), (-.8, -.6, .2), (0, 0, 1), 14)
    poles(p, el=(38, 6, 60), er=(-40, 20, 40))
    limb(p, '.L', (25, -14, 44), (.8, -.3, .7), (0, .7, .7))
    limb(p, '.R', (-13, -23, 23), (-.5, -.9, .3), (0, .4, 1))
    poles(p, kl=(20, -20, 70), kr=(-14, -26, 60))


def corkscrew(p):
    body(p, 62, -40, 0, (0, 0, 27), (10, -8, -12), (8, -8, -14), (-14, 0, -16), (-14, 0, -20), (14, 10, -8))
    p.turn('root', z=-150)
    hand(p, '.L', (30, -14, 32), (.8, -.6, .2), (0, 0, 1), 14)
    hand(p, '.R', (-29, -22, 22), (-.7, -.7, -.3), (0, 0, 1), 14)
    poles(p, el=(36, 12, 60), er=(-38, 8, 54))
    limb(p, '.L', (17, 21, 34), (.6, .8, .3), (0, -.3, 1))
    limb(p, '.R', (-12, 25, 22), (-.4, .9, 0), (0, 0, -1))
    poles(p, kl=(30, 4, 6), kr=(-26, 0, 0))


def slammed(p):
    body(p, 100, -18, 0, (0, 2, 14), (-8, -6, -12), (-10, -6, -12), (-18, 0, -20), (0, 0, -26), (-22, -16, -10))
    p.turn('root', z=-225)
    hand(p, '.L', (31, -14, 8), (.9, -.3, .2), (0, 0, 1), 14)
    hand(p, '.R', (-25, -24, 6), (-.5, -.9, .1), (0, 0, 1), 14)
    poles(p, el=(34, 10, 40), er=(-40, 0, 40))
    limb(p, '.L', (14, 22, 28), (.3, .3, 1), (0, -1, .2))
    limb(p, '.R', (-11, 25, 19), (-.2, .7, .7), (0, -.7, .5))
    poles(p, kl=(24, 30, 0), kr=(-18, 28, -10))


def bounce(p):
    body(p, 92, 44, 0, (0, 4, 17), (8, 0, -10), (8, 0, -12), (0, 0, -16), (-4, 0, -14), (-14, -10, -8))
    p.turn('root', z=-240)
    hand(p, '.L', (24, -30, 13), (.5, -.9, .2), (0, 0, 1), 18)
    hand(p, '.R', (-30, -8, 12), (-.9, .2, .1), (0, 0, 1), 18)
    poles(p, el=(40, -4, 44), er=(-36, -8, 46))
    limb(p, '.L', (-6, 26, 20), (-.4, .8, .4), (-.6, -.6, .4))
    limb(p, '.R', (-14, 27, 12), (-.4, .9, .1), (-1, .1, .3))
    poles(p, kl=(-30, 4, 10), kr=(-40, 6, 26))


def heap(p):
    body(p, 88, 90, 0, (0, 4, 11), (14, 0, -10), (14, 0, -10), (16, 0, 0), (20, 0, 0), (10, 8, 8))
    p.turn('root', z=-250)
    hand(p, '.L', (17, -34, 6), (.3, -1, -.1), (0, 0, 1), 18)
    hand(p, '.R', (-26, 2, 8), (-.8, .6, -.2), (0, 0, 1), 18)
    poles(p, el=(40, -10, 40), er=(-30, -10, 50))
    limb(p, '.L', (-22, 8, 6), (-.8, .5, -.1), (-1, -.4, .2))
    limb(p, '.R', (-4, 31, 6), (-.5, .9, 0), (-1, .1, .3))
    poles(p, kl=(-40, -20, 12), kr=(-44, 0, 20))


def framed(fn, shift=(0, 0), grow=None):
    def pose(p):
        fn(p)
        root = p.arm.pose.bones['root']
        root.location = p.arm.data.bones['root'].matrix_local.to_3x3().inverted() @ V(*shift, 0)
        p.key(root)
        if not grow: return
        name, size = grow
        bone = p.arm.pose.bones[name]
        normal = PAW if name.startswith('hand') else 1
        for frame, scale in ((1, normal), (p.f, size), (p.f + 1, normal)):
            bone.scale = (scale,) * 3
            bone.keyframe_insert('scale', frame=frame)
        bone.scale = (normal,) * 3
    return pose


def unarmed(fn):
    def pose(p):
        fn(p)
        fist(p, '.L', (13, -20.5, 50), (-.25, -.9, .5), .45)
        fist(p, '.R', (-14, -16, 46), (.4, -.8, .4), .55)
        poles(p, el=(32, 6, 14), er=(-32, 10, 16))
    return pose


STRIKES = [
    jab_coil, framed(jab_hit, grow=('hand.L', 1.6)),
    cross_coil, framed(cross_hit, grow=('hand.R', 1.75)), framed(cross_through, grow=('hand.R', 1.45)),
    spin_load, spin_chamber, framed(kick_open, (0, -3), ('foot.L', 1.15)), framed(kick_hit, (0, -5.5), ('foot.L', 1.35)), framed(kick_through, (0, -3), ('foot.L', 1.2)), rear_up,
]
REACTIONS = [
    snapped, rattled, whipped, reeling, framed(folded, (10, 0)),
    framed(launched, (-2, -8)), framed(corkscrew, (0, -6)), framed(slammed, (-2, -4)), framed(bounce, (-3, -3)), framed(heap, (-3, -2)),
]
GUARD = [unarmed(fn) for fn in LIVING]
