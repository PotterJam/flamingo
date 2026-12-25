from rig import V, TAILS, curl, foot
from moves import LIVING, body, hand, limb, poles


def core(p, lean=14, yaw=0, at=(0, 0, 0), roll=0, spin=0, neck=0, nod=0, tilt=0, look=0, crest=-14):
    p.turn('root', z=spin)
    p.turn('pelvis', x=lean * .35, y=roll * .5, z=yaw * .45, move=at)
    p.turn('spine', x=lean * .35, y=roll * .3, z=yaw * .3)
    p.turn('chest', x=lean * .3, y=roll * .2, z=yaw * .25)
    p.turn('neck1', x=-26 + neck, y=-roll * .3, z=-yaw * .35 + look * .3)
    p.turn('neck2', x=-14 + neck * .6, y=-roll * .2, z=-yaw * .3 + look * .3)
    p.turn('neck3', x=22, z=-yaw * .2 + look * .2)
    p.turn('head', x=-lean * .35 + nod, y=tilt, z=-yaw * .15 + look * .2)
    p.turn('crest', x=crest)


def fist(p, s, at, along, grip=1):
    side = 1 if s == '.L' else -1
    p.place('hand_ik' + s, at, along, (.35 * side, 0, 1))
    curl(p, s, 78 * grip + 8, 88 * grip + 8, -24 * grip)


def tail(p, a, b=None, c=None, d=None, face=(-.5, .2, 1)):
    p.stream(TAILS, [a, b or a, c or b or a, d or c or b or a], face)


def legs(p, l, r, kl=(9, -30, 20), kr=(-12, -26, 18)):
    foot(p, '.L', *l)
    foot(p, '.R', *r)
    poles(p, kl=kl, kr=kr)


def jab_coil(p):
    core(p, 6, -6, (0, 4, -6), nod=8, crest=-6)
    fist(p, '.L', (10, -9, 54), (-.1, -1, .2))
    fist(p, '.R', (-8, -13, 54), (.3, -.8, .5))
    poles(p, el=(30, 14, 34), er=(-30, 4, 28))
    legs(p, (6, -11, 1.5, -10, 8), (8, 11, 0, 10, 42))
    tail(p, (-.3, .8, -.4), (-.5, .7, -.5), (-.4, .6, -.8))


def jab_hit(p):
    core(p, 24, -62, (1, -6, -6.5), nod=2, crest=-26)
    fist(p, '.L', (2, -37.5, 58), (-.05, -1, 0))
    fist(p, '.R', (-9, -12, 54), (.4, -.7, .6))
    poles(p, el=(20, -14, 30), er=(-34, 8, 30))
    legs(p, (6, -19, 0, 0, 4), (7, 12, 0, 34, 34), kl=(8, -40, 20))
    tail(p, (.1, 1, .2), (-.1, 1, .25), (.1, 1, .1), (.3, 1, 0))


def cross_coil(p):
    core(p, 16, -48, (2, -2, -8), nod=6, crest=-4)
    fist(p, '.L', (9, -24, 55), (-.3, -.8, .5))
    fist(p, '.R', (-17, 3, 52), (.1, -1, .1))
    poles(p, el=(28, -8, 30), er=(-26, 26, 38))
    legs(p, (6, -17, 0, 0, 6), (8, 10, 0, 12, 48), kl=(8, -38, 20))
    tail(p, (.4, 1, 0), (.6, .8, -.1), (.5, .7, -.3))


def cross_hit(p):
    core(p, 30, 66, (-1, -9, -8), nod=2, crest=-30)
    fist(p, '.R', (-1, -42, 58), (.05, -1, 0))
    fist(p, '.L', (12, -9, 56), (-.5, -.5, .7))
    poles(p, er=(-20, -16, 30), el=(34, 8, 34))
    legs(p, (8, -20, 0, 0, 14), (4, 9, 1, 48, -10), kl=(12, -40, 20), kr=(-2, -26, 14))
    tail(p, (-.6, 1, .3), (-.8, .8, .3), (-.6, .8, .1), (-.2, 1, 0))


