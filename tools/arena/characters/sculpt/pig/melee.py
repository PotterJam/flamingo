from rig import V, curl, ears, foot
from moves import LIVING, body, hand, limb, poles


def core(p, lean=14, yaw=0, at=(0, 0, 0), roll=0, spin=0, neck=0, nod=0, tilt=0, look=0, ear=(0, 0, 0), wag=(0, 0)):
    p.turn('root', z=spin)
    p.turn('pelvis', x=lean * .35, y=roll * .5, z=yaw * .45, move=at)
    p.turn('spine', x=lean * .35, y=roll * .3, z=yaw * .3)
    p.turn('chest', x=lean * .3, y=roll * .2, z=yaw * .25)
    p.turn('neck', x=-lean * .5 - 8 + neck, y=-roll * .4, z=-yaw * .5 + look * .5)
    p.turn('head', x=-lean * .5 - 5 + nod, y=-roll * .3 + tilt, z=-yaw * .5 + look * .5)
    trail(p, ear, wag)


def trail(p, ear, wag=(0, 0), left=(0, 0, 0), right=(0, 0, 0)):
    ears(p, *ear, left, right)
    p.turn('tuft', x=-ear[1] * .5)
    p.turn('tail1', x=wag[0], z=wag[1])
    p.turn('tail2', x=wag[0], z=wag[1])


def fist(p, s, at, along, grip=1):
    side = 1 if s == '.L' else -1
    p.place('hand_ik' + s, at, along, (.35 * side, 0, 1))
    curl(p, s, 74 * grip + 4, 88 * grip + 4, -26 * grip)


def legs(p, l, r, kl=(11, -30, 18), kr=(-14, -26, 16)):
    foot(p, '.L', *l)
    foot(p, '.R', *r)
    poles(p, kl=kl, kr=kr)


def jab_coil(p):
    core(p, 10, 10, (0, 4, -6), nod=8, ear=(-6, -14, 8), wag=(0, 16))
    fist(p, '.L', (12, -10, 53), (-.1, -1, .2))
    fist(p, '.R', (-9, -15, 53), (.3, -.8, .5))
    poles(p, el=(34, 12, 34), er=(-34, 4, 28))
    legs(p, (8, -9, 1.5, -10, 12), (9, 10, 0, 10, 40))


def jab_hit(p):
    core(p, 26, -56, (1, -7, -6.5), nod=2, ear=(4, 30, -6), wag=(-10, -24))
    fist(p, '.L', (3, -39, 57), (-.05, -1, 0))
    fist(p, '.R', (-10, -14, 53), (.4, -.7, .6))
    poles(p, el=(22, -14, 30), er=(-36, 8, 30))
    legs(p, (8, -17, 0, 0, 8), (9, 9, 0, 32, 34), kl=(10, -40, 18))


def cross_coil(p):
    core(p, 18, -46, (2, -3, -8), nod=6, ear=(-10, -8, 10), wag=(4, 20))
    fist(p, '.L', (10, -25, 54), (-.3, -.8, .5))
    fist(p, '.R', (-18, 2, 51), (.1, -1, .1))
    poles(p, el=(30, -8, 30), er=(-28, 26, 38))
    legs(p, (8, -15, 0, 0, 10), (9, 9, 0, 12, 46), kl=(10, -38, 18))


def cross_hit(p):
    core(p, 32, 62, (-1, -9, -8), nod=0, ear=(6, 38, -8), wag=(-12, 28))
    fist(p, '.R', (-1, -40.5, 57), (.05, -1, 0))
    fist(p, '.L', (14, -11, 55), (-.5, -.5, .7))
    poles(p, er=(-22, -16, 30), el=(36, 8, 34))
    legs(p, (9, -19, 0, 0, 16), (6, 6, 1, 46, -6), kl=(14, -40, 18), kr=(-4, -28, 12))


def cross_through(p):
    core(p, 36, 86, (1, -11, -10), nod=4, look=10, ear=(-4, 10, 16), wag=(0, -26))
    fist(p, '.R', (10, -36, 49), (.7, -.7, -.2))
    fist(p, '.L', (17, 0, 49), (-.4, -.7, .5))
    poles(p, er=(-14, -32, 28), el=(36, 16, 34))
    legs(p, (9, -18, 0, 0, 38), (3, 1, 2, 42, -26), kl=(22, -36, 18), kr=(4, -28, 12))


