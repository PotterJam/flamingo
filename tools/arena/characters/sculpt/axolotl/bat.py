from rig import V, curl
from moves import LIVING, poles
from melee import core, legs, wake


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
    core(p, 8, -70, (-2, 5, -9), nod=6, frill=(-10, -4, -8, -12))
    swing_from(p, (-17, 0, 59), (-.12, .85, .5))
    poles(p, el=(16, -22, 38), er=(-34, 14, 42))
    legs(p, (6, -8, 4, -14, -4), (9, 13, 0, 0, 60), kl=(-2, -36, 28))
    wake(p, -40, -18, .15)


def launch(p):
    core(p, 22, -44, (0, -2, -11), nod=4, frill=(-14, 2, -6, -20))
    swing_from(p, (-13, -13, 52), (-.75, .62, .25))
    poles(p, el=(18, -26, 34), er=(-32, 10, 28))
    legs(p, (8, -23, 0, -8, 16), (9, 13, 0, 22, 42), kl=(8, -42, 20))
    wake(p, -52, -8, .2)


def whip(p):
    core(p, 30, 14, (0, -7, -11), nod=2, frill=(30, 4, 4, -26))
    swing_from(p, (-8, -22, 49), (-.93, -.35, .04))
    poles(p, el=(26, -20, 32), er=(-26, 2, 24))
    legs(p, (9, -24, 0, 0, 22), (7, 12, 0, 38, 12), kl=(12, -42, 20))
    wake(p, -20, 14, .25)


def contact(p):
    core(p, 34, 52, (0, -9, -11), nod=0, frill=(48, 6, 0, -14))
    swing_from(p, (1, -26, 48), (-.16, -1, .02))
    poles(p, el=(30, -10, 34), er=(-26, -8, 28))
    legs(p, (9, -24, 0, 0, 30), (6, 11, 1, 50, -12), kl=(14, -42, 20), kr=(-4, -26, 14))
    wake(p, 10, 14, .3)


def through(p):
    core(p, 28, 86, (1, -8, -11), nod=4, look=-6, frill=(20, 10, 14, -20))
    swing_from(p, (13, -20, 51), (.95, -.3, .12))
    poles(p, el=(34, 4, 36), er=(-8, -34, 28))
    legs(p, (9, -22, 0, 0, 44), (3, 6, 1, 46, -26), kl=(20, -36, 20), kr=(6, -26, 14))
    wake(p, 44, 16, .25)


def wrap(p):
    core(p, 14, 84, (1, -4, -7), nod=4, look=-10, frill=(-6, -2, -8, 18))
    swing_from(p, (15, -8, 58), (.45, .75, .45))
    poles(p, el=(34, 14, 46), er=(4, -34, 38))
    legs(p, (9, -20, 0, 0, 40), (2, 4, 1, 40, -30), kl=(18, -36, 20), kr=(6, -26, 14))
    wake(p, 60, -20, .2)


def ready(fn):
    def pose(p):
        fn(p)
        swing_from(p, (-10, -13, 58), (-0.62, 0.42, 0.66))
        poles(p, el=(18, -24, 34), er=(-34, 8, 34))
    return pose


SWING = [load, launch, whip, contact, through, wrap]
READY = [ready(fn) for fn in LIVING]
