from rig import V, curl, ears, foot
from moves import LIVING, body, limb, poles, whip


def core(p, lean=14, yaw=0, at=(0, 0, 0), roll=0, spin=0, nod=0, tilt=0, look=0, ear=(30, 20)):
    p.turn('root', z=spin)
    p.turn('pelvis', x=lean * .35, y=roll * .5, z=yaw * .45, move=at)
    p.turn('spine', x=lean * .35, y=roll * .3, z=yaw * .3)
    p.turn('chest', x=lean * .3, y=roll * .2, z=yaw * .25)
    p.turn('clavicle.L')
    p.turn('clavicle.R')
    p.turn('neck1', x=-lean * .4 - 6, y=-roll * .3, z=-yaw * .4 + look * .35)
    p.turn('neck2', x=-lean * .4, y=-roll * .2, z=-yaw * .35 + look * .35)
    p.turn('head', x=-lean * .3 + nod, y=tilt, z=-yaw * .25 + look * .3)
    ears(p, *ear)


def paw(p, s, at, along, grip=52):
    p.place('hand_ik' + s, at, along, (.35 if s == '.L' else -.35, 0, 1))
    curl(p, s, grip, grip + 8, -.3 * grip)


def legs(p, l, r, kl=(9, -30, 20), kr=(-12, -26, 18)):
    foot(p, '.L', *l)
    foot(p, '.R', *r)
    poles(p, kl=kl, kr=kr)


def jab_coil(p):
    core(p, 16, 14, (0, 5, -9), nod=6, ear=(44, 24))
    paw(p, '.L', (11, -11, 50), (-.1, -1, .2), 70)
    paw(p, '.R', (-9, -14, 50), (.3, -.8, .5), 70)
    poles(p, el=(32, 14, 30), er=(-30, 4, 26))
    legs(p, (6, -9, 1.5, -10, 8), (8, 11, 0, 10, 42))
    whip(p, -30, 70, 40, (-.3, .3))


def jab_hit(p):
    core(p, 26, -64, (1, -6, -7.5), nod=4, ear=(56, 14))
    paw(p, '.L', (2, -37.5, 56), (-.05, -1, 0))
    paw(p, '.R', (-10, -12, 50), (.4, -.7, .6), 70)
    poles(p, el=(20, -14, 30), er=(-34, 8, 28))
    legs(p, (6, -19, 0, 0, 4), (7, 13, 0, 34, 34), kl=(8, -40, 20))
    whip(p, -18, 24, -20, (.1, .3))


def cross_coil(p):
    core(p, 18, -46, (2, -1, -10), nod=6, ear=(48, 24))
    paw(p, '.L', (9, -25, 52), (-.3, -.8, .5))
    paw(p, '.R', (-19, 4, 54), (.1, -.9, .4), 34)
    poles(p, el=(28, -8, 28), er=(-28, 26, 40))
    legs(p, (6, -17, 0, 0, 6), (8, 10, 0, 12, 48), kl=(8, -38, 20))
    whip(p, 20, 95, 20, (-.1, .3))


def cross_hit(p):
    core(p, 32, 68, (-1, -9, -9), nod=4, ear=(58, 12))
    paw(p, '.R', (-1, -42, 56), (.05, -1, 0))
    paw(p, '.L', (14, -9, 52), (-.5, -.5, .7), 70)
    poles(p, er=(-20, -16, 30), el=(34, 8, 32))
    legs(p, (8, -20, 0, 0, 14), (4, 9, 1, 48, -10), kl=(12, -40, 20), kr=(-2, -26, 14))
    whip(p, -20, -70, -20, (.1, .4))


def cross_through(p):
    core(p, 36, 92, (1, -9, -12), nod=8, look=10, ear=(40, 22))
    paw(p, '.R', (13, -33, 44), (.8, -.6, -.3), 34)
    paw(p, '.L', (17, 0, 48), (-.4, -.7, .5), 70)
    poles(p, er=(-14, -30, 28), el=(34, 16, 34))
    legs(p, (8, -18, 0, 0, 40), (0, 2, 2, 44, -30), kl=(20, -36, 20), kr=(8, -26, 14))
    whip(p, -40, -130, 0, (.1, .3))


