from rig import V, curl
from moves import LIVING, poles
from melee import core, legs


def swing_from(p, at, toward, l=None, r=None):
    at, bat = V(*at), V(*toward).normalized()
    p.place('gun', at, bat, (0, 0, 1) if abs(bat.z) < .9 else (0, 1, 0))
    for s, side, along, slot in (('.L', 1, l, -2.3), ('.R', -1, r, 2.3)):
        point = at + bat * slot
        reach = V(*along) if along else point - V(9.5 * side, 0, 56)
        reach = (reach - bat * reach.dot(bat)).normalized()
        back = bat.cross(reach) * side
        p.place('hand_ik' + s, point - reach * 4.2 + back * 1.6, reach, back)
        curl(p, s, 78, 92, -26)


def load(p):
    core(p, 2, -64, (-2, 4, -6), nod=6, ear=(-8, -14, 10), wag=(4, 24))
    swing_from(p, (-18, 0, 60), (-.12, .85, .5))
    poles(p, el=(18, -24, 38), er=(-38, 14, 42))
    legs(p, (8, -7, 3, -12, 0), (10, 10, 0, 0, 56), kl=(2, -36, 24))


def launch(p):
    core(p, 20, -42, (0, -2, -8), nod=4, ear=(-4, -24, 8), wag=(0, 30))
    swing_from(p, (-14, -14, 53), (-.75, .62, .25))
    poles(p, el=(20, -28, 34), er=(-36, 8, 28))
    legs(p, (9, -18, 0, -6, 16), (9, 11, 0, 18, 42), kl=(12, -40, 18))


def whip(p):
    core(p, 28, 14, (0, -6, -8), nod=2, ear=(8, 26, -6), wag=(-8, 4))
    swing_from(p, (-8, -23, 50), (-.93, -.35, .04))
    poles(p, el=(30, -20, 32), er=(-30, 0, 26))
    legs(p, (9, -19, 0, 0, 22), (7, 10, 0, 34, 12), kl=(14, -40, 18))


def contact(p):
    core(p, 32, 50, (0, -8, -8), nod=0, ear=(8, 40, -8), wag=(-12, 28))
    swing_from(p, (1, -27, 49), (-.16, -1, .02))
    poles(p, el=(34, -10, 34), er=(-30, -8, 28))
    legs(p, (9, -19, 0, 0, 32), (6, 9, 1, 44, -10), kl=(16, -40, 18), kr=(-4, -28, 12))


def through(p):
    core(p, 26, 80, (1, -7, -8), nod=4, look=-6, ear=(0, 18, 12), wag=(0, -26))
    swing_from(p, (14, -21, 53), (.95, -.3, .12))
    poles(p, el=(38, 4, 36), er=(-10, -36, 30))
    legs(p, (9, -18, 0, 0, 44), (4, 5, 1, 40, -22), kl=(22, -36, 18), kr=(2, -28, 12))


def wrap(p):
    core(p, 10, 80, (1, -4, -4), nod=4, look=-10, ear=(-10, -10, 16), wag=(6, -30))
    swing_from(p, (16, -9, 59), (.45, .75, .45))
    poles(p, el=(38, 14, 46), er=(2, -36, 38))
    legs(p, (9, -16, 0, 0, 40), (3, 3, 1, 36, -26), kl=(20, -36, 18), kr=(2, -28, 12))


def ready(fn):
    def pose(p):
        fn(p)
        swing_from(p, (-10.5, -15, 58), (-0.62, 0.42, 0.66))
        poles(p, el=(20, -26, 34), er=(-38, 8, 34))
    return pose


SWING = [load, launch, whip, contact, through, wrap]
READY = [ready(fn) for fn in LIVING]
