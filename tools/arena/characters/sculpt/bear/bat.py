from rig import V, curl
from moves import LIVING, poles
from melee import core, legs


def swing_from(p, at, toward, l=None, r=None):
    at, bat = V(*at), V(*toward).normalized()
    p.place('gun', at, bat, (0, 0, 1) if abs(bat.z) < .9 else (0, 1, 0))
    for s, side, along, slot in (('.L', 1, l, -2.5), ('.R', -1, r, 2.5)):
        point = at + bat * slot
        reach = V(*along) if along else point - V(9.5 * side, 0, 56)
        reach = (reach - bat * reach.dot(bat)).normalized()
        back = bat.cross(reach) * side
        p.place('hand_ik' + s, point - reach * 4.4 + back * 1.9, reach, back)
        curl(p, s, 80, 92, -24)


def load(p):
    core(p, 4, -70, (-2, 5, -9), roll=8, nod=4, drag=(10, 10, 6))
    swing_from(p, (-18, -7, 56), (-.12, .85, .5))
    poles(p, el=(16, -30, 32), er=(-46, 12, 38))
    legs(p, (9, -7, 3, -12, 0), (12, 12, 0, 0, 56), kl=(2, -36, 24))


def launch(p):
    core(p, 20, -46, (0, -1, -11), roll=6, nod=2, drag=(14, 12, 7))
    swing_from(p, (-13, -17, 50), (-.75, .62, .25))
    poles(p, el=(20, -34, 28), er=(-44, 6, 24))
    legs(p, (11, -20, 0, -6, 16), (11, 12, 0, 16, 42), kl=(12, -40, 18))


def whip(p):
    core(p, 30, 2, (0, -5, -11), roll=-4, nod=0, drag=(-14, -8, -5))
    swing_from(p, (-6.5, -24.5, 48), (-.93, -.35, .04))
    poles(p, el=(34, -24, 28), er=(-38, 0, 22))
    legs(p, (11, -21, 0, 0, 22), (9, 11, 0, 30, 14), kl=(15, -40, 18))


def contact(p):
    core(p, 34, 42, (0, -7, -11), roll=-8, nod=0, drag=(-20, -12, -8))
    swing_from(p, (2, -29, 47), (-.16, -1, .02))
    poles(p, el=(40, -10, 28), er=(-34, -10, 24))
    legs(p, (11, -21, 0, 0, 32), (8, 11, 1, 40, -8), kl=(17, -40, 18), kr=(-8, -26, 12))


def through(p):
    core(p, 28, 78, (1, -6, -11), roll=-10, nod=2, look=-6, drag=(-10, -8, 5))
    swing_from(p, (13.5, -23.5, 49), (.95, -.3, .12))
    poles(p, el=(46, 4, 32), er=(-14, -38, 26))
    legs(p, (11, -20, 0, 0, 44), (6, 6, 1, 38, -20), kl=(24, -36, 18), kr=(0, -26, 12))


def wrap(p):
    core(p, 14, 78, (1, -3, -7), roll=-4, nod=4, look=-10, drag=(8, 6, 6))
    swing_from(p, (16.5, -12.5, 55), (.45, .75, .45))
    poles(p, el=(46, 12, 40), er=(-2, -40, 34))
    legs(p, (11, -18, 0, 0, 40), (5, 4, 1, 32, -24), kl=(22, -36, 18), kr=(2, -26, 12))


def ready(fn):
    def pose(p):
        fn(p)
        swing_from(p, (-11, -19, 53), (-0.62, 0.42, 0.66))
        poles(p, el=(24, -30, 28), er=(-44, 6, 28))
    return pose


SWING = [load, launch, whip, contact, through, wrap]
READY = [ready(fn) for fn in LIVING]
