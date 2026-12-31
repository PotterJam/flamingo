from rig import V, curl
from moves import LIVING, poles
from melee import core, legs, tail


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
    core(p, 6, -70, (-2, 5, -8), nod=6, crest=8)
    swing_from(p, (-17, 1, 61), (-.12, .85, .5))
    poles(p, el=(16, -22, 40), er=(-34, 14, 44))
    legs(p, (5, -8, 4, -14, -6), (9, 13, 0, 0, 60), kl=(-2, -36, 28))
    tail(p, (.3, .9, -.3), (.5, .8, -.4), (.4, .7, -.6))


def launch(p):
    core(p, 20, -44, (0, -2, -10), nod=4, crest=-14)
    swing_from(p, (-13, -12, 54), (-.75, .62, .25))
    poles(p, el=(18, -26, 36), er=(-32, 10, 30))
    legs(p, (7, -23, 0, -8, 14), (8, 13, 0, 22, 40), kl=(8, -42, 20))
    tail(p, (.2, 1, .1), (.4, 1, 0), (.4, .9, -.2))


def whip(p):
    core(p, 28, 14, (0, -6, -10), nod=2, crest=-24)
    swing_from(p, (-8, -21, 50), (-.93, -.35, .04))
    poles(p, el=(26, -20, 34), er=(-26, 2, 26))
    legs(p, (8, -24, 0, 0, 20), (6, 12, 0, 38, 10), kl=(12, -42, 20))
    tail(p, (-.3, 1, .3), (-.2, 1, .3), (0, 1, .2))


def contact(p):
    core(p, 32, 52, (0, -8, -10), nod=2, crest=-30)
    swing_from(p, (1, -25, 48), (-.16, -1, .02))
    poles(p, el=(30, -10, 34), er=(-26, -8, 28))
    legs(p, (8, -24, 0, 0, 30), (5, 11, 1, 50, -14), kl=(14, -42, 20), kr=(-4, -26, 14))
    tail(p, (-.6, 1, .3), (-.8, .8, .3), (-.6, .8, .2), (-.2, 1, 0))


def through(p):
    core(p, 26, 84, (1, -7, -10), nod=4, look=-6, crest=-16)
    swing_from(p, (13, -19, 53), (.95, -.3, .12))
    poles(p, el=(34, 4, 38), er=(-8, -34, 30))
    legs(p, (8, -23, 0, 0, 44), (3, 6, 1, 46, -26), kl=(20, -36, 20), kr=(6, -26, 14))
    tail(p, (-1, .6, .3), (-1, .2, .3), (-1, 0, .1))


def wrap(p):
    core(p, 12, 84, (1, -4, -5), nod=4, look=-10, crest=0)
    swing_from(p, (15, -7, 60), (.45, .75, .45))
    poles(p, el=(34, 14, 48), er=(4, -34, 40))
    legs(p, (8, -20, 0, 0, 40), (2, 4, 1, 40, -30), kl=(18, -36, 20), kr=(6, -26, 14))
    tail(p, (-.9, .3, .1), (-1, -.3, .1), (-.7, -.7, 0))


def ready(fn):
    def pose(p):
        fn(p)
        swing_from(p, (-10, -13, 58), (-.62, .42, .66))
        poles(p, el=(18, -24, 34), er=(-34, 8, 34))
    return pose


SWING = [load, launch, whip, contact, through, wrap]
READY = [ready(fn) for fn in LIVING]
