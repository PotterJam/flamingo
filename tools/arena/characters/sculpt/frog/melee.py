from rig import V, TAILS, curl, foot
from moves import LIVING, body, eyes, hand, limb, poles


def core(p, lean=14, yaw=0, at=(0, 0, 0), roll=0, spin=0, neck=0, nod=0, tilt=0, look=0, wince=0):
    p.turn('root', z=spin)
    p.turn('pelvis', x=lean * .4, y=roll * .5, z=yaw * .45, move=at)
    p.turn('spine', x=lean * .35, y=roll * .3, z=yaw * .3)
    p.turn('chest', x=lean * .35, y=roll * .2, z=yaw * .25)
    p.turn('neck1', x=-lean * .45 + neck, y=-roll * .3, z=-yaw * .35 + look * .3)
    p.turn('neck2', x=-lean * .35 + neck * .6, y=-roll * .2, z=-yaw * .3 + look * .3)
    p.turn('neck3', x=-lean * .25, z=-yaw * .2 + look * .2)
    p.turn('head', x=nod, y=tilt, z=-yaw * .15 + look * .2)
    p.turn('collar', x=min(0, neck * .6))
    eyes(p, wince)


def fist(p, s, at, along, grip=1):
    side = 1 if s == '.L' else -1
    p.place('hand_ik' + s, at, along, (.35 * side, 0, 1))
    curl(p, s, 78 * grip + 8, 88 * grip + 8, -26 * grip)


def strap(p, a, b=None, c=None, face=(-.4, .2, 1)):
    p.stream(TAILS, [a, b or a, c or b or a], face)


def legs(p, l, r, kl=(28, -30, 20), kr=(-30, -22, 18)):
    foot(p, '.L', *l)
    foot(p, '.R', *r)
    poles(p, kl=kl, kr=kr)


def jab_coil(p):
    core(p, 12, -8, (0, 6, -13), nod=6, wince=.6)
    fist(p, '.L', (12, -13, 47), (-.2, -1, .2))
    fist(p, '.R', (-10, -16, 46), (.3, -.8, .5))
    poles(p, el=(38, 10, 30), er=(-38, 4, 26))
    legs(p, (12, -9, 1, -8, 24), (13, 11, 0, 14, 44))
    strap(p, (-.3, .7, -.5), (-.5, .6, -.6), (-.4, .5, -.8))


def jab_hit(p):
    core(p, 26, -66, (-2, -3, -9), nod=2)
    fist(p, '.L', (4, -41, 53), (-.05, -1, 0), 1.15)
    fist(p, '.R', (-13, -13, 47), (.4, -.7, .6))
    poles(p, el=(26, -14, 30), er=(-40, 8, 28))
    legs(p, (11, -20, 0, 0, 20), (9, 19, 1, 40, 30), kl=(24, -40, 20))
    strap(p, (.1, 1, .2), (-.1, 1, .25), (.1, 1, .1))


def cross_coil(p):
    core(p, 20, -46, (3, -1, -13), nod=5, wince=.4)
    fist(p, '.L', (12, -25, 49), (-.3, -.8, .5))
    fist(p, '.R', (-21, 2, 46), (.1, -1, .1))
    poles(p, el=(36, -8, 28), er=(-32, 26, 36))
    legs(p, (12, -17, 0, 0, 24), (13, 11, 0, 14, 50), kl=(28, -38, 20))
    strap(p, (.4, 1, 0), (.6, .8, -.1), (.5, .7, -.3))


def cross_hit(p):
    core(p, 32, 70, (2, -6, -10), nod=2)
    fist(p, '.R', (-3, -44, 53), (.05, -1, 0), 1.15)
    fist(p, '.L', (16, -9, 49), (-.5, -.5, .7))
    poles(p, er=(-26, -16, 30), el=(42, 8, 32))
    legs(p, (12, -20, 0, 0, 30), (7, 19, 2, 50, 0), kl=(32, -40, 20), kr=(-14, -24, 14))
    strap(p, (-.5, 1, .3), (-.7, .8, .3), (-.5, .8, .1))


def cross_through(p):
    core(p, 36, 88, (1, -10, -12), nod=5, look=8, wince=.5)
    fist(p, '.R', (10, -35, 45), (.7, -.7, -.2))
    fist(p, '.L', (18, 1, 45), (-.4, -.7, .5))
    poles(p, er=(-16, -32, 26), el=(40, 18, 32))
    legs(p, (12, -18, 0, 0, 46), (2, 12, 2, 46, -20), kl=(34, -34, 20), kr=(4, -26, 14))
    strap(p, (-1, .6, .3), (-1, .2, .3), (-1, 0, .1))


