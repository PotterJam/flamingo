from rig import V, TAILS, curl, foot
from moves import LIVING, body, hand, limb, poles


def core(p, lean=14, yaw=0, at=(0, 0, 0), roll=0, spin=0, neck=0, nod=0, tilt=0, look=0, crest=-14):
    p.turn('root', z=spin)
    p.turn('pelvis', x=lean * .4, y=roll * .5, z=yaw * .45, move=at)
    p.turn('spine', x=lean * .35, y=roll * .3, z=yaw * .3)
    p.turn('chest', x=lean * .25, y=roll * .2, z=yaw * .25)
    p.turn('neck1', x=-26 + neck, y=-roll * .3, z=-yaw * .35 + look * .3)
    p.turn('neck2', x=-14 + neck * .6, y=-roll * .2, z=-yaw * .3 + look * .3)
    p.turn('neck3', x=20, z=-yaw * .2 + look * .2)
    p.turn('head', x=-lean * .4 - 12 + nod, y=tilt, z=-yaw * .15 + look * .2)
    p.turn('crest', x=crest)


def fist(p, s, at, along, grip=1):
    side = 1 if s == '.L' else -1
    p.place('hand_ik' + s, at, along, (.35 * side, 0, 1))
    curl(p, s, 78 * grip + 8, 88 * grip + 8, -24 * grip)


def ribbon(p, a, b=None, c=None, d=None, face=(-.5, .2, 1)):
    p.stream(TAILS, [a, b or a, c or b or a, d or c or b or a], face)


def legs(p, l, r, kl=(11, -30, 20), kr=(-14, -26, 18)):
    foot(p, '.L', *l)
    foot(p, '.R', *r)
    poles(p, kl=kl, kr=kr)


def jab_coil(p):
    core(p, 8, -8, (0, 4, -7), nod=8, crest=-6)
    fist(p, '.L', (12, -11, 53), (-.1, -1, .2))
    fist(p, '.R', (-9, -15, 52), (.3, -.8, .5))
    poles(p, el=(34, 12, 34), er=(-34, 4, 28))
    legs(p, (8, -10, 1.5, -10, 16), (9, 10, 0, 10, 44))
    ribbon(p, (-.5, .7, -.4), (-.7, .6, -.5), (-.4, .6, -.8))


def jab_hit(p):
    core(p, 18, -66, (0, -1, -7), nod=2, crest=-26)
    fist(p, '.L', (2, -36, 56), (-.05, -1, 0))
    fist(p, '.R', (-11, -14, 53), (.4, -.7, .6))
    poles(p, el=(22, -14, 30), er=(-36, 8, 30))
    legs(p, (7, -15, 0, 0, 10), (8, 14, 0, 30, 36), kl=(9, -38, 20))
    ribbon(p, (-.3, 1, .2), (-.5, 1, .25), (-.2, 1, .1), (.2, 1, 0))


def cross_coil(p):
    core(p, 16, -48, (2, -2, -9), nod=6, crest=-4)
    fist(p, '.L', (10, -23, 54), (-.3, -.8, .5))
    fist(p, '.R', (-20, 2, 51), (.1, -1, .1))
    poles(p, el=(32, -8, 30), er=(-30, 26, 38))
    legs(p, (7, -16, 0, 0, 12), (9, 10, 0, 12, 48), kl=(9, -38, 20))
    ribbon(p, (.3, 1, 0), (.6, .8, -.1), (.5, .7, -.3))


def cross_hit(p):
    core(p, 24, 74, (0, -4, -8), nod=2, crest=-30)
    fist(p, '.R', (-1, -39, 55), (.05, -1, 0))
    fist(p, '.L', (14, -10, 55), (-.5, -.5, .7))
    poles(p, er=(-22, -16, 30), el=(38, 8, 34))
    legs(p, (9, -17, 0, 0, 20), (5, 13, 1, 44, -6), kl=(13, -40, 20), kr=(-2, -26, 14))
    ribbon(p, (-.8, .9, .3), (-1, .7, .3), (-.8, .8, .1), (-.4, 1, 0))


def cross_through(p):
    core(p, 34, 90, (1, -9, -10), nod=6, look=10, crest=-10)
    fist(p, '.R', (9, -32, 49), (.7, -.7, -.2))
    fist(p, '.L', (17, 1, 49), (-.4, -.7, .5))
    poles(p, er=(-14, -30, 28), el=(38, 16, 34))
    legs(p, (9, -18, 0, 0, 44), (1, 2, 2, 44, -26), kl=(20, -36, 20), kr=(8, -26, 14))
    ribbon(p, (-1, .5, .3), (-1, .1, .3), (-1, -.1, .1))