def spin_load(p):
    core(p, 32, 32, (0, 0, -11), spin=130, look=30, ear=(-12, 10, 14), wag=(0, 30))
    fist(p, '.R', (7, -18, 45), (.8, -.5, .2))
    fist(p, '.L', (-4, -16, 51), (-.8, -.4, .3))
    poles(p, er=(-30, -12, 34), el=(30, -12, 36))
    legs(p, (8, -6, 1, 24, 4), (6, 2, 0, 8, 12))


def spin_chamber(p):
    core(p, 26, 24, (-2, 1, -5), roll=-18, spin=205, look=58, ear=(10, 26, 0), wag=(-8, 34))
    fist(p, '.R', (-16, -16, 47), (.5, -.8, .2))
    fist(p, '.L', (12, -16, 49), (-.7, -.6, .3))
    poles(p, er=(-36, 0, 34), el=(34, 0, 34))
    foot(p, '.R', 2, 1, 0, 16, 20)
    limb(p, '.L', (12, 2, 24), (.7, .1, -.5), (.5, .1, .8))
    poles(p, kr=(-10, -28, 16), kl=(28, -22, 36))


def kick_open(p):
    core(p, 12, 10, (2, 2, -1), roll=-40, spin=240, look=64, ear=(18, 24, -10), wag=(-6, 34))
    fist(p, '.R', (-24, -10, 42), (-.7, -.6, .1))
    fist(p, '.L', (12, -17, 48), (-.5, -.8, .1))
    poles(p, er=(-34, 20, 32), el=(36, -6, 32))
    foot(p, '.R', 1, 0, 0, 24, 40)
    limb(p, '.L', (25, 5, 37), (.8, -.4, .4), (-.3, .5, .8))
    poles(p, kr=(-16, -26, 16), kl=(26, -24, 56))


def kick_hit(p):
    core(p, 4, -8, (8, 1, 0), roll=-52, spin=270, look=68, ear=(24, 18, -14), wag=(0, 30))
    fist(p, '.R', (-25, 5, 42), (-1, .2, .1))
    fist(p, '.L', (6, -18, 46), (-.6, -.8, .1))
    poles(p, er=(-30, 24, 28), el=(34, -12, 32))
    foot(p, '.R', 1, 0, 0, 30, 70)
    limb(p, '.L', (31, 0, 41), (.5, -.75, .4), (-.7, .1, .7))
    poles(p, kr=(-24, -20, 16), kl=(28, -28, 52))


def kick_through(p):
    core(p, 14, -10, (3, 0, -2), roll=-34, spin=325, look=40, ear=(10, 30, 4), wag=(-6, -20))
    fist(p, '.R', (-25, -2, 44), (-.9, -.2, .3))
    fist(p, '.L', (19, -14, 49), (.5, -.8, .3))
    poles(p, er=(-32, 24, 30), el=(36, 6, 32))
    foot(p, '.R', 1, 0, 0, 18, 50)
    limb(p, '.L', (25, -7, 27), (.6, -.7, .2), (-.2, .2, .9))
    poles(p, kr=(-20, -24, 16), kl=(28, -30, 42))


def planted(p):
    core(p, 14, 0, (0, 1, -5), spin=360, nod=6, ear=(-14, -18, 14), wag=(8, 0))
    fist(p, '.L', (22, -13, 50), (-.35, -.9, .3))
    fist(p, '.R', (-22, -13, 50), (.35, -.9, .3))
    poles(p, el=(38, 12, 36), er=(-38, 12, 36))
    foot(p, '.R', 9, 5, 0, 0, 24)
    limb(p, '.L', (9, -15, 15), (.15, -1, .15), (0, .15, 1))
    poles(p, kr=(-16, -26, 16), kl=(14, -34, 36))