def spin_load(p):
    core(p, 34, 34, (0, 0, -13), spin=130, look=30, ear=(56, 18))
    paw(p, '.R', (8, -17, 42), (.8, -.5, .2))
    paw(p, '.L', (-5, -14, 48), (-.8, -.4, .3))
    poles(p, er=(-28, -10, 32), el=(28, -10, 34))
    legs(p, (6, -7, 1, 24, 0), (4, 1, 0, 8, 10))
    whip(p, -130, -290, 0, (.2, .1))


def spin_chamber(p):
    core(p, 26, 24, (-3, 1, -6), roll=-20, spin=205, look=62, ear=(44, 34))
    paw(p, '.R', (-15, -15, 46), (.5, -.8, .2))
    paw(p, '.L', (12, -15, 48), (-.7, -.6, .3))
    poles(p, er=(-34, 0, 34), el=(32, 0, 34))
    foot(p, '.R', 1, 1, 0, 16, 20)
    limb(p, '.L', (9, 5, 32), (.7, .3, -.5), (.5, .2, .8))
    poles(p, kr=(-8, -28, 18), kl=(26, -22, 44))
    whip(p, 170, 90, 0, (.3, .2))


def kick_open(p):
    core(p, 12, 10, (-4, 2, 0), roll=-48, spin=240, look=70, ear=(40, 44))
    paw(p, '.R', (-26, -8, 40), (-.7, -.6, .1), 20)
    paw(p, '.L', (9, -16, 48), (-.5, -.8, .1))
    poles(p, er=(-30, 20, 30), el=(34, -6, 30))
    foot(p, '.R', 0, 0, 0, 24, 40)
    limb(p, '.L', (24, 9, 47), (.7, -.4, .6), (-.4, .6, .7))
    poles(p, kr=(-14, -26, 18), kl=(24, -22, 70))
    whip(p, 125, 60, 10, (.4, .2))


def kick_hit(p):
    core(p, 4, -8, (-3, 1, 1.4), roll=-66, spin=270, look=74, ear=(36, 50))
    paw(p, '.R', (-34, 4, 36), (-1, .2, .1), 12)
    paw(p, '.L', (3, -18, 44), (-.6, -.8, .1))
    poles(p, er=(-28, 24, 24), el=(32, -10, 30))
    foot(p, '.R', 0, 0, 0, 26, 70)
    limb(p, '.L', (31.5, 0, 52), (.35, -.75, .5), (-.8, .1, .5))
    poles(p, kr=(-22, -20, 18), kl=(22, -26, 60))
    whip(p, 100, 35, 10, (.4, .2))


def kick_through(p):
    core(p, 12, -10, (-2, 0, -1), roll=-44, spin=325, look=44, ear=(44, 34))
    paw(p, '.R', (-29, 0, 44), (-.9, -.2, .3), 20)
    paw(p, '.L', (17, -17, 50), (.5, -.8, .3))
    poles(p, er=(-28, 24, 28), el=(34, 6, 30))
    foot(p, '.R', 0, 0, 0, 18, 50)
    limb(p, '.L', (29, -5, 36), (.5, -.7, .3), (-.3, .2, .9))
    poles(p, kr=(-18, -24, 18), kl=(24, -28, 50))
    whip(p, 75, -10, 20, (.3, .2))


def perch(p):
    core(p, 24, 44, (-2, 5, -14), spin=360, nod=4, tilt=-10, ear=(8, 16))
    paw(p, '.L', (25, 1, 64), (.1, -.7, .6), 62)
    paw(p, '.R', (-8, -31, 46), (.1, -1, -.2), 34)
    poles(p, el=(36, 24, 40), er=(-34, -4, 34))
    legs(p, (8, -17, 0, 0, 20), (6, 10, 0, 0, 50), kl=(14, -40, 24), kr=(-24, -20, 18))
    whip(p, 20, -90, 70, (0, .7))