def spin_load(p):
    core(p, 34, 34, (0, 1, -19), spin=130, look=30, wince=.8)
    fist(p, '.R', (8, -17, 34), (.8, -.5, .2))
    fist(p, '.L', (-4, -16, 41), (-.8, -.4, .3))
    poles(p, er=(-34, -10, 30), el=(34, -10, 32))
    legs(p, (12, -5, 0, 0, 40), (12, 2, 0, 0, 44), kl=(44, -24, 20), kr=(-46, -20, 18))
    strap(p, (-.8, -.4, .4), (-.3, -1, .3), (.3, -1, .1))


def spin_chamber(p):
    core(p, 30, 22, (-2, 0, 4), roll=-20, spin=205, look=56)
    fist(p, '.R', (-17, -15, 52), (.5, -.8, .2))
    fist(p, '.L', (12, -16, 54), (-.7, -.6, .3))
    poles(p, er=(-42, 0, 38), el=(40, 0, 38))
    limb(p, '.R', (-8, 5, 18), (-.3, -.5, -.8), (0, -.8, .5))
    limb(p, '.L', (12, 5, 38), (.7, .3, -.5), (.5, .2, .8))
    poles(p, kr=(-36, -28, 26), kl=(36, -22, 50))
    strap(p, (-.5, 1, .3), (-1, .5, .3), (-1, -.2, .2))


def kick_open(p):
    core(p, 14, 10, (-4, 2, 7), roll=-46, spin=240, look=60)
    fist(p, '.R', (-30, -8, 46), (-.7, -.6, .1), .4)
    fist(p, '.L', (9, -17, 53), (-.5, -.8, .1))
    poles(p, er=(-34, 20, 36), el=(40, -6, 36))
    limb(p, '.R', (-14, 6, 24), (-.8, -.2, -.6), (0, -.8, .5))
    limb(p, '.L', (25, 7, 52), (.9, -.2, .2), (-.2, -.3, .9))
    poles(p, kr=(-40, -30, 26), kl=(28, -22, 74))
    strap(p, (.4, 1, .3), (1, .5, .3), (1, -.2, .2))


def kick_hit(p):
    core(p, 6, -8, (-3, 1, 9), roll=-64, spin=270, look=64)
    fist(p, '.R', (-37, 6, 42), (-1, .2, .1), .2)
    fist(p, '.L', (3, -19, 50), (-.6, -.8, .1))
    poles(p, er=(-32, 26, 30), el=(36, -10, 36))
    limb(p, '.R', (-16, -8, 26), (-.7, -.7, -.2), (0, -.2, 1))
    limb(p, '.L', (31.5, 0, 58), (1, -.3, .2), (-.2, 0, 1))
    poles(p, kr=(-34, 24, 40), kl=(24, -26, 66))
    strap(p, (.7, .9, .3), (1, .3, .3), (.9, -.5, .2))


def kick_through(p):
    core(p, 16, -10, (-2, 0, -2), roll=-42, spin=325, look=40)
    fist(p, '.R', (-33, 2, 42), (-.9, -.2, .3), .2)
    fist(p, '.L', (20, -18, 46), (.5, -.8, .3), .5)
    poles(p, er=(-32, 26, 26), el=(40, 6, 30))
    foot(p, '.R', 6, 1, 0, 14, 50)
    limb(p, '.L', (30, -6, 34), (.6, -.7, .1), (-.3, .2, .9))
    poles(p, kr=(-34, -24, 18), kl=(28, -28, 50))
    strap(p, (.8, .6, .2), (1, -.1, .2), (.7, -.8, .1))


def toad(p):
    core(p, 26, 0, (0, 5, -20), spin=360, nod=0)
    hand(p, '.L', (30, -14, 44), (.6, -.8, .3), (0, .3, 1), 6)
    hand(p, '.R', (-30, -14, 44), (-.6, -.8, .3), (0, .3, 1), 6)
    poles(p, el=(38, 18, 30), er=(-38, 18, 30))
    legs(p, (17, -7, 0, 0, 44), (17, -3, 0, 0, 48), kl=(56, -26, 24), kr=(-56, -22, 24))
    strap(p, (-.2, 1, .5), (-.3, .8, .6), (-.1, .9, .2))