def snapped(p):
    core(p, -26, 18, (0, 7, -3), roll=-8, neck=-20, nod=-30, tilt=-14, look=-20, ear=(30, -44, -20), wag=(10, 14))
    fist(p, '.L', (22, -11, 46), (.5, -.8, .3), .2)
    fist(p, '.R', (-20, -9, 41), (-.5, -.8, .2), .2)
    poles(p, el=(34, 8, 30), er=(-34, 8, 28))
    legs(p, (8, -3, 1, -18, 14), (9, 13, 0, 8, 38))


def rattled(p):
    core(p, 20, 8, (0, 5, -6), roll=-8, neck=10, nod=16, tilt=-14, look=-10, ear=(-16, 26, 18), wag=(-8, -14))
    fist(p, '.L', (12, -19, 49), (-.4, -.7, .5), .4)
    fist(p, '.R', (-15, -16, 43), (.1, -.9, .2), .4)
    poles(p, el=(32, 0, 28), er=(-34, 4, 26))
    legs(p, (8, -5, 0, 0, 16), (10, 12, 0, 20, 38))


def whipped(p):
    core(p, -4, -62, (-3, 5, -4), roll=-30, neck=-4, nod=-4, tilt=-24, look=-88, ear=(22, -26, -16), wag=(6, 30))
    fist(p, '.L', (27, -12, 50), (.8, -.6, .3), .1)
    fist(p, '.R', (-26, 14, 46), (-.7, .6, .3), .1)
    poles(p, el=(34, -6, 28), er=(-26, 30, 26))
    legs(p, (6, -7, 2, 30, -26), (12, 9, 0, 0, 48), kl=(0, -30, 18), kr=(-24, -18, 16))


def reeling(p):
    core(p, 36, -32, (-4, 4, -9), roll=-22, neck=14, nod=20, tilt=-18, look=-34, ear=(-20, 22, 22), wag=(-10, -24))
    fist(p, '.L', (12, -23, 34), (-.1, -.7, -.6), .1)
    fist(p, '.R', (-25, -8, 34), (-.5, -.5, -.6), .1)
    poles(p, el=(32, 2, 40), er=(-32, 20, 40))
    legs(p, (6, -8, 0, 0, -14), (14, 9, 0, 0, 48), kl=(4, -32, 18), kr=(-28, -18, 16))


def folded(p):
    core(p, 18, -30, (-8, 5, 2), roll=-54, neck=0, nod=-4, tilt=-26, look=-64, ear=(26, -20, -18), wag=(6, 30))
    fist(p, '.L', (22, -21, 48), (.7, -.7, .4), .1)
    fist(p, '.R', (-12, -27, 44), (.1, -1, .2), .1)
    poles(p, el=(36, 6, 40), er=(-34, -4, 40))
    limb(p, '.L', (13, -8, 12), (.7, -.5, -.4), (.2, -.2, .9))
    limb(p, '.R', (1, 1, 8), (.4, -.8, -.4), (.2, -.2, .9))
    poles(p, kl=(16, -36, 22), kr=(-2, -34, 18))


def launched(p):
    body(p, -34, -70, 0, (-2, 2, 32), (-6, -8, -12), (-6, -8, -14), (-10, -10, -20), (-14, -8, -20))
    trail(p, (24, -20, -16), (8, 24))
    p.turn('root', z=-70)
    hand(p, '.L', (4, -24, 50), (.4, -1, .3), (0, 0, 1), 14)
    hand(p, '.R', (-32, 14, 32), (-.7, .7, .1), (0, 0, 1), 14)
    poles(p, el=(6, -12, 90), er=(-30, 40, 30))
    limb(p, '.L', (24, -10, 41), (.7, -.7, .2), (0, 0, 1))
    limb(p, '.R', (19, 11, 26), (.9, .2, -.3), (0, 0, 1))
    poles(p, kl=(12, -40, 60), kr=(18, -30, 10))


def corkscrew(p):
    body(p, 72, -20, 0, (0, 0, 28), (6, -8, -16), (4, -8, -16), (-18, 0, -18), (-14, 0, -24))
    trail(p, (18, 30, -10), (-10, -20))
    p.turn('root', z=-165)
    hand(p, '.L', (25, -20, 34), (.8, -.6, .2), (0, 0, 1), 14)
    hand(p, '.R', (-29, -14, 20), (-.8, -.5, -.3), (0, 0, 1), 14)
    poles(p, el=(32, 10, 60), er=(-32, 10, 60))
    limb(p, '.L', (15, 19, 36), (.6, .8, .3), (0, -.3, 1))
    limb(p, '.R', (-11, 22, 26), (-.4, .9, 0), (0, 0, -1))
    poles(p, kl=(26, 8, 4), kr=(-22, 2, 0))