def spin_load(p):
    core(p, 30, 34, (0, 0, -12), spin=130, look=30, crest=10)
    fist(p, '.R', (7, -18, 45), (.8, -.5, .2))
    fist(p, '.L', (-3, -17, 51), (-.8, -.4, .3))
    poles(p, er=(-32, -10, 34), el=(32, -10, 36))
    legs(p, (7, -7, 1, 24, 6), (5, 1, 0, 8, 14))
    ribbon(p, (-.8, -.5, .5), (-.3, -1, .4), (.3, -1, .1), (.7, -.7, 0))


def spin_chamber(p):
    core(p, 24, 24, (-3, 1, -5), roll=-20, spin=205, look=62, crest=14)
    fist(p, '.R', (-17, -16, 47), (.5, -.8, .2))
    fist(p, '.L', (12, -16, 49), (-.7, -.6, .3))
    poles(p, er=(-36, 0, 34), el=(36, 0, 34))
    foot(p, '.R', 1, 1, 0, 16, 20)
    limb(p, '.L', (13, 2, 30), (.7, .3, -.5), (.5, .2, .8))
    poles(p, kr=(-8, -28, 18), kl=(30, -22, 44))
    ribbon(p, (-.5, 1, .4), (-1, .5, .4), (-1, -.2, .2), (-.6, -.8, 0))


def kick_open(p):
    core(p, 12, 10, (-4, 2, 0), roll=-46, spin=240, look=70, crest=20)
    fist(p, '.R', (-29, -6, 40), (-.7, -.6, .1), .15)
    fist(p, '.L', (9, -17, 47), (-.5, -.8, .1), .5)
    poles(p, er=(-30, 20, 30), el=(36, -6, 30))
    foot(p, '.R', 0, 0, 0, 24, 40)
    limb(p, '.L', (24, 7, 45), (.7, -.4, .6), (-.4, .6, .7))
    poles(p, kr=(-14, -26, 18), kl=(24, -22, 70))
    ribbon(p, (.2, 1, .4), (1, .5, .4), (1, -.2, .2), (.7, -.7, 0))


def kick_hit(p):
    core(p, 4, -8, (-3, 1, 1.4), roll=-62, spin=270, look=74, crest=26)
    fist(p, '.R', (-35, 6, 37), (-1, .2, .1), .1)
    fist(p, '.L', (3, -18, 45), (-.6, -.8, .1), .3)
    poles(p, er=(-28, 24, 24), el=(34, -10, 30))
    foot(p, '.R', 0, 0, 0, 26, 70)
    limb(p, '.L', (29.5, 0, 50), (.35, -.75, .5), (-.8, .1, .5))
    poles(p, kr=(-22, -20, 18), kl=(22, -26, 60))
    ribbon(p, (.5, .9, .4), (1, .3, .4), (.9, -.5, .2), (.4, -1, 0))


def kick_through(p):
    core(p, 12, -10, (-2, 0, -1), roll=-42, spin=325, look=44, crest=10)
    fist(p, '.R', (-30, 1, 43), (-.9, -.2, .3), .1)
    fist(p, '.L', (20, -17, 49), (.5, -.8, .3), .3)
    poles(p, er=(-28, 24, 28), el=(36, 6, 30))
    foot(p, '.R', 0, 0, 0, 18, 50)
    limb(p, '.L', (27, -6, 34), (.5, -.7, .3), (-.3, .2, .9))
    poles(p, kr=(-18, -24, 18), kl=(24, -28, 50))
    ribbon(p, (.6, .8, .3), (1, -.1, .3), (.7, -.8, .1), (0, -1, 0))


def crane(p):
    core(p, 4, 0, (-3, 2, -1), spin=360, nod=-4, crest=6)
    fist(p, '.L', (27, 14, 50), (.6, .6, -.3), 0)
    fist(p, '.R', (-29, 14, 50), (-.6, .6, -.3), 0)
    poles(p, el=(24, 26, 60), er=(-24, 26, 60))
    foot(p, '.R', 2, 1, 0, 0, 18)
    limb(p, '.L', (6, -21, 27), (.1, -.9, .3), (0, .3, .9))
    poles(p, kr=(-8, -28, 18), kl=(9, -44, 48))
    ribbon(p, (-.2, .9, .1), (.3, .8, -.2), (.3, .7, -.5), (0, .8, -.6))


