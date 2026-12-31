from rig import V, curl
from moves import LIVING, poles
from melee import core, legs, whip


def swing_from(p, at, toward, l=None, r=None):
    at, bat = V(*at), V(*toward).normalized()
    p.place('gun', at, bat, (0, 0, 1) if abs(bat.z) < .9 else (0, 1, 0))
    for s, side, along, slot in (('.L', 1, l, -2.1), ('.R', -1, r, 2.1)):
        point = at + bat * slot
        reach = V(*along) if along else point - V(9.5 * side, 0, 56)
        reach = (reach - bat * reach.dot(bat)).normalized()
        back = bat.cross(reach) * side
        p.place('hand_ik' + s, point - reach * 4.4 + back * 1.4, reach, back)
        curl(p, s, 84, 94, -26)


def load(p):
    core(p, 12, -70, (-2, 5, -12), nod=6, ear=(52, 26))
    swing_from(p, (-17, 0, 57), (-.12, .85, .5))
    poles(p, el=(16, -22, 36), er=(-34, 14, 42))
    legs(p, (5, -9, 3, -14, -6), (9, 14, 0, 6, 60), kl=(-2, -36, 26))
    whip(p, 30, 80, 20, (-.1, .3))


def launch(p):
    core(p, 26, -46, (0, -2, -14), nod=4, ear=(58, 18))
    swing_from(p, (-13, -14, 50), (-.75, .62, .25))
    poles(p, el=(18, -26, 32), er=(-32, 10, 26))
    legs(p, (7, -24, 0, -8, 14), (8, 14, 0, 26, 40), kl=(8, -42, 18))
    whip(p, 50, 60, 10, (-.1, .2))


def drive(p):
    core(p, 32, 14, (0, -7, -13), nod=2, ear=(60, 12))
    swing_from(p, (-8, -23, 47), (-.93, -.35, .04))
    poles(p, el=(26, -20, 32), er=(-26, 2, 24))
    legs(p, (8, -25, 0, 0, 20), (6, 13, 0, 40, 10), kl=(12, -42, 18))
    whip(p, 20, -30, -10, (.1, .3))


def contact(p):
    core(p, 34, 54, (0, -9, -12), nod=2, ear=(60, 10))
    swing_from(p, (1, -26.5, 46), (-.16, -1, .02))
    poles(p, el=(30, -10, 32), er=(-26, -8, 26))
    legs(p, (8, -25, 0, 0, 30), (5, 12, 1, 52, -14), kl=(14, -42, 18), kr=(-4, -26, 14))
    whip(p, -20, -80, -20, (.1, .4))


def through(p):
    core(p, 30, 88, (1, -8, -12), nod=4, look=-6, ear=(46, 20))
    swing_from(p, (13, -21, 50), (.95, -.3, .12))
    poles(p, el=(34, 4, 36), er=(-8, -34, 28))
    legs(p, (8, -23, 0, 0, 44), (3, 6, 1, 46, -26), kl=(20, -36, 20), kr=(6, -26, 14))
    whip(p, -40, -130, 0, (.1, .3))


def wrap(p):
    core(p, 16, 86, (1, -4, -8), nod=4, look=-10, ear=(32, 24))
    swing_from(p, (15, -8, 58), (.45, .75, .45))
    poles(p, el=(34, 14, 46), er=(4, -34, 38))
    legs(p, (8, -20, 0, 0, 40), (2, 4, 1, 40, -30), kl=(18, -36, 20), kr=(6, -26, 14))
    whip(p, -60, -90, 40, (0, .4))


def ready(fn):
    def pose(p):
        fn(p)
        swing_from(p, (-10, -13, 58), (-0.62, 0.42, 0.66))
        poles(p, el=(18, -24, 34), er=(-34, 8, 34))
    return pose


SWING = [load, launch, drive, contact, through, wrap]
READY = [ready(fn) for fn in LIVING]
