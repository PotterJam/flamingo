from rig import V, curl, ears, foot
from moves import LIVING, body, hand, limb, poles


def core(p, lean=14, yaw=0, at=(0, 0, 0), roll=0, spin=0, neck=0, nod=0, tilt=0, look=0):
    p.turn('root', z=spin)
    p.turn('pelvis', x=lean * .4, y=roll * .5, z=yaw * .45, move=at)
    p.turn('spine', x=lean * .4, y=roll * .3, z=yaw * .3)
    p.turn('chest', x=lean * .3, y=roll * .2, z=yaw * .25)
    p.turn('neck1', x=-10 + neck, y=-roll * .3, z=-yaw * .35 + look * .3)
    p.turn('neck2', x=-6 + neck * .6, y=-roll * .2, z=-yaw * .3 + look * .3)
    p.turn('neck3', x=2, z=-yaw * .2 + look * .2)
    p.turn('head', x=-lean * .45 - 14 + nod, y=tilt, z=-yaw * .15 + look * .2)


def fist(p, s, at, along, grip=1):
    side = 1 if s == '.L' else -1
    p.place('hand_ik' + s, at, along, (.35 * side, 0, 1))
    curl(p, s, 74 * grip + 8, 84 * grip + 8, -24 * grip)


def legs(p, l, r, kl=(9, -30, 20), kr=(-12, -26, 18)):
    foot(p, '.L', *l)
    foot(p, '.R', *r)
    poles(p, kl=kl, kr=kr)


def jab_coil(p):
    core(p, 12, -4, (0, 5, -9), nod=8)
    ears(p, 40, 4, -12)
    fist(p, '.L', (9, -13, 55), (-.1, -1, .2))
    fist(p, '.R', (-8, -15, 55), (.3, -.8, .5))
    poles(p, el=(30, 12, 34), er=(-30, 4, 28))
    legs(p, (6, -9, 1.5, 16, 8), (8, 9, 0, 28, 30))


def jab_hit(p):
    core(p, 26, -60, (1, -6, -5), nod=0)
    ears(p, -14, -6, 6, right=(4, 8, 6))
    fist(p, '.L', (2, -37.5, 58), (-.05, -1, 0))
    fist(p, '.R', (-9, -13, 54), (.4, -.7, .6))
    poles(p, el=(20, -14, 30), er=(-34, 8, 30))
    legs(p, (6, -19, 0, 0, 4), (7, 14, 1, 48, 20), kl=(8, -40, 20))


def cross_coil(p):
    core(p, 18, -48, (2, -1, -10), nod=6)
    ears(p, 34, 8, 4, left=(0, -14, 6), right=(0, 14, 6))
    fist(p, '.L', (9, -24, 55), (-.3, -.8, .5))
    fist(p, '.R', (-18, 3, 53), (.1, -1, .1))
    poles(p, el=(28, -8, 30), er=(-26, 26, 38))
    legs(p, (6, -17, 0, 0, 6), (8, 10, 0, 22, 40), kl=(8, -38, 20))


def cross_hit(p):
    core(p, 32, 66, (-1, -9, -6), nod=0)
    ears(p, -18, -8, 8, left=(6, 14, 4))
    fist(p, '.R', (-1, -42, 58), (.05, -1, 0))
    fist(p, '.L', (12, -10, 56), (-.5, -.5, .7))
    poles(p, er=(-20, -16, 30), el=(34, 8, 34))
    legs(p, (8, -20, 0, 0, 14), (4, 11, 2, 60, -10), kl=(12, -40, 20), kr=(-2, -26, 14))


def cross_through(p):
    core(p, 34, 90, (1, -9, -9), nod=4, look=10)
    ears(p, 10, 6, 14, left=(0, 34, 10), right=(0, -34, 10))
    fist(p, '.R', (9, -34, 50), (.7, -.7, -.2))
    fist(p, '.L', (15, -1, 50), (-.4, -.7, .5))
    poles(p, er=(-14, -30, 28), el=(34, 16, 34))
    legs(p, (8, -18, 0, 0, 36), (0, 4, 2, 50, -26), kl=(20, -36, 20), kr=(8, -26, 14))