def cross_through(p):
    core(p, 34, 92, (1, -9, -10), nod=6, look=10, crest=-10)
    fist(p, '.R', (9, -34, 50), (.7, -.7, -.2))
    fist(p, '.L', (15, 0, 50), (-.4, -.7, .5))
    poles(p, er=(-14, -30, 28), el=(34, 16, 34))
    legs(p, (8, -18, 0, 0, 40), (0, 2, 2, 44, -30), kl=(20, -36, 20), kr=(8, -26, 14))
    tail(p, (-1, .6, .3), (-1, .2, .3), (-1, 0, .1))


def spin_load(p):
    core(p, 30, 34, (0, 0, -11), spin=130, look=30, crest=10)
    fist(p, '.R', (6, -15, 46), (.8, -.5, .2))
    fist(p, '.L', (-3, -13, 52), (-.8, -.4, .3))
    poles(p, er=(-28, -10, 34), el=(28, -10, 36))
    legs(p, (6, -7, 1, 24, 0), (4, 1, 0, 8, 10))
    tail(p, (-.8, -.7, .3), (-.3, -1, .3), (.3, -1, .1), (.7, -.7, 0))


def spin_chamber(p):
    core(p, 26, 24, (-3, 1, -5), roll=-20, spin=205, look=62, crest=14)
    fist(p, '.R', (-14, -14, 48), (.5, -.8, .2))
    fist(p, '.L', (10, -14, 50), (-.7, -.6, .3))
    poles(p, er=(-34, 0, 34), el=(32, 0, 34))
    foot(p, '.R', 1, 1, 0, 16, 20)
    limb(p, '.L', (9, 5, 32), (.7, .3, -.5), (.5, .2, .8))
    poles(p, kr=(-8, -28, 18), kl=(26, -22, 44))
    tail(p, (-.5, 1, .3), (-1, .5, .3), (-1, -.2, .2), (-.6, -.8, 0))


def kick_open(p):
    core(p, 12, 10, (-4, 2, 0), roll=-48, spin=240, look=70, crest=20)
    fist(p, '.R', (-26, -8, 40), (-.7, -.6, .1))
    fist(p, '.L', (8, -14, 48), (-.5, -.8, .1))
    poles(p, er=(-30, 20, 30), el=(34, -6, 30))
    foot(p, '.R', 0, 0, 0, 24, 40)
    limb(p, '.L', (24, 9, 47), (.7, -.4, .6), (-.4, .6, .7))
    poles(p, kr=(-14, -26, 18), kl=(24, -22, 70))
    tail(p, (.4, 1, .3), (1, .5, .3), (1, -.2, .2), (.7, -.7, 0))


def kick_hit(p):
    core(p, 4, -8, (-3, 1, 1.4), roll=-66, spin=270, look=74, crest=26)
    fist(p, '.R', (-34, 4, 36), (-1, .2, .1))
    fist(p, '.L', (2, -15, 44), (-.6, -.8, .1))
    poles(p, er=(-28, 24, 24), el=(32, -10, 30))
    foot(p, '.R', 0, 0, 0, 26, 70)
    limb(p, '.L', (31.5, 0, 52), (.35, -.75, .5), (-.8, .1, .5))
    poles(p, kr=(-22, -20, 18), kl=(22, -26, 60))
    tail(p, (.7, .9, .3), (1, .3, .3), (.9, -.5, .2), (.4, -1, 0))


def kick_through(p):
    core(p, 12, -10, (-2, 0, -1), roll=-44, spin=325, look=44, crest=10)
    fist(p, '.R', (-29, 0, 44), (-.9, -.2, .3))
    fist(p, '.L', (17, -16, 50), (.5, -.8, .3))
    poles(p, er=(-28, 24, 28), el=(34, 6, 30))
    foot(p, '.R', 0, 0, 0, 18, 50)
    limb(p, '.L', (29, -5, 36), (.5, -.7, .3), (-.3, .2, .9))
    poles(p, kr=(-18, -24, 18), kl=(24, -28, 50))
    tail(p, (.8, .6, .2), (1, -.1, .2), (.7, -.8, .1), (0, -1, 0))


def crane(p):
    core(p, 8, 0, (-3, 1, -1), spin=360, nod=6, crest=-4)
    fist(p, '.L', (25, 12, 66), (.7, .1, -.7), .15)
    fist(p, '.R', (-27, 13, 66), (-.7, .1, -.7), .15)
    poles(p, el=(24, 18, 40), er=(-24, 18, 40))
    foot(p, '.R', 2, 1, 0, 0, 18)
    limb(p, '.L', (5, -20, 30), (.1, -.8, -.6), (0, -.6, .8))
    poles(p, kr=(-8, -28, 18), kl=(8, -44, 48))
    tail(p, (.5, .8, .1), (.7, .6, -.2), (.4, .7, -.5), (0, .8, -.6))


