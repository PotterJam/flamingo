from base import *
from jacket import shell, ARMS
from head import head, tuft
from ears import ear, FRINGE, FACE, EARS

SOAKED, FRESH = 16, 17
DOWN = (0, 0, -1)


def ragged(x, y, r, seed, k=.34):
    a = np.arctan2(y, x); edge = 1 + k * (np.abs(np.mod(a * 1.43 + seed, 1) - .5) * 2 - .5) + k * .7 * (np.abs(np.mod(a * 2.55 - seed * 1.7, 1) - .5) * 2 - .5)
    return (np.hypot(x, y) / edge - r) * .7
def shards(x, y, r, seed):
    a = np.arctan2(y, x) / (2 * np.pi); spike = lambda n, o: np.abs(np.mod(a * n + o, 1) - .5) * 2
    return (np.hypot(x, y) - r * (.5 + .75 * spike(5, seed) ** 1.6 + .35 * spike(3, seed * 2.3) ** 2)) * .55
def tear(name, start, r, seed, bones=ARMS, stretch=1.25):
    d = Decal(shell, start, DOWN, UP_ARM * A(np.sign(start[0]), 1, 1)); part(name, lambda p: d(p, lambda x, y: shards(x, y / stretch, r, seed), .34, deep=3), *d.bounds(r * 2.1), COLLAR, bones, .1, faces=1300)
def patch(name, f, start, direction, r, mat, bones, lift, seed, stretch=1.):
    d = Decal(f, start, direction, (0, 1, 0)); part(name, lambda p: d(p, lambda x, y: ragged(x, y / stretch, r, seed), lift, deep=3), *d.bounds(r * max(1, stretch) * 1.7 + .6), mat, bones, .11, faces=1100)


tear('Wound forearm lining', (-20.6, -.4, 62), 2.7, .2)
patch('Wound forearm soaked', shell, (-20.5, -.5, 62), DOWN, 1.15, SOAKED, ARMS, .46, .2, 1.2)
patch('Wound forearm fresh', shell, (-20.4, -.6, 62), DOWN, .55, FRESH, ARMS, .58, .4, 1.4)
tear('Wound shoulder lining', (-11.4, -.6, 66), 2.6, .65)
patch('Wound shoulder soaked', shell, (-11.3, -.6, 66), DOWN, 1.0, SOAKED, ARMS, .46, .7)
tear('Grave sleeve lining', (18.6, -.6, 62), 2.9, .45)
patch('Grave sleeve soaked', shell, (18.5, -.6, 62), DOWN, 1.3, SOAKED, ARMS, .46, .3, 1.3)
patch('Grave sleeve fresh', shell, (18.5, -.8, 62), DOWN, .65, FRESH, ARMS, .58, .6, 1.4)
tear('Grave shoulder lining', (11.6, .4, 66), 2.5, .1)
patch('Grave shoulder soaked', shell, (-8.6, 2.2, 66), DOWN, 2.2, SOAKED, ARMS, .3, .5)
patch('Grave shoulder fresh', shell, (-8.6, 2.0, 66), DOWN, 1.0, FRESH, ARMS, .5, .1, 1.5)

flip = lambda p: p * np.array([-1, 1, 1], np.float32)
right_ear = lambda p: ear(flip(p))
patch('Wound ear soaked', right_ear, (-13.0, 4.2, 76), DOWN, 1.5, SOAKED, EARS, .16, .3, 1.3)
patch('Grave ear fresh', right_ear, (-12.4, .2, 78), DOWN, 1.4, SOAKED, EARS, .2, .75, 1.3)

TILT = unit((.42, 1, -.12)); LOW = unit(np.cross(TILT, (0, 0, 1)))
wrap = lambda p: (p - A(0, 1.2, 73.4)) @ TILT
def dressing(p): return smax(smax(head(p) - .34 - .1 * bump(wrap(p) + .1, .12), np.abs(wrap(p)) - 1.25, .12), smax(-(head(p) + .3), 64.4 - p[:, 2], .1), .1)
part('Grave dressing', dressing, (-7.5, -7, 63.8), (7.5, 9, 76.5), PORCELAIN, ['head'], .12, faces=2600)
patch('Grave dressing blood', lambda p: dressing(p) - .02, (-1.9, 2.0, 82), DOWN, .95, FRESH, ['head'], .16, .4, 1.2)

def exit_wound(name, x, z, r, mat, lift, seed, stretch=1.):
    d = Decal(shell, (x, 16, z), (0, -1, 0), (0, 0, 1)); part('Shot ' + name, lambda p: d(p, lambda x, y: ragged(x, y / stretch, r, seed), lift, deep=3), *d.bounds(r * max(1, stretch) * 1.7 + .6), mat, ['chest', 'spine'], .14, faces=1500)


exit_wound('back soaked', 1.2, 50.5, 4.1, SOAKED, .24, .35, 1.25)
exit_wound('back run', -3.4, 46, 1.7, SOAKED, .26, .8, 2.1)
exit_wound('back fresh', 1.4, 51.4, 2.3, FRESH, .4, .15, 1.2)
exit_wound('back skin', 1.5, 51.6, 1.0, LEATHER, .55, .6)
exit_wound('back fleck', 5.4, 44.4, .8, FRESH, .28, .45, 1.6)
