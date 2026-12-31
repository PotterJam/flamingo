from rig import V, curl
from moves import LIVING, poles
from melee import core, legs, ribbon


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
    core(p, 4, -62, (-2, 5, -7), roll=6, nod=6, crest=6)
    swing_from(p, (-18, 0, 59), (-.12, .85, .5))
    poles(p, el=(18, -24, 38), er=(-38, 14, 42))
    legs(p, (7, -7, 4, -14, 4), (10, 11, 0, 0, 58), kl=(0, -36, 28))
    ribbon(p, (.3, .9, -.3), (.5, .8, -.4), (.4, .7, -.6))


def launch(p):
    core(p, 18, -40, (0, -2, -9), roll=4, nod=4, crest=-12)
    swing_from(p, (-14, -11, 52), (-.75, .62, .25))
    poles(p, el=(20, -28, 34), er=(-36, 8, 28))
    legs(p, (8, -20, 0, -8, 18), (9, 12, 0, 20, 42), kl=(10, -42, 20))
    ribbon(p, (.2, 1, .1), (.4, 1, 0), (.4, .9, -.2))


def whip(p):
    core(p, 24, 14, (0, -5, -9), nod=2, crest=-24)
    swing_from(p, (-8, -18.5, 49), (-.93, -.35, .04))
    poles(p, el=(30, -20, 32), er=(-30, 0, 26))
    legs(p, (9, -20, 0, 0, 24), (7, 11, 0, 36, 12), kl=(13, -42, 20))
    ribbon(p, (-.3, 1, .3), (-.2, 1, .3), (0, 1, .2))


def contact(p):
    core(p, 28, 50, (0, -7, -9), roll=-6, nod=2, crest=-30)
    swing_from(p, (1, -22.5, 48), (-.16, -1, .02))
    poles(p, el=(34, -10, 34), er=(-30, -8, 28))
    legs(p, (9, -20, 0, 0, 32), (6, 11, 1, 46, -8), kl=(15, -42, 20), kr=(-4, -26, 14))
    ribbon(p, (-.6, 1, .3), (-.8, .8, .3), (-.6, .8, .2), (-.2, 1, 0))


def through(p):
    core(p, 24, 80, (1, -6, -9), roll=-8, nod=4, look=-6, crest=-16)
    swing_from(p, (13, -17, 52), (.95, -.3, .12))
    poles(p, el=(38, 4, 36), er=(-10, -36, 30))
    legs(p, (9, -19, 0, 0, 44), (4, 6, 1, 42, -20), kl=(20, -36, 20), kr=(4, -26, 14))
    ribbon(p, (-1, .6, .3), (-1, .2, .3), (-1, 0, .1))


def wrap(p):
    core(p, 10, 80, (1, -3, -5), roll=-4, nod=4, look=-10, crest=0)
    swing_from(p, (16, -7, 58), (.45, .75, .45))
    poles(p, el=(38, 14, 46), er=(2, -36, 38))
    legs(p, (9, -17, 0, 0, 40), (3, 4, 1, 36, -24), kl=(18, -36, 20), kr=(4, -26, 14))
    ribbon(p, (-.9, .3, .1), (-1, -.3, .1), (-.7, -.7, 0))


def ready(fn):
    def pose(p):
        fn(p)
        swing_from(p, (-10.5, -12, 57), (-0.62, 0.42, 0.66))
        poles(p, el=(20, -26, 32), er=(-38, 6, 32))
    return pose


SWING = [load, launch, whip, contact, through, wrap]
READY = [ready(fn) for fn in LIVING]