def snapped(p):
    core(p, -18, 18, (0, 5, -4), roll=-6, neck=-16, nod=-26, tilt=-12, look=-16, crest=34)
    fist(p, '.L', (22, -13, 47), (.5, -.8, .3), .2)
    fist(p, '.R', (-21, -11, 43), (-.5, -.8, .2), .3)
    poles(p, el=(36, 10, 30), er=(-36, 10, 28))
    legs(p, (7, -8, 1, -18, 16), (9, 12, 0, 8, 44))
    ribbon(p, (-.4, -.2, -.8), (-.5, -.7, -.5), (-.4, -.8, -.1), (-.2, -1, .2))


def rattled(p):
    core(p, 20, 8, (0, 5, -7), roll=-8, neck=10, nod=22, tilt=-16, look=-12, crest=-20)
    fist(p, '.L', (11, -20, 49), (-.4, -.7, .5), .4)
    fist(p, '.R', (-15, -16, 43), (.1, -.9, .2), .4)
    poles(p, el=(34, 0, 28), er=(-36, 4, 26))
    legs(p, (7, -6, 0, 0, 18), (10, 13, 0, 20, 42))
    ribbon(p, (-.4, 1, .1), (-.7, 1, .1), (-.4, 1, -.2), (0, 1, -.4))


def whipped(p):
    core(p, -4, -62, (-3, 5, -5), roll=-32, neck=-4, nod=-6, tilt=-24, look=-92, crest=26)
    fist(p, '.L', (14, -27, 49), (.3, -.9, .3), .1)
    fist(p, '.R', (-28, 14, 48), (-.7, .6, .3), .1)
    poles(p, el=(36, -6, 28), er=(-26, 30, 26))
    legs(p, (4, -8, 2, 30, -24), (13, 9, 0, 0, 52), kl=(-2, -30, 20), kr=(-24, -18, 18))
    ribbon(p, (.6, -.3, .5), (.9, -.5, .4), (1, -.2, .2), (.8, .3, 0))


def reeling(p):
    core(p, 38, -34, (-4, 5, -10), roll=-22, neck=14, nod=26, tilt=-18, look=-30, crest=-26)
    fist(p, '.L', (10, -24, 34), (-.1, -.7, -.6), .1)
    fist(p, '.R', (-28, -7, 34), (-.5, -.5, -.6), .1)
    poles(p, el=(34, 2, 40), er=(-34, 20, 40))
    legs(p, (4, -9, 0, 0, -14), (15, 10, 0, 0, 52), kl=(3, -32, 20), kr=(-28, -18, 18))
    ribbon(p, (-.1, 1, .3), (-.2, 1, .2), (-.4, 1, -.3), (-.4, .8, -.6))


def folded(p):
    core(p, 14, -30, (-9, 6, -3), roll=-58, neck=-4, nod=-4, tilt=-26, look=-66, crest=34)
    fist(p, '.L', (20, -23, 48), (.7, -.7, .4), .1)
    fist(p, '.R', (-18, -28, 42), (.1, -1, .2), .1)
    poles(p, el=(36, 4, 40), er=(-36, -4, 40))
    limb(p, '.L', (15, -8, 10), (.7, -.5, -.4), (.2, -.2, .9))
    limb(p, '.R', (4, 4, 6), (.4, -.8, -.4), (.2, -.2, .9))
    poles(p, kl=(16, -36, 24), kr=(2, -34, 20))
    ribbon(p, (.8, .1, .6), (1, -.1, .4), (1, .3, .1), (.8, .6, 0))


def launched(p):
    body(p, -30, -76, 0, (-2, 2, 34), (-6, -10, -14), (-6, -10, -16), (-8, 20, 30), (-20, 20, 50), 30)
    p.turn('root', z=-70)
    hand(p, '.L', (4, -23, 52), (.4, -1, .3), (0, 0, 1), 14)
    hand(p, '.R', (-34, 14, 34), (-.7, .7, .1), (0, 0, 1), 14)
    poles(p, el=(6, -10, 90), er=(-30, 40, 30))
    limb(p, '.L', (30, -14, 42), (.7, -.7, .2), (0, 0, 1))
    limb(p, '.R', (24, 14, 28), (.9, .2, -.3), (0, 0, 1))
    poles(p, kl=(14, -40, 60), kr=(20, -30, 10))
    ribbon(p, (.5, .8, .4), (1, .4, .3), (1, -.1, .1), (.8, -.5, 0))


