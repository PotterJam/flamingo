from rig import V, curl
from moves import LIVING, poles
from melee import core, ears, legs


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
    core(p, 8, -68, (-2, 5, -11), nod=6)
    ears(p, 30, 8, 8, left=(0, 20, 0), right=(0, -20, 0))
    swing_from(p, (-17, 1, 60), (-.12, .85, .5))
    poles(p, el=(16, -22, 40), er=(-34, 14, 44))
    legs(p, (5, -8, 5, 10, -6), (9, 12, 0, 14, 56), kl=(-2, -36, 28))


def launch(p):
    core(p, 20, -44, (0, -2, -7), nod=4)
    ears(p, 40, 4, -6, left=(0, 30, 0), right=(0, -30, 0))
    swing_from(p, (-13, -12, 55), (-.75, .62, .25))
    poles(p, el=(18, -26, 36), er=(-32, 10, 30))
    legs(p, (7, -22, 3, 14, 14), (8, 13, 1, 44, 34), kl=(8, -42, 22))


def whip(p):
    core(p, 28, 14, (0, -6, -5), nod=2)
    ears(p, 16, 2, 10, left=(0, 44, 8), right=(0, -44, 8))
    swing_from(p, (-8, -21, 53), (-.93, -.35, .04))
    poles(p, el=(26, -20, 36), er=(-26, 2, 28))
    legs(p, (8, -23, 1, 6, 20), (6, 13, 4, 66, 8), kl=(12, -42, 22))


def contact(p):
    core(p, 32, 52, (0, -8, -6), nod=2)
    ears(p, -10, -4, 10, left=(4, 38, 6), right=(0, -20, 6))
    swing_from(p, (1, -25, 51), (-.16, -1, .02))
    poles(p, el=(30, -10, 36), er=(-26, -8, 30))
    legs(p, (8, -24, 0, 0, 30), (5, 13, 5, 72, -12), kl=(14, -42, 20), kr=(-4, -26, 14))


def through(p):
    core(p, 26, 84, (1, -7, -8), nod=4, look=-6)
    ears(p, 6, 6, 14, left=(0, 34, 10), right=(0, -34, 10))
    swing_from(p, (13, -19, 54), (.95, -.3, .12))
    poles(p, el=(34, 4, 38), er=(-8, -34, 30))
    legs(p, (8, -23, 0, 0, 44), (3, 7, 3, 58, -24), kl=(20, -36, 20), kr=(6, -26, 14))


def wrap(p):
    core(p, 12, 84, (1, -4, -6), nod=4, look=-10)
    ears(p, 24, 8, 6, left=(0, -16, 4), right=(0, 16, 4))
    swing_from(p, (15, -7, 60), (.45, .75, .45))
    poles(p, el=(34, 14, 48), er=(4, -34, 40))
    legs(p, (8, -20, 0, 0, 40), (2, 4, 2, 50, -28), kl=(18, -36, 20), kr=(6, -26, 14))


def ready(fn):
    def pose(p):
        fn(p)
        swing_from(p, (-10, -13, 58), (-0.62, 0.42, 0.66))
        poles(p, el=(18, -24, 34), er=(-34, 8, 34))
    return pose


SWING = [load, launch, whip, contact, through, wrap]
READY = [ready(fn) for fn in LIVING]