def snapped(p):
    core(p, -22, 18, (0, 5, -3), roll=-6, nod=-34, tilt=-12, look=-16, ear=(62, 44))
    paw(p, '.L', (26, -9, 47), (.8, -.5, .3), 14)
    paw(p, '.R', (-25, -6, 43), (-.8, -.5, .2), 14)
    poles(p, el=(32, 8, 30), er=(-32, 8, 28))
    legs(p, (6, -8, 1, -18, 10), (8, 12, 0, 8, 40))
    whip(p, -10, 30, -30, (-.5, .5), puff=1.4)


def rattled(p):
    core(p, 26, 8, (0, 5, -8), roll=-8, nod=16, tilt=-18, look=-14, ear=(50, 50))
    paw(p, '.L', (10, -20, 48), (-.4, -.7, .5), 40)
    paw(p, '.R', (-15, -16, 42), (.1, -.9, .2), 40)
    poles(p, el=(30, 0, 28), er=(-32, 4, 26))
    legs(p, (6, -6, 0, 0, 12), (9, 13, 0, 20, 40))
    whip(p, 10, -60, -20, (-.3, .3), puff=1.3)


def whipped(p):
    core(p, -4, -66, (-3, 5, -4), roll=-34, nod=-8, tilt=-28, look=-96, ear=(58, 40))
    paw(p, '.L', (12, -26, 50), (.3, -.9, .3), 12)
    paw(p, '.R', (-26, 14, 48), (-.7, .6, .3), 12)
    poles(p, el=(32, -6, 28), er=(-24, 30, 26))
    legs(p, (4, -8, 2, 30, -30), (12, 9, 0, 0, 50), kl=(-2, -30, 20), kr=(-24, -18, 18))
    whip(p, 60, 110, 40, (.1, .4), puff=1.4)


def reeling(p):
    core(p, 40, -34, (-4, 5, -11), roll=-24, nod=20, tilt=-20, look=-34, ear=(40, 58))
    paw(p, '.L', (9, -23, 32), (-.1, -.7, -.6), 20)
    paw(p, '.R', (-27, -6, 32), (-.5, -.5, -.6), 20)
    poles(p, el=(30, 2, 40), er=(-30, 20, 40))
    legs(p, (3, -9, 0, 0, -20), (14, 10, 0, 0, 50), kl=(2, -32, 20), kr=(-28, -18, 18))
    whip(p, 40, -30, 40, (-.2, -.2), puff=1.25)


def folded(p):
    core(p, 14, -30, (-9, 6, -3), roll=-62, nod=-8, tilt=-30, look=-60, ear=(60, 40))
    paw(p, '.L', (20, -20, 48), (.7, -.7, .4), 12)
    paw(p, '.R', (-16, -27, 42), (.1, -1, .2), 12)
    poles(p, el=(34, 6, 40), er=(-34, -4, 40))
    limb(p, '.L', (14, -6, 10), (.7, -.5, -.4), (.2, -.2, .9))
    limb(p, '.R', (4, 4, 6), (.4, -.8, -.4), (.2, -.2, .9))
    poles(p, kl=(14, -36, 24), kr=(2, -34, 20))
    whip(p, 75, 5, 0, (.4, .1), puff=1.45)


def launched(p):
    body(p, -30, -78, 0, (-2, 2, 34), (-6, -10, -14), (-6, -10, -16), (-10, 10, 30), (-10, 10, 30), (60, 40))
    p.turn('root', z=-70)
    paw(p, '.L', (4, -24, 54), (.4, -1, .3), 8)
    paw(p, '.R', (-34, 14, 34), (-.7, .7, .1), 8)
    poles(p, el=(6, -10, 90), er=(-30, 40, 30))
    limb(p, '.L', (31, -12, 44), (.7, -.7, .2), (0, 0, 1))
    limb(p, '.R', (24, 14, 28), (.9, .2, -.3), (0, 0, 1))
    poles(p, kl=(14, -40, 60), kr=(20, -30, 10))
    whip(p, 45, 125, 0, (.3, .1), puff=1.5)