def spin_load(p):
    core(p, 38, 34, (0, 1, -14), spin=130, look=30)
    ears(p, -12, 4, 10, left=(0, 26, 6), right=(0, -26, 6))
    fist(p, '.R', (6, -16, 44), (.8, -.5, .2))
    fist(p, '.L', (-3, -14, 50), (-.8, -.4, .3))
    poles(p, er=(-28, -10, 34), el=(28, -10, 36))
    legs(p, (6, -7, 1, 24, 10), (6, 0, 0, 16, 16), kl=(14, -32, 18), kr=(-14, -30, 18))


def spin_chamber(p):
    core(p, 28, 24, (-3, 1, 1), roll=-22, spin=205, look=60)
    ears(p, 6, 8, 12, left=(0, 36, 8), right=(0, -36, 8))
    fist(p, '.R', (-14, -14, 52), (.5, -.8, .2))
    fist(p, '.L', (10, -14, 54), (-.7, -.6, .3))
    poles(p, er=(-34, 0, 34), el=(32, 0, 34))
    limb(p, '.R', (-4, -8, 16), (-.1, -.9, -.5), (0, -.4, .9))
    limb(p, '.L', (9, -4, 36), (.7, -.5, .4), (-.3, .2, .9))
    poles(p, kr=(-10, -34, 34), kl=(26, -26, 50))


def kick_open(p):
    core(p, 12, 10, (-4, 2, 6), roll=-50, spin=240, look=68)
    ears(p, 14, 10, 10, left=(0, 46, 0), right=(0, -46, 0))
    fist(p, '.R', (-25, -8, 46), (-.7, -.6, .1))
    fist(p, '.L', (8, -14, 54), (-.5, -.8, .1))
    poles(p, er=(-30, 20, 36), el=(34, -6, 36))
    limb(p, '.R', (-1, -6, 26), (.5, -.8, -.2), (-.3, 0, .9))
    limb(p, '.L', (23, 7, 50), (.8, -.2, .6), (-.5, .4, .7))
    poles(p, kr=(-10, -34, 40), kl=(24, -22, 74))


def kick_hit(p):
    core(p, 2, -8, (-3, 1, 7), roll=-68, spin=270, look=74)
    ears(p, 6, 12, -6, left=(0, 60, 0), right=(0, -66, 0))
    fist(p, '.R', (-33, 4, 42), (-1, .2, .1))
    fist(p, '.L', (1, -15, 50), (-.6, -.8, .1))
    poles(p, er=(-28, 24, 30), el=(32, -10, 36))
    limb(p, '.R', (-1, -7, 28), (.7, -.7, 0), (-.3, 0, .9))
    limb(p, '.L', (28, 0, 56), (.7, -.35, .6), (-.7, .1, .7))
    poles(p, kr=(-8, -36, 42), kl=(22, -26, 66))


def kick_through(p):
    core(p, 14, -10, (-2, 0, 1), roll=-42, spin=325, look=44)
    ears(p, 0, 8, 8, left=(0, 40, 6), right=(0, -40, 6))
    fist(p, '.R', (-28, 0, 46), (-.9, -.2, .3))
    fist(p, '.L', (17, -16, 52), (.5, -.8, .3))
    poles(p, er=(-28, 24, 30), el=(34, 6, 32))
    foot(p, '.R', 2, -2, 1, 26, 40)
    limb(p, '.L', (27, -6, 34), (.6, -.7, .1), (-.2, .2, .9))
    poles(p, kr=(-18, -26, 18), kl=(24, -30, 50))


def landing(p):
    core(p, 26, 0, (0, 9, -13), spin=360, nod=-2)
    ears(p, 14, 6, 0, left=(8, 0, -8))
    fist(p, '.L', (24, 18, 42), (.6, .7, -.4), .5)
    fist(p, '.R', (-26, 14, 46), (-.8, .5, -.2), .5)
    poles(p, el=(26, 24, 50), er=(-26, 26, 48))
    legs(p, (8, -17, 0, 0, 14), (9, -13, 0, 0, 24), kl=(18, -34, 26), kr=(-20, -32, 26))