def corkscrew(p):
    body(p, 74, -20, 0, (0, 0, 28), (6, -10, -14), (4, -8, -14), (-22, 0, -20), (-10, 0, -24), 20)
    p.turn('root', z=-165)
    hand(p, '.L', (27, -14, 34), (.9, -.4, .2), (0, 0, 1), 14)
    hand(p, '.R', (-29, -10, 20), (-.9, -.3, -.3), (0, 0, 1), 14)
    poles(p, el=(30, 14, 60), er=(-30, 14, 60))
    limb(p, '.L', (11, 27, 36), (.5, .8, .3), (0, -.3, 1))
    limb(p, '.R', (-4, 30, 24), (-.2, .9, 0), (0, 0, -1))
    poles(p, kl=(26, 10, 4), kr=(-20, 4, 0))
    ribbon(p, (-.4, .7, .6), (.3, 1, .4), (.9, .5, .2), (1, -.1, 0))


def slammed(p):
    body(p, 100, -14, 0, (0, 2, 16), (-8, -6, -14), (-10, -6, -14), (-24, 0, -24), (0, 0, -26), 26)
    p.turn('root', z=-225)
    hand(p, '.L', (28, -12, 9), (.9, -.2, .3), (0, 0, 1), 8)
    hand(p, '.R', (-23, -20, 7), (-.7, -.7, .3), (0, 0, 1), 8)
    poles(p, el=(28, 10, 44), er=(-34, 0, 44))
    limb(p, '.L', (10, 26, 32), (.4, .4, 1), (0, -1, .2))
    limb(p, '.R', (-4, 30, 22), (-.3, .8, .5), (0, -.7, .5))
    poles(p, kl=(20, 30, 0), kr=(-14, 30, -10))
    ribbon(p, (-.6, .2, .8), (-.8, -.2, .5), (-.6, -.8, .2), (0, -1, 0))


def heap(p, up=0):
    body(p, 88, 52, 0, (2, 5, 12 + up), (8, 0, 26), (8, 0, 28), (-20, -16, -50), (-10, -10, -60), 10)
    p.turn('root', z=-262 + up * 2)
    hand(p, '.L', (28, -22, 4 + up), (.9, -.4, 0), (0, 0, 1), 10)
    hand(p, '.R', (-22, -4, 4 + up), (-.3, 1, 0), (0, 0, 1), 10)
    poles(p, el=(34, -4, 30), er=(-34, -24, 24))
    limb(p, '.L', (-18, 18, 5 + up * 1.4), (-.7, .7, -.1), (-1, -.4, .2))
    limb(p, '.R', (-9, 27, 6 + up * 2.4), (-.1, 1, .1), (0, .1, -1))
    poles(p, kl=(-44, -2, 6), kr=(-40, 8, 20))
    ribbon(p, (.7, .3, .5), (1, .1, .1), (.8, .7, 0), (.2, 1, 0), face=(0, 0, 1))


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
        fist(p, '.L', (11, -19.5, 54), (-.15, -.9, .4), .25)
        fist(p, '.R', (-12, -14.5, 50), (.35, -.8, .4))
        poles(p, el=(32, -2, 26), er=(-34, 6, 28))
    return pose


STRIKES = [
    jab_coil, framed(jab_hit, grow=('hand.L', 1.65)),
    cross_coil, framed(cross_hit, grow=('hand.R', 1.7)), framed(cross_through, grow=('hand.R', 1.4)),
    spin_load, spin_chamber, framed(kick_open, (0, -3), ('foot.L', 1.2)), framed(kick_hit, (0, -5.5), ('foot.L', 1.45)), framed(kick_through, (0, -3), ('foot.L', 1.25)), crane,
]
REACTIONS = [
    snapped, rattled, whipped, reeling, framed(folded, (15, 0)),
    framed(launched, (-4, -8)), framed(corkscrew, (0, -8)), framed(slammed, (-2, -4)), framed(lambda p: heap(p, 6), (-3, -4)), framed(heap, (-3, -3)),
]
GUARD = [unarmed(fn) for fn in LIVING]