def snapped(p):
    core(p, -22, 16, (0, 7, -4), roll=-6, neck=-20, nod=-26, tilt=-10, look=-14, wince=1.8)
    fist(p, '.L', (22, -13, 43), (.4, -.8, .3), .2)
    fist(p, '.R', (-21, -11, 40), (-.4, -.8, .2), .3)
    poles(p, el=(40, 8, 28), er=(-40, 8, 26))
    legs(p, (11, -9, 2, -20, 20), (12, 12, 0, 8, 40))
    strap(p, (-.2, -.2, -.8), (-.3, -.5, -.6), (-.4, -.8, -.1))


def rattled(p):
    core(p, 26, 8, (0, 6, -12), roll=-8, neck=14, nod=14, tilt=-14, look=-10, wince=1.2)
    fist(p, '.L', (12, -20, 43), (-.4, -.7, .5), .4)
    fist(p, '.R', (-16, -17, 38), (.1, -.9, .2), .4)
    poles(p, el=(38, 0, 26), er=(-38, 4, 24))
    legs(p, (12, -6, 0, 0, 24), (14, 12, 0, 16, 46))
    strap(p, (-.2, 1, .1), (-.4, 1, .1), (-.2, 1, -.2))


def whipped(p):
    core(p, -2, -62, (-3, 6, -7), roll=-32, neck=-6, nod=-6, tilt=-24, look=-80, wince=1.6)
    fist(p, '.L', (22, 2, 41), (.8, -.4, -.2), .1)
    fist(p, '.R', (-30, 14, 44), (-.7, .6, .3), .1)
    poles(p, el=(34, 26, 34), er=(-28, 32, 24))
    legs(p, (8, -10, 3, 30, -10), (16, 9, 0, 0, 56), kl=(12, -34, 20), kr=(-40, -14, 18))
    strap(p, (.5, -.5, .4), (.8, -.6, .3), (1, -.2, .2))


def reeling(p):
    core(p, 42, -32, (-4, 7, -13), roll=-24, neck=20, nod=18, tilt=-18, look=-30, wince=1.4)
    fist(p, '.L', (7, -13, 33), (-.8, -.3, -.3), .4)
    fist(p, '.R', (-29, -5, 30), (-.5, -.5, -.6), .1)
    poles(p, el=(38, 8, 32), er=(-36, 20, 36))
    legs(p, (8, -11, 0, 0, -4), (18, 9, 0, 0, 56), kl=(18, -38, 20), kr=(-46, -14, 18))
    strap(p, (.1, 1, .2), (0, 1, .1), (-.2, 1, -.3))


def folded(p):
    core(p, 16, -28, (-9, 6, -3), roll=-60, neck=-4, nod=-8, tilt=-28, look=-60, wince=2)
    hand(p, '.L', (24, -21, 48), (.7, -.7, .4), (0, 0, 1), 6)
    hand(p, '.R', (-17, -28, 42), (.1, -1, .2), (0, 0, 1), 6)
    poles(p, el=(40, 6, 40), er=(-40, -4, 40))
    limb(p, '.L', (20, -8, 12), (.8, -.5, -.2), (.2, -.2, .9))
    limb(p, '.R', (8, 8, 7), (.6, -.7, -.2), (.2, -.2, .9))
    poles(p, kl=(22, -40, 26), kr=(4, -36, 20))
    strap(p, (.8, -.3, .5), (1, -.1, .3), (1, .3, .1))


def launched(p):
    body(p, -30, -78, 0, (-2, 2, 34), (-6, -10, -14), (-6, -10, -16), (-10, -14, -14), (-10, -10, -14), 2)
    p.turn('root', z=-70)
    hand(p, '.L', (6, -25, 54), (.4, -1, .3), (0, 0, 1), 4)
    hand(p, '.R', (-35, 16, 34), (-.7, .7, .1), (0, 0, 1), 4)
    poles(p, el=(8, -10, 90), er=(-32, 44, 30))
    limb(p, '.L', (31, -12, 44), (.7, -.7, .2), (0, 0, 1))
    limb(p, '.R', (24, 14, 28), (.9, .4, -.1), (0, 0, 1))
    poles(p, kl=(14, -44, 60), kr=(20, 40, 20))
    strap(p, (.7, .7, .3), (1, .4, .2), (1, -.1, .1))