def snapped(p):
    core(p, -20, 18, (0, 5, -4), roll=-6, neck=-14, nod=-14, tilt=-10, look=-14)
    ears(p, 104, 14, -30, left=(-14, 10, 10))
    fist(p, '.L', (17, -15, 46), (.4, -.8, .3), .3)
    fist(p, '.R', (-16, -13, 42), (-.4, -.8, .2), .4)
    poles(p, el=(32, 8, 30), er=(-32, 8, 28))
    legs(p, (6, -9, 1, -18, 10), (8, 12, 0, 12, 36))


def rattled(p):
    core(p, 24, 8, (0, 5, -8), roll=-8, neck=12, nod=16, tilt=-14, look=-10)
    ears(p, 58, 14, 24, left=(-22, 6, -10))
    fist(p, '.L', (9, -18, 50), (-.4, -.7, .5), .4)
    fist(p, '.R', (-13, -15, 44), (.1, -.9, .2), .4)
    poles(p, el=(30, 0, 28), er=(-32, 4, 26))
    legs(p, (6, -7, 0, 0, 16), (9, 12, 0, 24, 36))


def whipped(p):
    core(p, -4, -66, (-3, 5, -4), roll=-34, neck=-6, nod=-4, tilt=-24, look=-90)
    ears(p, 26, 6, -16, left=(0, 62, -6), right=(-30, 4, 10))
    fist(p, '.L', (12, -25, 50), (.3, -.9, .3), .1)
    fist(p, '.R', (-26, 14, 48), (-.7, .6, .3), .1)
    poles(p, el=(32, -6, 28), er=(-24, 30, 26))
    legs(p, (4, -9, 2, 30, -24), (12, 9, 0, 0, 46), kl=(-2, -30, 20), kr=(-24, -18, 18))


def reeling(p):
    core(p, 40, -34, (-4, 6, -11), roll=-24, neck=18, nod=16, tilt=-16, look=-34)
    ears(p, 50, 16, 30, left=(0, 12, 0), right=(-30, 10, 10))
    fist(p, '.L', (8, -21, 34), (-.1, -.7, -.6), .1)
    fist(p, '.R', (-25, -5, 34), (-.5, -.5, -.6), .1)
    poles(p, el=(30, 2, 40), er=(-30, 20, 40))
    legs(p, (4, -9, 0, 0, -14), (14, 10, 0, 0, 46), kl=(2, -32, 20), kr=(-28, -18, 18))


def folded(p):
    core(p, 16, -30, (-9, 6, -3), roll=-62, neck=-4, nod=-6, tilt=-28, look=-66)
    ears(p, -4, 14, 6, left=(0, 40, 0), right=(10, -20, 0))
    fist(p, '.L', (20, -19, 48), (.7, -.7, .4), .1)
    fist(p, '.R', (-16, -26, 42), (.1, -1, .2), .1)
    poles(p, el=(34, 6, 40), er=(-34, -4, 40))
    limb(p, '.L', (14, -6, 10), (.7, -.5, -.4), (.2, -.2, .9))
    limb(p, '.R', (4, 4, 6), (.4, -.8, -.4), (.2, -.2, .9))
    poles(p, kl=(14, -36, 24), kr=(2, -34, 20))


def launched(p):
    body(p, -30, -78, 0, (-2, 2, 34), (-6, -10, -14), (-6, -10, -16), (-10, -20, -20), (-10, -14, -20))
    p.turn('root', z=-70)
    ears(p, 40, 6, -40, left=(10, 14, 0), right=(-10, 10, 0))
    hand(p, '.L', (4, -22, 52), (.4, -1, .3), (0, 0, 1), 14)
    hand(p, '.R', (-34, 14, 34), (-.7, .7, .1), (0, 0, 1), 14)
    poles(p, el=(6, -10, 90), er=(-30, 40, 30))
    limb(p, '.L', (31, -12, 44), (.9, -.4, .2), (0, 0, 1))
    limb(p, '.R', (24, 14, 28), (.9, .4, -.2), (0, 0, 1))
    poles(p, kl=(14, -40, 60), kr=(20, -30, 10))