def corkscrew(p):
    body(p, 70, -20, 0, (0, 0, 28), (6, -10, -20), (4, -8, -20), (-30, 0, -24), (-10, 0, -30), (56, 46))
    p.turn('root', z=-165)
    paw(p, '.L', (24, -18, 34), (.8, -.6, .2), 8)
    paw(p, '.R', (-28, -14, 20), (-.8, -.5, -.3), 8)
    poles(p, el=(30, 10, 60), er=(-30, 10, 60))
    limb(p, '.L', (16, 25, 40), (.6, .8, .3), (0, -.3, 1))
    limb(p, '.R', (-10, 30, 26), (-.4, .9, 0), (0, 0, -1))
    poles(p, kl=(26, 10, 4), kr=(-20, 4, 0))
    whip(p, 105, 95, 20, (.4, .1), puff=1.45)


def slammed(p):
    body(p, 104, -16, 0, (0, 2, 13), (-10, -6, -20), (-12, -6, -18), (-30, 0, -34), (0, 0, -30), (64, 50))
    p.turn('root', z=-225)
    paw(p, '.L', (27, -14, 7), (.9, -.3, .2), 8)
    paw(p, '.R', (-20, -24, 5), (-.5, -.9, .1), 8)
    poles(p, el=(28, 10, 40), er=(-34, 0, 40))
    limb(p, '.L', (13, 24, 30), (.3, .3, 1), (0, -1, .2))
    limb(p, '.R', (-8, 29, 20), (-.2, .7, .7), (0, -.7, .5))
    poles(p, kl=(20, 30, 0), kr=(-14, 30, -10))
    whip(p, -70, -5, -20, (.5, .1), puff=1.35)


def heap(p, up=0):
    body(p, 88, 74, 0, (2, 5, 8.5 + up), (12, 0, 34), (10, 0, 36), (-30, -26, -50), (-6, -10, -44), (34, 56))
    p.turn('root', z=-262 + up * 2)
    paw(p, '.L', (25, -27, 3.4 + up), (.9, -.4, 0), 18)
    paw(p, '.R', (-17, -15, 3.4 + up), (.2, -1, 0), 40)
    poles(p, el=(34, -4, 26), er=(-34, -24, 20))
    limb(p, '.L', (-21, 13, 4 + up * 1.4), (-.7, .7, -.1), (-1, -.4, .2))
    limb(p, '.R', (2, 30, 5 + up * 2.4), (.1, 1, .1), (-1, .1, .3))
    poles(p, kl=(-44, -6, 6), kr=(-40, 4, 26))
    whip(p, 10, -110, 30, (-.1, .04 * up), (0, 0, 1))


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
        paw(p, '.L', (10, -25, 54), (-.1, -.9, .3), 44)
        paw(p, '.R', (-13, -18, 49), (.35, -.8, .3), 60)
        poles(p, el=(28, -4, 26), er=(-32, 6, 28))
    return pose


STRIKES = [
    jab_coil, framed(jab_hit, grow=('hand.L', 1.8)),
    cross_coil, framed(cross_hit, grow=('hand.R', 1.95)), framed(cross_through, grow=('hand.R', 1.6)),
    spin_load, spin_chamber, framed(kick_open, (0, -3), ('foot.L', 1.3)), framed(kick_hit, (0, -5.5), ('foot.L', 1.6)), framed(kick_through, (0, -3), ('foot.L', 1.35)), perch,
]
REACTIONS = [
    snapped, rattled, whipped, reeling, framed(folded, (15, 0)),
    framed(launched, (-4, -10)), framed(corkscrew, (0, -8)), framed(slammed, (-2, -4)), framed(lambda p: heap(p, 6), (-7, -3)), framed(heap, (-8, -2)),
]
GUARD = [unarmed(fn) for fn in LIVING]