def corkscrew(p):
    body(p, 70, -20, 0, (0, 0, 28), (6, -10, -14), (4, -8, -14), (-40, -6, -16), (-14, 0, -18), 2)
    p.turn('root', z=-165)
    hand(p, '.L', (27, -19, 34), (.8, -.6, .2), (0, 0, 1), 4)
    hand(p, '.R', (-31, -14, 20), (-.8, -.5, -.3), (0, 0, 1), 4)
    poles(p, el=(34, 10, 60), er=(-34, 10, 60))
    limb(p, '.L', (20, 20, 36), (.9, .5, .1), (0, -.3, -1))
    limb(p, '.R', (-12, 29, 26), (-.5, .9, 0), (0, 0, -1))
    poles(p, kl=(40, 0, 20), kr=(-34, 4, 0))
    strap(p, (-.4, .8, .5), (.3, 1, .3), (.9, .5, .2))


def slammed(p):
    body(p, 100, -14, 0, (0, 2, 13), (-10, -6, -14), (-12, -6, -12), (-46, -12, -24), (-16, -8, -20), 2)
    p.turn('root', z=-225)
    hand(p, '.L', (30, -15, 7), (.9, -.3, .2), (0, 0, 1), 4)
    hand(p, '.R', (-23, -25, 5), (-.5, -.9, .1), (0, 0, 1), 4)
    poles(p, el=(32, 10, 40), er=(-38, 0, 40))
    limb(p, '.L', (19, 20, 26), (.6, .3, .8), (0, -1, .2))
    limb(p, '.R', (-15, 26, 18), (-.5, .6, .6), (0, -.7, .5))
    poles(p, kl=(46, 16, 0), kr=(-42, 18, -6))
    strap(p, (-.6, .4, .6), (-.8, -.2, .5), (-.6, -.8, .2))


def heap(p, up=0):
    body(p, 88, 62, 0, (2, 5, 9 + up), (12, 0, 28), (10, 0, 28), (-55, -20, -25), (-24, -15, -25), 2)
    p.turn('root', z=-262 + up * 2)
    hand(p, '.L', (28, -28, 3.4 + up), (.9, -.4, 0), (0, 0, 1), 8)
    hand(p, '.R', (-24, -3, 3.4 + up), (-.3, 1, 0), (0, 0, 1), 8)
    poles(p, el=(38, -4, 26), er=(-38, -24, 20))
    limb(p, '.L', (-20, 10, 5 + up * 1.4), (-.8, .5, 0), (-.2, -.2, 1))
    limb(p, '.R', (-9, 32, 5 + up * 2.4), (-.3, 1, .1), (-.2, 0, 1))
    poles(p, kl=(-40, -14, 10), kr=(-40, 14, 20))
    strap(p, (-.3, .9, .1), (-.6, .8, 0), (-.9, .4, 0), face=(0, 0, 1))


def framed(fn, shift=(0, 0), grow=None):
    def pose(p):
        fn(p)
        root = p.arm.pose.bones['root']
        root.location = p.arm.data.bones['root'].matrix_local.to_3x3().inverted() @ V(*shift, 0)
        p.key(root)
        if not grow: return
        name, size = grow
        bone = p.arm.pose.bones[name]
        normal = 1.22 if name.startswith('hand') else 1
        for frame, scale in ((1, normal), (p.f, size), (p.f + 1, normal)):
            bone.scale = (scale,) * 3
            bone.keyframe_insert('scale', frame=frame)
        bone.scale = (normal,) * 3
    return pose


def unarmed(fn):
    def pose(p):
        fn(p)
        fist(p, '.L', (13, -23, 49), (-.1, -.9, .4), .25)
        fist(p, '.R', (-13, -18, 45), (.35, -.8, .4))
        poles(p, el=(36, -4, 26), er=(-36, 6, 26))
    return pose


STRIKES = [
    jab_coil, framed(jab_hit, grow=('hand.L', 1.75)),
    cross_coil, framed(cross_hit, grow=('hand.R', 1.9)), framed(cross_through, grow=('hand.R', 1.5)),
    spin_load, spin_chamber, framed(kick_open, (0, -3), ('foot.L', 1.2)), framed(kick_hit, (0, -5), ('foot.L', 1.4)), framed(kick_through, (0, -3), ('foot.L', 1.2)), toad,
]
REACTIONS = [
    snapped, rattled, whipped, reeling, framed(folded, (15, 0)),
    framed(launched, (-4, -10)), framed(corkscrew, (0, -8)), framed(slammed, (-2, -4)), framed(lambda p: heap(p, 6), (-7, -3)), framed(heap, (-8, -2)),
]
GUARD = [unarmed(fn) for fn in LIVING]