def snapped(p):
    core(p, -20, 18, (0, 5, -3), roll=-6, neck=-30, nod=-34, tilt=-10, look=-14, crest=34)
    fist(p, '.L', (17, -15, 46), (.4, -.8, .3), .3)
    fist(p, '.R', (-16, -13, 42), (-.4, -.8, .2), .4)
    poles(p, el=(32, 8, 30), er=(-32, 8, 28))
    legs(p, (6, -8, 1, -18, 10), (8, 12, 0, 8, 40))
    tail(p, (-.2, -.2, -.8), (-.3, -.7, -.5), (-.4, -.8, -.1), (-.2, -1, .2))


def rattled(p):
    core(p, 20, 8, (0, 5, -6), roll=-8, neck=16, nod=14, tilt=-14, look=-10, crest=-20)
    fist(p, '.L', (9, -17, 50), (-.4, -.7, .5), .4)
    fist(p, '.R', (-13, -14, 44), (.1, -.9, .2), .4)
    poles(p, el=(30, 0, 28), er=(-32, 4, 26))
    legs(p, (6, -6, 0, 0, 12), (9, 13, 0, 20, 40))
    tail(p, (-.2, 1, .1), (-.4, 1, .1), (-.2, 1, -.2), (.1, 1, -.4))


def whipped(p):
    core(p, -4, -66, (-3, 5, -4), roll=-34, neck=-6, nod=-6, tilt=-26, look=-96, crest=26)
    fist(p, '.L', (12, -25, 50), (.3, -.9, .3), .1)
    fist(p, '.R', (-26, 14, 48), (-.7, .6, .3), .1)
    poles(p, el=(32, -6, 28), er=(-24, 30, 26))
    legs(p, (4, -8, 2, 30, -30), (12, 9, 0, 0, 50), kl=(-2, -30, 20), kr=(-24, -18, 18))
    tail(p, (.5, -.5, .4), (.8, -.6, .3), (1, -.2, .2), (.8, .3, 0))


def reeling(p):
    core(p, 38, -34, (-4, 5, -9), roll=-24, neck=26, nod=18, tilt=-18, look=-34, crest=-26)
    fist(p, '.L', (8, -20, 34), (-.1, -.7, -.6), .1)
    fist(p, '.R', (-25, -5, 34), (-.5, -.5, -.6), .1)
    poles(p, el=(30, 2, 40), er=(-30, 20, 40))
    legs(p, (3, -9, 0, 0, -20), (14, 10, 0, 0, 50), kl=(2, -32, 20), kr=(-28, -18, 18))
    tail(p, (.1, 1, .2), (0, 1, .1), (-.2, 1, -.3), (-.3, .8, -.6))


def folded(p):
    core(p, 14, -30, (-9, 6, -3), roll=-62, neck=-4, nod=-8, tilt=-30, look=-70, crest=34)
    fist(p, '.L', (20, -19, 48), (.7, -.7, .4), .1)
    fist(p, '.R', (-16, -26, 42), (.1, -1, .2), .1)
    poles(p, el=(34, 6, 40), er=(-34, -4, 40))
    limb(p, '.L', (14, -6, 10), (.7, -.5, -.4), (.2, -.2, .9))
    limb(p, '.R', (4, 4, 6), (.4, -.8, -.4), (.2, -.2, .9))
    poles(p, kl=(14, -36, 24), kr=(2, -34, 20))
    tail(p, (.8, -.3, .5), (1, -.1, .3), (1, .3, .1), (.8, .6, 0))


def launched(p):
    body(p, -30, -78, 0, (-2, 2, 34), (-6, -10, -14), (-6, -10, -16), (-10, -20, -20), (-10, -14, -20), 30)
    p.turn('root', z=-70)
    hand(p, '.L', (4, -22, 52), (.4, -1, .3), (0, 0, 1), 14)
    hand(p, '.R', (-34, 14, 34), (-.7, .7, .1), (0, 0, 1), 14)
    poles(p, el=(6, -10, 90), er=(-30, 40, 30))
    limb(p, '.L', (31, -12, 44), (.7, -.7, .2), (0, 0, 1))
    limb(p, '.R', (24, 14, 28), (.9, .2, -.3), (0, 0, 1))
    poles(p, kl=(14, -40, 60), kr=(20, -30, 10))
    tail(p, (.7, .7, .3), (1, .4, .2), (1, -.1, .1), (.8, -.5, 0))