def slammed(p):
    body(p, 104, -14, 0, (0, 2, 15), (-10, -6, -16), (-10, -6, -14), (-16, 0, -24), (-6, 0, -26))
    trail(p, (26, -16, -18), (14, 14))
    p.turn('root', z=-225)
    hand(p, '.L', (27, -16, 7), (.9, -.3, .2), (0, 0, 1), 14)
    hand(p, '.R', (-21, -25, 5), (-.5, -.9, .1), (0, 0, 1), 14)
    poles(p, el=(30, 10, 40), er=(-36, 0, 40))
    limb(p, '.L', (13, 17, 29), (.3, .3, 1), (0, -1, .2))
    limb(p, '.R', (-10, 21, 21), (-.2, .7, .7), (0, -.7, .5))
    poles(p, kl=(20, 30, 0), kr=(-16, 28, -10))


def heap(p, up=0):
    body(p, 88, 62, 0, (2, 5, 11 + up), (12, 0, 28), (10, 0, 30), (-6, 4, -34), (-10, -2, -76))
    trail(p, (-10 + up * 5, 14 - up * 3, 12 - up * 4), (0, -16), (0, 0, 0), (-14, 10, 8))
    p.turn('root', z=-262 + up * 2)
    hand(p, '.L', (25, -28, 3.4 + up), (.9, -.4, 0), (0, 0, 1), 18)
    hand(p, '.R', (-22, -5, 3.4 + up), (-.3, 1, 0), (0, 0, 1), 18)
    poles(p, el=(36, -4, 26), er=(-36, -24, 20))
    limb(p, '.L', (-14, 14, 5 + up * 1.4), (-.7, .7, -.1), (-1, -.4, .2))
    limb(p, '.R', (-6, 23, 8 + up * 2.4), (-.1, 1, .1), (-1, .1, .3))
    poles(p, kl=(-40, -4, 8), kr=(-36, 4, 26))


def framed(fn, shift=(0, 0), grow=None):
    def pose(p):
        fn(p)
        root = p.arm.pose.bones['root']
        root.location = p.arm.data.bones['root'].matrix_local.to_3x3().inverted() @ V(*shift, 0)
        p.key(root)
        if not grow: return
        name, size = grow
        bone = p.arm.pose.bones[name]
        normal = 1.12 if name.startswith('hand') else 1
        for frame, scale in ((1, normal), (p.f, size), (p.f + 1, normal)):
            bone.scale = (scale,) * 3
            bone.keyframe_insert('scale', frame=frame)
        bone.scale = (normal,) * 3
    return pose


def unarmed(fn):
    def pose(p):
        fn(p)
        fist(p, '.L', (10, -24, 54), (-.1, -.9, .4), .25)
        fist(p, '.R', (-12, -17.5, 50), (.35, -.8, .4))
        poles(p, el=(28, -4, 26), er=(-32, 6, 28))
    return pose


STRIKES = [
    jab_coil, framed(jab_hit, grow=('hand.L', 1.75)),
    cross_coil, framed(cross_hit, grow=('hand.R', 1.9)), framed(cross_through, grow=('hand.R', 1.5)),
    spin_load, spin_chamber, framed(kick_open, (0, -3), ('foot.L', 1.2)), framed(kick_hit, (0, -5.5), ('foot.L', 1.45)), framed(kick_through, (0, -3), ('foot.L', 1.25)), planted,
]
REACTIONS = [
    framed(snapped, (0, 6)), framed(rattled, (0, 4)), framed(whipped, (0, 7)), framed(reeling, (0, 4)), framed(folded, (15, 0)),
    framed(launched, (-4, -10)), framed(corkscrew, (0, -11)), framed(slammed, (-2, -4)), framed(lambda p: heap(p, 6), (-7, -3)), framed(heap, (-8, -2)),
]
GUARD = [unarmed(fn) for fn in LIVING]
