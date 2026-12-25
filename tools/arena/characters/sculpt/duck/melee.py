from rig import V, curl, foot, tail
from moves import LIVING, body, hand, limb, poles


def core(p, lean=14, yaw=0, at=(0, 0, 0), roll=0, spin=0, neck=0, nod=0, tilt=0, look=0, crest=0):
    p.turn('root', z=spin)
    p.turn('pelvis', x=lean * .35, y=roll * .5, z=yaw * .45, move=at)
    p.turn('spine', x=lean * .35, y=roll * .3, z=yaw * .3)
    p.turn('chest', x=lean * .3, y=roll * .2, z=yaw * .25)
    p.turn('neck1', x=-24 + neck, y=-roll * .3, z=-yaw * .35 + look * .3)
    p.turn('neck2', x=-10 + neck * .6, y=-roll * .2, z=-yaw * .3 + look * .3)
    p.turn('neck3', x=18, z=-yaw * .2 + look * .2)
    p.turn('head', x=9 - lean * .35 + nod, y=tilt, z=-yaw * .15 + look * .2)
    p.turn('crest', x=crest)


def fist(p, s, at, along, grip=1):
    side = 1 if s == '.L' else -1
    p.place('hand_ik' + s, at, along, (.35 * side, 0, 1))
    curl(p, s, 78 * grip + 8, 88 * grip + 8, -24 * grip)


def legs(p, l, r, kl=(14, -30, 20), kr=(-16, -26, 18)):
    foot(p, '.L', *l)
    foot(p, '.R', *r)
    poles(p, kl=kl, kr=kr)


def jab_coil(p):
    core(p, 4, -10, (0, 5, -8), roll=5, neck=-12, nod=10, crest=8)
    fist(p, '.L', (12, -9, 52), (-.1, -1, .2))
    fist(p, '.R', (-9, -14, 52), (.3, -.8, .5))
    poles(p, el=(32, 12, 32), er=(-32, 4, 26))
    legs(p, (9, -9, 1.5, -12, 20), (10, 11, .8, 8, 46))
    tail(p, 34, -14)


def jab_hit(p):
    core(p, 26, -60, (2, -6, -8), roll=-4, neck=14, nod=-8, crest=-20)
    fist(p, '.L', (4, -37.5, 57), (-.05, -1, 0))
    fist(p, '.R', (-12, -10, 52), (.4, -.7, .6))
    poles(p, el=(22, -14, 28), er=(-36, 8, 30))
    legs(p, (8, -19, 0, 0, 16), (9, 12, 3.5, 30, 38), kl=(12, -40, 20))
    tail(p, 6, 18)


def cross_coil(p):
    core(p, 14, -50, (3, -1, -10), roll=8, neck=-8, nod=8, crest=10)
    fist(p, '.L', (10, -24, 53), (-.3, -.8, .5))
    fist(p, '.R', (-18, 4, 50), (.1, -1, .1))
    poles(p, el=(30, -8, 28), er=(-28, 26, 36))
    legs(p, (9, -16, 0, 0, 20), (10, 10, 1, 10, 50), kl=(14, -38, 20))
    tail(p, 30, 28)


def cross_hit(p):
    core(p, 32, 66, (-2, -9, -9), roll=-8, neck=10, nod=-6, crest=-26)
    fist(p, '.R', (-3.5, -42, 57), (.05, -1, 0))
    fist(p, '.L', (15, -7, 54), (-.5, -.5, .7))
    poles(p, er=(-24, -16, 28), el=(36, 8, 34))
    legs(p, (10, -20, 0, 0, 26), (6, 9, 5.5, 44, 0), kl=(16, -40, 20), kr=(-6, -26, 14))
    tail(p, 4, -26)