def corkscrew(p):
    body(p, 70, -20, 0, (0, 0, 28), (6, -10, -20), (4, -8, -20), (-30, 0, -24), (-10, 0, -30), 20)
    p.turn('root', z=-165)
    hand(p, '.L', (24, -18, 34), (.8, -.6, .2), (0, 0, 1), 14)
    hand(p, '.R', (-28, -14, 20), (-.8, -.5, -.3), (0, 0, 1), 14)
    poles(p, el=(30, 10, 60), er=(-30, 10, 60))
    limb(p, '.L', (16, 25, 40), (.6, .8, .3), (0, -.3, 1))
    limb(p, '.R', (-10, 30, 26), (-.4, .9, 0), (0, 0, -1))
    poles(p, kl=(26, 10, 4), kr=(-20, 4, 0))
    tail(p, (-.4, .8, .5), (.3, 1, .3), (.9, .5, .2), (1, -.1, 0))


def slammed(p):
    body(p, 104, -16, 0, (0, 2, 13), (-10, -6, -20), (-12, -6, -18), (-30, 0, -34), (0, 0, -30), 26)
    p.turn('root', z=-225)
    hand(p, '.L', (27, -14, 7), (.9, -.3, .2), (0, 0, 1), 14)
    hand(p, '.R', (-20, -24, 5), (-.5, -.9, .1), (0, 0, 1), 14)
    poles(p, el=(28, 10, 40), er=(-34, 0, 40))
    limb(p, '.L', (13, 24, 30), (.3, .3, 1), (0, -1, .2))
    limb(p, '.R', (-8, 29, 20), (-.2, .7, .7), (0, -.7, .5))
    poles(p, kl=(20, 30, 0), kr=(-14, 30, -10))
    tail(p, (-.6, .4, .6), (-.8, -.2, .5), (-.6, -.8, .2), (0, -1, 0))


def heap(p, up=0):
    body(p, 88, 74, 0, (2, 5, 8.5 + up), (12, 0, 34), (10, 0, 36), (-30, -26, -50), (-6, -10, -34), 10)
    p.turn('root', z=-262 + up * 2)
    hand(p, '.L', (25, -27, 3.4 + up), (.9, -.4, 0), (0, 0, 1), 18)
    hand(p, '.R', (-21, -3, 3.4 + up), (-.3, 1, 0), (0, 0, 1), 18)
    poles(p, el=(34, -4, 26), er=(-34, -24, 20))
    limb(p, '.L', (-21, 13, 4 + up * 1.4), (-.7, .7, -.1), (-1, -.4, .2))
    limb(p, '.R', (-9, 25, 6 + up * 2.4), (-.1, 1, .1), (-1, .1, .3))
    poles(p, kl=(-44, -6, 6), kr=(-40, 4, 26))
    tail(p, (.9, .5, .1), (1, .1, 0), (.8, .7, 0), (.2, 1, 0), face=(0, 0, 1))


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
        fist(p, '.L', (9, -24, 55), (-.1, -.9, .4), .25)
        fist(p, '.R', (-11, -16.5, 50), (.35, -.8, .4))
        poles(p, el=(26, -4, 26), er=(-30, 6, 28))
    return pose


STRIKES = [
    jab_coil, framed(jab_hit, grow=('hand.L', 1.75)),
    cross_coil, framed(cross_hit, grow=('hand.R', 1.9)), framed(cross_through, grow=('hand.R', 1.5)),
    spin_load, spin_chamber, framed(kick_open, (0, -3), ('foot.L', 1.2)), framed(kick_hit, (0, -5.5), ('foot.L', 1.45)), framed(kick_through, (0, -3), ('foot.L', 1.25)), crane,
]
REACTIONS = [
    snapped, rattled, whipped, reeling, framed(folded, (15, 0)),
    framed(launched, (-4, -10)), framed(corkscrew, (0, -8)), framed(slammed, (-2, -4)), framed(lambda p: heap(p, 6), (-7, -3)), framed(heap, (-8, -2)),
]
GUARD = [unarmed(fn) for fn in LIVING]
