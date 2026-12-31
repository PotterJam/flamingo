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
    core(p, 2, -68, (-3, 5, -8), roll=12, neck=-6, nod=8, crest=8)
    swing_from(p, (-17, 1, 59), (-.12, .85, .5))
    poles(p, el=(16, -22, 38), er=(-36, 14, 42))
    legs(p, (8, -7, 6, -16, 6), (10, 12, .8, 0, 60), kl=(2, -36, 28))
    tail(p, 34, 28)


def launch(p):
    core(p, 20, -44, (0, -2, -11), roll=6, neck=-4, nod=4, crest=10)
    swing_from(p, (-13, -13, 52), (-.75, .62, .25))
    poles(p, el=(18, -26, 34), er=(-34, 10, 28))
    legs(p, (9, -22, 0, -6, 24), (10, 12, .8, 18, 46), kl=(14, -42, 20))
    tail(p, 26, 20)


def whip(p):
    core(p, 30, 14, (0, -7, -11), roll=-4, neck=6, nod=0, crest=-16)
    swing_from(p, (-8, -22, 49), (-.93, -.35, .04))
    poles(p, el=(28, -20, 32), er=(-28, 2, 24))
    legs(p, (10, -23, 0, 0, 28), (8, 11, 3, 36, 16), kl=(16, -42, 20))
    tail(p, 8, -8)


def contact(p):
    core(p, 34, 54, (0, -9, -11), roll=-10, neck=10, nod=-4, crest=-26)
    swing_from(p, (1, -26, 48), (-.16, -1, .02))
    poles(p, el=(32, -10, 32), er=(-28, -8, 26))
    legs(p, (10, -23, 0, 0, 34), (7, 10, 5.5, 44, -4), kl=(18, -42, 20), kr=(-6, -26, 14))
    tail(p, 4, -26)


def through(p):
    core(p, 28, 90, (2, -7, -12), roll=-16, neck=4, nod=4, look=-4, crest=-10)
    swing_from(p, (13, -20, 50), (.95, -.3, .12))
    poles(p, el=(36, 4, 34), er=(-8, -34, 28))
    legs(p, (10, -21, 0, 0, 48), (5, 6, 5.5, 40, -16), kl=(24, -36, 20), kr=(4, -26, 14))
    tail(p, 22, -34)


def wrap(p):
    core(p, 12, 88, (3, -4, -8), roll=-12, neck=-6, nod=8, look=-10, crest=6)
    swing_from(p, (16, -8, 57), (.45, .75, .45))
    poles(p, el=(36, 14, 44), er=(4, -34, 36))
    legs(p, (10, -18, 0, 0, 44), (5, 5, 4, 30, -20), kl=(22, -36, 20), kr=(4, -26, 14))
    tail(p, 32, -18)


def ready(fn):
    def pose(p):
        fn(p)
        swing_from(p, (-10, -14, 57), (-0.62, 0.42, 0.66))
        poles(p, el=(20, -24, 32), er=(-36, 8, 32))
    return pose


SWING = [load, launch, whip, contact, through, wrap]
READY = [ready(fn) for fn in LIVING]