def cross_through(p):
    core(p, 36, 94, (1, -9, -12), roll=-14, neck=4, nod=4, look=12, crest=-8)
    fist(p, '.R', (10, -35, 48), (.7, -.7, -.2))
    fist(p, '.L', (18, 2, 48), (-.4, -.7, .5))
    poles(p, er=(-14, -30, 26), el=(36, 16, 34))
    legs(p, (10, -18, 0, 0, 46), (3, 3, 5.5, 40, -20), kl=(24, -36, 20), kr=(4, -26, 14))
    tail(p, 22, -34)


def spin_load(p):
    core(p, 32, 34, (0, 0, -14), spin=130, neck=-6, look=30, crest=8)
    fist(p, '.R', (8, -15, 42), (.8, -.5, .2))
    fist(p, '.L', (-5, -13, 48), (-.8, -.4, .3))
    poles(p, er=(-30, -10, 32), el=(30, -10, 34))
    legs(p, (9, -7, 2.6, 20, 16), (7, 2, 0, 6, 24), kl=(18, -34, 18), kr=(-18, -30, 18))
    tail(p, 40, 30)


def spin_chamber(p):
    core(p, 24, 24, (-3, 1, -6), roll=-20, spin=205, look=62, crest=10)
    fist(p, '.R', (-18, -12, 46), (-.5, -.8, .2))
    fist(p, '.L', (13, -14, 48), (-.5, -.7, .3))
    poles(p, er=(-34, 4, 32), el=(34, 0, 34))
    foot(p, '.R', 1, 1, 1.8, 14, 30)
    limb(p, '.L', (11, 4, 31), (.7, .1, -.2), (.1, .2, 1))
    poles(p, kr=(-12, -28, 18), kl=(30, -20, 44))
    tail(p, 34, 30)


def kick_open(p):
    core(p, 10, 10, (-4, 2, 0), roll=-46, spin=240, look=70, crest=16)
    fist(p, '.R', (-28, -6, 40), (-.8, -.4, .1))
    fist(p, '.L', (9, -16, 48), (-.4, -.8, .1))
    poles(p, er=(-30, 22, 28), el=(34, -6, 30))
    foot(p, '.R', 0, 0, 2.6, 20, 44)
    limb(p, '.L', (24, 7, 46), (.9, -.1, .3), (-.3, 0, 1))
    poles(p, kr=(-16, -26, 18), kl=(24, -22, 70))
    tail(p, 26, 26)


def kick_hit(p):
    core(p, 2, -8, (-3, 1, 1), roll=-64, spin=270, look=74, crest=22)
    fist(p, '.R', (-36, 6, 36), (-1, .3, .1), .5)
    fist(p, '.L', (0, -19, 46), (-.5, -.9, .1))
    poles(p, er=(-28, 26, 22), el=(32, -12, 30))
    foot(p, '.R', 0, 0, 2.9, 22, 70)
    limb(p, '.L', (29.5, 0, 50), (1, -.1, .25), (-.25, 0, 1))
    poles(p, kr=(-24, -20, 18), kl=(22, -26, 60))
    tail(p, 14, 20)


def kick_through(p):
    core(p, 12, -10, (-2, 0, -3), roll=-42, spin=325, look=44, crest=8)
    fist(p, '.R', (-31, 2, 42), (-.9, -.1, .3), .5)
    fist(p, '.L', (17, -18, 48), (.4, -.8, .3))
    poles(p, er=(-28, 26, 26), el=(36, 6, 30))
    foot(p, '.R', 0, 0, 1.8, 14, 50)
    limb(p, '.L', (28, -5, 33), (.9, -.4, 0), (0, 0, 1))
    poles(p, kr=(-20, -24, 18), kl=(24, -28, 50))
    tail(p, 24, -28)


def crane(p):
    core(p, 6, 0, (0, 4, -15), spin=360, neck=-6, nod=-4, crest=14)
    fist(p, '.L', (25, 13, 60), (.7, .5, .2), .1)
    fist(p, '.R', (-25, 13, 60), (-.7, .5, .2), .1)
    poles(p, el=(30, 22, 34), er=(-30, 22, 34))
    legs(p, (12, -9, 0, 0, 34), (12, -4, 0, 0, 40), kl=(32, -30, 20), kr=(-32, -28, 20))
    tail(p, 44)


