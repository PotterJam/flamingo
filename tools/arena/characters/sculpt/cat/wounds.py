from base import *
from jacket import shell, ARMS
from head import skull, face, big, outline, curve2, OPEN
import fur

SOAKED, FRESH = 16, 17
def ragged(x, y, r, seed, k=.34):
    a = np.arctan2(y, x); edge = 1 + k * (np.abs(np.mod(a * 1.43 + seed, 1) - .5) * 2 - .5) + k * .7 * (np.abs(np.mod(a * 2.55 - seed * 1.7, 1) - .5) * 2 - .5)
    return (np.hypot(x, y) / edge - r) * .7
def patch(name, f, start, direction, r, mat, bones, lift, seed, stretch=1., up=(0, 1, 0)):
    d = Decal(f, start, direction, up); part(name, lambda p: d(p, lambda x, y: ragged(x, y / stretch, r, seed), lift, deep=3), *d.bounds(r * max(1, stretch) * 1.7 + .6), mat, bones, .11, faces=1100)


DOWN = (0, 0, -1)
def burst(x, y, r, seed):
    a = np.arctan2(y, x); edge = 1 + .3 * np.sin(a * 2 + seed * 9) + .24 * np.sin(a * 3 - seed * 5) + .16 * np.sin(a * 5 + seed * 3)
    return (np.hypot(x, y) / edge - r) * .6
patch('Wound sleeve soaked', shell, (-14.4, -1.0, 62), DOWN, 2.4, SOAKED, ARMS, .3, .2, 1.1)
patch('Wound sleeve fur', shell, (-14.6, -1.3, 62), DOWN, 1.4, FUR, ARMS, .42, .7)
patch('Wound sleeve fresh', shell, (-14.8, -1.0, 62), DOWN, .75, FRESH, ARMS, .55, .4, 1.5)
patch('Grave shoulder soaked', shell, (-9.6, .4, 66), DOWN, 3.3, SOAKED, ARMS, .5, .5)
patch('Grave shoulder fur', shell, (-9.4, -.4, 66), DOWN, 2.0, FUR, ARMS, .62, .9, 1.3)
patch('Grave shoulder fresh', shell, (-9.2, .3, 66), DOWN, 1.1, FRESH, ARMS, .76, .1, 1.7)
patch('Grave left sleeve', shell, (15, -.6, 62), DOWN, 1.5, SOAKED, ARMS, .3, .3, 1.5)
patch('Grave brow soaked', skull, (-2.2, -1.6, 80), DOWN, 1.1, SOAKED, ['head'], .55, .3, 1.9)
patch('Grave brow fresh', skull, (-2.4, -2.2, 80), DOWN, .6, FRESH, ['head'], .7, .6, 2.2)
for name in ('middle', 'back'):
    path, widths = fur.RUFF[name]; fur.lock('Grave ruff ' + name, [(-x, y, z + .12) for x, y, z in path], [w * 1.05 for w in widths], mat=SOAKED, mirror=False)
rip = lambda x, h, n: fur.at(x, h, n) * A(-1, 1, 1)
ready('Wound ear edge', *blade([rip(2.5, 8.6, -.2), rip(.9, 6.4, .3), rip(2.6, 4.2, -.4)], [.5, .8, .4], [.7, .9, .6], lambda c, u: EAR_FACE * A(-1, 1, 1), 12, 8), FRESH, ['ear'])


def chest_wound(name, x, z, r, mat, lift, seed, stretch=1.):
    d = Decal(shell, (x, -16, z), (0, 1, 0), (0, 0, 1)); part('Shot ' + name, lambda p: d(p, lambda x, y: burst(x, y / stretch, r, seed), lift, deep=3), *d.bounds(r * max(1, stretch) * 1.7 + .6), mat, ['chest', 'spine'], .14, faces=1500)
chest_wound('chest soaked', -1.4, 50.4, 3.9, SOAKED, 1.0, .35, 1.25)
chest_wound('chest run', 3.4, 45.6, 1.7, SOAKED, 1.0, .8, 2.1)
chest_wound('chest fresh', -1.6, 51.2, 2.2, FRESH, 1.16, .15, 1.2)
chest_wound('chest torn', -1.7, 51.4, 1.0, DARK, 1.3, .6)
chest_wound('chest fleck', -4.8, 44.6, .8, FRESH, .9, .45, 1.6)

side = lambda f, k: lambda p: f(limb(p, k))
closed = lambda x, y: curve2(x, y, [(-2.1, -1.1), (-1.2, -.75), (.2, -.55), (1.6, -.2), (2.9, .55)], [.1, .24, .3, .26, .03], 16)
for name, k in (('Shot', 1), ('Grave', -1)):
    lo, hi = face.bounds(5)
    if k < 0: lo, hi = A(-hi[0], lo[1], lo[2]), A(-lo[0], hi[1], hi[2])
    part(name + ' lid', side(lambda p: face(p, big(lambda x, y: outline(x, y, OPEN) - .34), .52, soft=.12), k), lo, hi, FUR, ['head'], .08, faces=1100)
    part(name + ' Lash closed', side(lambda p: face(p, big(closed), .66, soft=.05), k), lo, hi, CREAM, ['head'], .06, faces=700)
