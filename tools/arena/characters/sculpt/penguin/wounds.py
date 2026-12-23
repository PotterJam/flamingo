from base import *
from jacket import shell, collar, ARMS
from head import GOG, mask, GB, curve2, HEAD
import crest

SOAKED, FRESH = 16, 17


def ragged(x, y, r, seed, k=.34):
    a = np.arctan2(y, x); edge = 1 + k * (np.abs(np.mod(a * 1.43 + seed, 1) - .5) * 2 - .5) + k * .7 * (np.abs(np.mod(a * 2.55 - seed * 1.7, 1) - .5) * 2 - .5)
    return (np.hypot(x, y) / edge - r) * .7
def patch(name, f, start, direction, r, mat, bones, lift, seed, stretch=1., up=(0, 1, 0)):
    d = Decal(f, start, direction, up); part(name, lambda p: d(p, lambda x, y: ragged(x, y / stretch, r, seed), lift, deep=3), *d.bounds(r * max(1, stretch) * 1.7 + .6), mat, bones, .12, faces=1100)


def down(name, spot, r, seed):
    d = Decal(shell, spot, DOWN, (0, 1, 0)); rng = np.random.default_rng(seed); tufts = [(rng.uniform(-.8, .8) * r, rng.uniform(-.8, .8) * r, rng.uniform(.3, .55) * r) for _ in range(7)]
    def f(p):
        x, y, n = d.local(p); return union(.25, *[np.sqrt((x - a) ** 2 + (y - b) ** 2 + ((n - .3) * 1.1) ** 2) - s for a, b, s in tufts])
    part(name, f, *d.bounds(r * 1.8 + .6), PORCELAIN, ARMS, .13, faces=1200)
DOWN = (0, 0, -1)
patch('Wound sleeve soaked', shell, (-17, -.8, 64), DOWN, 2.5, SOAKED, ARMS, .2, .2, 1.1)
down('Wound sleeve padding', (-17.2, -1.0, 64), 1.7, 3)
patch('Wound sleeve fresh', shell, (-15.8, .9, 64), DOWN, .9, FRESH, ARMS, .5, .4, 1.6)
patch('Grave shoulder soaked', shell, (-14, 1.2, 68), DOWN, 3.7, SOAKED, ARMS, .5, .5)
down('Grave shoulder padding', (-14.4, .4, 68), 2.3, 8)
patch('Grave shoulder fresh', shell, (-13, 2.6, 68), DOWN, 1.3, FRESH, ARMS, .7, .1, 1.7)
patch('Grave left sleeve', shell, (17.2, -.4, 64), DOWN, 1.8, SOAKED, ARMS, .22, .3, 1.5)
patch('Grave collar', collar, (-9.6, 6.6, 74), DOWN, 2.4, SOAKED, ['chest'], .16, .7, 1.4)
def crack(x, y):
    rays = [[(-3.4, .3), (-4.0, 1.3), (-3.8, 2.6)], [(-3.4, .3), (-2.2, .8), (-1.4, 2.1)], [(-3.4, .3), (-2.3, -.3), (-.6, -.2), (.4, .5)], [(-3.4, .3), (-3.0, -.9), (-3.4, -2)], [(-3.4, .3), (-4.6, 0), (-5.8, .3)], [(-2.2, .8), (-2.3, -.3)], [(-4.0, 1.3), (-4.6, 0)]]
    return np.maximum(np.min([curve2(x, y, r, [.2, .13, .03], 8) for r in rays], 0), mask(x, y, .85))
part('Wound lens crack', lambda p: GOG(p, crack, 1.46, sink=-.9, soft=.03, deep=6), *GB, INDIGO, HEAD, .09, faces=1800)
part('Grave lens hole', lambda p: GOG(p, lambda x, y: np.maximum(ragged(x + 3.6, y - .3, 1.35, .3, .6), mask(x, y, .85)), 1.5, sink=-.9, soft=.03, deep=6), *GB, INDIGO, HEAD, .09, faces=900)
from head import head
patch('Grave brow blood', head, (-4.4, -14, 70), (.3, 1, -.05), 1.6, SOAKED, HEAD, .3, .4, 1.9, (0, 0, 1))
patch('Grave crown blood', head, (-3.4, .6, 90), DOWN, 2.0, SOAKED, HEAD, .3, .9, 1.4)


def exit_wound(name, x, z, r, mat, lift, seed, stretch=1.):
    from pack import pack
    base = lambda p: np.minimum(shell(p), pack(p))
    d = Decal(base, (x, 18, z), (0, -1, 0), (0, 0, 1)); part('Shot ' + name, lambda p: d(p, lambda x, y: ragged(x, y / stretch, r, seed), lift, deep=3), *d.bounds(r * max(1, stretch) * 1.7 + .6), mat, ['chest', 'spine'], .15, faces=1500)


exit_wound('back soaked', 1.0, 48.5, 3.7, SOAKED, .36, .35, 1.2)
exit_wound('back run', -3.2, 44.4, 1.7, SOAKED, .38, .8, 2.0)
exit_wound('back fresh', 1.2, 49.2, 2.2, FRESH, .52, .15, 1.2)
exit_wound('back skin', 1.3, 49.4, 1.0, INDIGO, .66, .6)