def corkscrew(p):
    body(p, 70, -20, 0, (0, 0, 28), (6, -10, -20), (4, -8, -20), (-20, 0, -24), (-10, 0, -30))
    p.turn('root', z=-165)
    ears(p, -16, 14, 10, left=(0, 20, 0), right=(10, 0, 0))
    hand(p, '.L', (24, -18, 34), (.8, -.6, .2), (0, 0, 1), 14)
    hand(p, '.R', (-28, -14, 20), (-.8, -.5, -.3), (0, 0, 1), 14)
    poles(p, el=(30, 10, 60), er=(-30, 10, 60))
    limb(p, '.L', (15, 22, 42), (.5, .8, .4), (0, -.3, 1))
    limb(p, '.R', (-9, 28, 26), (-.4, .9, 0), (0, 0, -1))
    poles(p, kl=(26, 10, 4), kr=(-20, 4, 0))


def slammed(p):
    body(p, 104, -16, 0, (0, 2, 13), (-10, -6, -20), (-12, -6, -18), (-20, 0, -34), (0, 0, -30))
    p.turn('root', z=-225)
    ears(p, 50, 20, -30, right=(-20, 20, 10))
    hand(p, '.L', (27, -14, 7), (.9, -.3, .2), (0, 0, 1), 14)
    hand(p, '.R', (-20, -24, 5), (-.5, -.9, .1), (0, 0, 1), 14)
    poles(p, el=(28, 10, 40), er=(-34, 0, 40))
    limb(p, '.L', (13, 24, 30), (.3, .3, 1), (0, -1, .2))
    limb(p, '.R', (-8, 29, 20), (-.2, .7, .7), (0, -.7, .5))
    poles(p, kl=(20, 30, 0), kr=(-14, 30, -10))


def heap(p, up=0):
    body(p, 88, 50, 0, (2, 5, 8.5 + up), (6, 0, 16), (6, 0, 18), (-20, -20, -36), (-6, -10, -26))
    p.turn('root', z=-240 + up * 2)
    ears(p, 34 + up * 3, 18, -16, left=(0, 10, 10), right=(14, 30, 0))
    hand(p, '.L', (25, -27, 3.4 + up), (.9, -.4, 0), (0, 0, 1), 18)
    hand(p, '.R', (-21, -3, 3.4 + up), (-.3, 1, 0), (0, 0, 1), 18)
    poles(p, el=(34, -4, 26), er=(-34, -24, 20))
    limb(p, '.L', (-19, 24, 4 + up * 1.4), (-.6, .8, -.1), (-1, -.4, .2))
    limb(p, '.R', (7, 32, 5 + up * 2.4), (.3, 1, .1), (-1, .1, .3))
    poles(p, kl=(-40, 0, 6), kr=(-10, 10, 40))


def framed(fn, shift=(0, 0), grow=None):
    def pose(p):
        fn(p)
        root = p.arm.pose.bones['root']
        root.location = p.arm.data.bones['root'].matrix_local.to_3x3().inverted() @ V(*shift, 0)
        p.key(root)
        if not grow: return
        name, size = grow
        bone = p.arm.pose.bones[name]
        normal = 1.2 if name.startswith('hand') else 1
        for frame, scale in ((1, normal), (p.f, size), (p.f + 1, normal)):
            bone.scale = (scale,) * 3
            bone.keyframe_insert('scale', frame=frame)
        bone.scale = (normal,) * 3
    return pose


def unarmed(fn):
    def pose(p):
        fn(p)
        fist(p, '.L', (9, -24, 55), (-.1, -.9, .4), .6)
        fist(p, '.R', (-11, -18, 51), (.35, -.8, .4))
        poles(p, el=(28, -4, 26), er=(-30, 6, 28))
    return pose


STRIKES = [
    jab_coil, framed(jab_hit, grow=('hand.L', 1.75)),
    cross_coil, framed(cross_hit, grow=('hand.R', 1.9)), framed(cross_through, grow=('hand.R', 1.5)),
    spin_load, spin_chamber, framed(kick_open, (0, -3), ('foot.L', 1.1)), framed(kick_hit, (0, -5.5), ('foot.L', 1.3)), framed(kick_through, (0, -3), ('foot.L', 1.15)), landing,
]
REACTIONS = [
    snapped, rattled, whipped, reeling, framed(folded, (15, 0)),
    framed(launched, (-4, -10)), framed(corkscrew, (0, -8)), framed(slammed, (-2, -4)), framed(lambda p: heap(p, 6), (-3, -6)), framed(heap, (-4, -5)),
]
GUARD = [unarmed(fn) for fn in LIVING]