def snapped(p):
    core(p, -20, 16, (0, 5, -4), roll=-8, neck=-26, nod=-34, tilt=-12, look=-16, crest=30)
    fist(p, '.L', (20, -14, 46), (.5, -.8, .3), .3)
    fist(p, '.R', (-19, -12, 42), (-.5, -.8, .2), .3)
    poles(p, el=(34, 8, 30), er=(-34, 8, 28))
    legs(p, (8, -8, 1, -22, 20), (10, 12, 0, 6, 46))
    tail(p, -20, 10)


def rattled(p):
    core(p, 20, 10, (-1, 5, -8), roll=-12, neck=2, nod=0, tilt=-18, look=-14, crest=-20)
    fist(p, '.L', (12, -18, 48), (-.4, -.7, .5), .4)
    fist(p, '.R', (-17, -14, 42), (.1, -.9, .2), .4)
    poles(p, el=(32, 0, 28), er=(-34, 4, 26))
    legs(p, (8, -6, 0, 0, 24), (11, 13, 2.4, 18, 46))
    tail(p, 26, -18)


def whipped(p):
    core(p, -4, -64, (-3, 5, -5), roll=-34, neck=-6, nod=-8, tilt=-24, look=-96, crest=24)
    fist(p, '.L', (13, -25, 48), (.3, -.9, .3), .1)
    fist(p, '.R', (-26, 12, 46), (-.7, .6, .3), .1)
    poles(p, el=(34, -6, 28), er=(-26, 30, 26))
    legs(p, (6, -8, 3.6, 26, -20), (14, 9, 0, 0, 56), kl=(4, -30, 20), kr=(-28, -18, 18))
    tail(p, 10, 36)


def reeling(p):
    core(p, 38, -34, (-5, 5, -11), roll=-26, neck=2, nod=-6, tilt=-20, look=-34, crest=-24)
    fist(p, '.L', (10, -20, 32), (-.1, -.7, -.6), .1)
    fist(p, '.R', (-27, -5, 32), (-.5, -.5, -.6), .1)
    poles(p, el=(32, 2, 38), er=(-32, 20, 38))
    legs(p, (5, -9, 0, 0, -8), (15, 10, 0, 0, 56), kl=(6, -32, 20), kr=(-32, -18, 18))
    tail(p, 36, 20)


def folded(p):
    core(p, 14, -30, (-9, 6, -3), roll=-60, neck=-4, nod=-10, tilt=-28, look=-70, crest=30)
    fist(p, '.L', (14, -22, 44), (.7, -.7, .3), .1)
    fist(p, '.R', (-18, -22, 40), (-.2, -1, .1), .1)
    poles(p, el=(34, 6, 40), er=(-36, 0, 36))
    limb(p, '.L', (14, -6, 10), (.8, -.5, .1), (.1, -.1, 1))
    limb(p, '.R', (4, 4, 6), (.5, -.8, .1), (.1, -.1, 1))
    poles(p, kl=(18, -36, 24), kr=(2, -34, 20))
    tail(p, 20, 30)


def launched(p):
    body(p, -30, -76, 0, (-2, 2, 34), (-6, -10, -14), (-6, -10, -16), (-10, -20, 30), (-10, -14, 40), 26)
    p.turn('root', z=-70)
    hand(p, '.L', (4, -22, 52), (.4, -1, .3), (0, 0, 1), 14)
    hand(p, '.R', (-34, 14, 34), (-.7, .7, .1), (0, 0, 1), 14)
    poles(p, el=(6, -10, 90), er=(-30, 40, 30))
    limb(p, '.L', (30, -14, 44), (.8, -.6, .2), (0, 0, 1))
    limb(p, '.R', (23, 15, 28), (.9, .3, 0), (0, 0, 1))
    poles(p, kl=(14, -40, 60), kr=(20, -30, 10))
    tail(p, 30, -20)


