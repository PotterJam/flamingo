from base import *
from jacket import shell, quilt, ARMS
from head import head, ear, HEAD, CORE
import fur

SOAKED, FRESH = 16, 17
DOWN = (0, 0, -1)


def ragged(x, y, r, seed, k=.34):
    a = np.arctan2(y, x); edge = 1 + k * (np.abs(np.mod(a * 1.43 + seed, 1) - .5) * 2 - .5) + k * .7 * (np.abs(np.mod(a * 2.55 - seed * 1.7, 1) - .5) * 2 - .5)
    return (np.hypot(x, y) / edge - r) * .7
def patch(name, f, start, direction, r, mat, bones, lift, seed, stretch=1., up=(0, 1, 0)):
    d = Decal(f, start, direction, up); part(name, lambda p: d(p, lambda x, y: ragged(x, y / stretch, r, seed), lift, deep=3), *d.bounds(r * max(1, stretch) * 1.7 + .6), mat, bones, .11, faces=1100)


patch('Wound sleeve soaked', shell, (-21.5, -1.0, 66), DOWN, 3.3, SOAKED, ARMS, .22, .2, 1.1)
patch('Wound sleeve fur', shell, (-21.7, -1.4, 66), DOWN, 2.0, FUR, ARMS, .36, .7)
patch('Wound sleeve fresh', shell, (-21.9, -1.0, 66), DOWN, 1.0, FRESH, ARMS, .5, .4, 1.6)
patch('Wound scalp soaked', head, (-3.4, -3.4, 86), DOWN, 1.25, SOAKED, HEAD, .3, .6, 2.6, (.35, 1, 0))
patch('Wound scalp fresh', head, (-3.4, -3.6, 86), DOWN, .6, FRESH, HEAD, .46, .3, 4.2, (.35, 1, 0))
patch('Grave shoulder soaked', shell, (16.6, .6, 70), DOWN, 4.4, SOAKED, ARMS, .24, .5)
patch('Grave shoulder fur', shell, (16.8, -.4, 70), DOWN, 2.7, FUR, ARMS, .38, .9, 1.3)
patch('Grave shoulder fresh', shell, (17, .3, 70), DOWN, 1.4, FRESH, ARMS, .52, .1, 1.7)
patch('Grave scalp soaked', head, (-3.6, -2.8, 86), DOWN, 2.6, SOAKED, HEAD, .2, .6, 1.5)
patch('Grave quilt stuffing', quilt, (7.8, 11.4, 76), DOWN, 2.4, WHITE, ['chest', 'collar'], .55, .25, .8)
patch('Grave quilt soaked', quilt, (-9.0, 10.4, 76), DOWN, 2.2, SOAKED, ['chest', 'collar'], .3, .8, .8)
for name in ('Fur temple right', 'Fur ear right'):
    d = next(d for d in PARTS if d['name'] == name); ready('Grave ' + name.lower(), (d['verts'] - CORE) * 1.022 + CORE, d['polys'], SOAKED, d['bones'])


def exit_wound(name, x, z, r, mat, lift, seed, stretch=1.):
    d = Decal(shell, (x, 20, z), (0, -1, 0), (0, 0, 1)); part('Shot ' + name, lambda p: d(p, lambda x, y: ragged(x, y / stretch, r, seed), lift, deep=3), *d.bounds(r * max(1, stretch) * 1.7 + .6), mat, ['chest', 'spine', 'pelvis'], .15, faces=1500)


exit_wound('back soaked', 1.6, 47.5, 5.4, SOAKED, .42, .35, 1.2)
exit_wound('back run', -5, 42.6, 2.3, SOAKED, .6, .8, 2.0)
exit_wound('back fresh', 1.9, 48.6, 3.0, FRESH, .62, .15, 1.2)
exit_wound('back fur', 2.0, 48.8, 1.3, DEEP, .78, .6)
exit_wound('back fleck', 7.4, 41, 1.1, FRESH, .6, .45, 1.6)
