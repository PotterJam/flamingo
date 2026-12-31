from rig import V, curl
from moves import LIVING, poles
from melee import core, legs, strap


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
    core(p, 8, -66, (-3, 5, -17), nod=6, wince=.5)
    swing_from(p, (-18, -1, 49), (-.12, .85, .5))
    poles(p, el=(18, -26, 32), er=(-40, 12, 36))
    legs(p, (11, -9, 2, -10, 14), (14, 12, 0, 6, 60), kl=(22, -36, 22))
    strap(p, (.3, .8, -.4), (.5, .7, -.5), (.4, .6, -.7))


def launch(p):
    core(p, 24, -42, (0, -2, -17), nod=4, wince=.3)
    swing_from(p, (-14, -15, 44), (-.75, .62, .25))
    poles(p, el=(20, -28, 28), er=(-38, 8, 22))
    legs(p, (12, -21, 0, -6, 28), (13, 13, 0, 22, 50), kl=(30, -40, 20))
    strap(p, (.3, 1, .1), (.5, 1, 0), (.4, .9, -.2))


def whip(p):
    core(p, 30, 14, (0, -7, -13), nod=2)
    swing_from(p, (-8, -23, 46), (-.93, -.35, .04))
    poles(p, el=(32, -20, 30), er=(-32, 0, 24))
    legs(p, (12, -22, 0, 0, 30), (10, 16, 1, 42, 20), kl=(32, -40, 20))
    strap(p, (-.3, 1, .3), (-.2, 1, .3), (0, 1, .2))


def contact(p):
    core(p, 32, 54, (1, -8, -9), nod=2)
    swing_from(p, (1, -27, 49), (-.16, -1, .02))
    poles(p, el=(36, -10, 34), er=(-30, -8, 28))
    legs(p, (12, -22, 0, 0, 34), (7, 18, 2, 52, 0), kl=(34, -40, 20), kr=(-14, -24, 14))
    strap(p, (-.5, 1, .3), (-.7, .8, .3), (-.5, .8, .1))


def through(p):
    core(p, 28, 84, (1, -8, -12), nod=4, look=-6, wince=.4)
    swing_from(p, (14, -21, 49), (.95, -.3, .12))
    poles(p, el=(40, 4, 34), er=(-10, -36, 26))
    legs(p, (12, -20, 0, 0, 46), (4, 12, 2, 46, -14), kl=(34, -34, 20), kr=(4, -26, 14))
    strap(p, (-1, .6, .3), (-1, .2, .3), (-1, 0, .1))


def wrap(p):
    core(p, 14, 82, (1, -4, -14), nod=5, look=-10, wince=.3)
    swing_from(p, (16, -10, 50), (.45, .75, .45))
    poles(p, el=(40, 12, 38), er=(2, -36, 32))
    legs(p, (12, -18, 0, 0, 42), (5, 8, 1, 38, -18), kl=(34, -34, 20), kr=(2, -26, 14))
    strap(p, (-.9, .3, .1), (-1, -.3, .1), (-.7, -.7, 0))


def ready(fn):
    def pose(p):
        fn(p)
        swing_from(p, (-11, -15, 51), (-0.62, 0.42, 0.66))
        poles(p, el=(24, -26, 30), er=(-40, 6, 30))
    return pose


SWING = [load, launch, whip, contact, through, wrap]
READY = [ready(fn) for fn in LIVING]