def corkscrew(p):
    body(p, 66, -24, 0, (0, 0, 28), (4, -10, -16), (2, -8, -16), (-28, 0, -20), (-8, 0, -24), 20)
    p.turn('root', z=-165)
    hand(p, '.L', (26, -14, 36), (.9, -.4, .2), (0, 0, 1), 10)
    hand(p, '.R', (-29, -10, 20), (-.9, -.3, -.2), (0, 0, 1), 10)
    poles(p, el=(30, 14, 60), er=(-30, 14, 60))
    limb(p, '.L', (18, 24, 40), (.7, .7, .3), (0, -.3, 1))
    limb(p, '.R', (-14, 28, 26), (-.6, .8, 0), (0, 0, 1))
    poles(p, kl=(28, 10, 4), kr=(-26, 4, 0))
    tail(p, 40, 20)


def slammed(p):
    body(p, 100, -10, 0, (0, 2, 12), (-12, -4, -14), (-14, -4, -12), (-34, 0, -24), (-4, 0, -20), 24)
    p.turn('root', z=-225)
    hand(p, '.L', (28, -10, 8), (.9, -.1, .3), (0, 0, 1), 10)
    hand(p, '.R', (-24, -20, 6), (-.7, -.7, .2), (0, 0, 1), 10)
    poles(p, el=(28, 14, 40), er=(-34, 4, 40))
    limb(p, '.L', (14, 24, 30), (.4, .4, 1), (0, -1, .3))
    limb(p, '.R', (-12, 27, 22), (-.4, .6, .8), (0, -.8, .5))
    poles(p, kl=(24, 30, 0), kr=(-20, 30, -10))
    tail(p, 50)


def heap(p, up=0):
    body(p, 90, 10, 0, (1, 4, 8 + up), (0, 0, 10), (0, 0, 12), (-20, -10, 30), (-6, -30, 34), 6)
    p.turn('root', z=-250 + up * 2)
    hand(p, '.L', (24, -22, 3.4 + up), (.6, -.8, 0), (0, 0, 1), 16)
    hand(p, '.R', (-24, 6, 3.4 + up), (-.4, 1, 0), (0, 0, 1), 16)
    poles(p, el=(36, 0, 24), er=(-34, -16, 20))
    limb(p, '.L', (19, 22, 4 + up * 1.4), (.9, .5, 0), (0, 0, -1))
    limb(p, '.R', (-15, 27, 4 + up * 2.4), (-.7, .8, 0), (0, 0, -1))
    poles(p, kl=(40, 0, 6), kr=(-34, 4, 6))
    tail(p, 46, 12)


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
        fist(p, '.L', (10, -24, 53), (-.1, -.9, .4), .25)
        fist(p, '.R', (-12, -17, 48), (.35, -.8, .4))
        poles(p, el=(30, -4, 24), er=(-32, 6, 26))
    return pose


STRIKES = [
    jab_coil, framed(jab_hit, grow=('hand.L', 1.75)),
    cross_coil, framed(cross_hit, grow=('hand.R', 1.9)), framed(cross_through, grow=('hand.R', 1.5)),
    spin_load, spin_chamber, framed(kick_open, (0, -3), ('foot.L', 1.15)), framed(kick_hit, (0, -5.5), ('foot.L', 1.35)), framed(kick_through, (0, -3), ('foot.L', 1.2)), crane,
]
REACTIONS = [
    snapped, rattled, whipped, reeling, framed(folded, (15, 0)),
    framed(launched, (-4, -10)), framed(corkscrew, (0, -8)), framed(slammed, (-2, -4)), framed(lambda p: heap(p, 6), (-7, -3)), framed(heap, (-8, -2)),
]
GUARD = [unarmed(fn) for fn in LIVING]
