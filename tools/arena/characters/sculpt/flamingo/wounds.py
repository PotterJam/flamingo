from base import *
from jacket import shell, guard, on_guard, ARMS
import mane

SOAKED, FRESH = 16, 17


def ragged(x, y, r, seed, k=.34):
    a = np.arctan2(y, x); edge = 1 + k * (np.abs(np.mod(a * 1.43 + seed, 1) - .5) * 2 - .5) + k * .7 * (np.abs(np.mod(a * 2.55 - seed * 1.7, 1) - .5) * 2 - .5)
    return (np.hypot(x, y) / edge - r) * .7
def patch(name, f, start, direction, r, mat, bones, lift, seed, stretch=1.):
    d = Decal(f, start, direction, (0, 1, 0)); part(name, lambda p: d(p, lambda x, y: ragged(x, y / stretch, r, seed), lift, deep=3), *d.bounds(r * max(1, stretch) * 1.7 + .6), mat, bones, .11, faces=1100)


DOWN = (0, 0, -1)
patch('Wound sleeve soaked', shell, (-15, -1.0, 62), DOWN, 2.3, SOAKED, ARMS, .2, .2, 1.1)
patch('Wound sleeve skin', shell, (-15.2, -1.3, 62), DOWN, 1.35, CORAL, ARMS, .32, .7)
patch('Wound sleeve fresh', shell, (-15.4, -1.0, 62), DOWN, .7, FRESH, ARMS, .45, .4, 1.5)
patch('Grave shoulder soaked', shell, (-10.6, .4, 66), DOWN, 3.5, SOAKED, ARMS, .22, .5)
patch('Grave shoulder skin', shell, (-10.4, -.4, 66), DOWN, 2.1, CORAL, ARMS, .36, .9, 1.3)
patch('Grave shoulder fresh', shell, (-10.2, .3, 66), DOWN, 1.1, FRESH, ARMS, .5, .1, 1.7)
patch('Grave left sleeve', shell, (15.6, -.6, 62), DOWN, 1.5, SOAKED, ARMS, .22, .3, 1.5)
for name, side in (('top split', 1), ('back crest', 1)):
    path, widths = mane.LOCKS[name.capitalize()]; path = [(x + mane.SPLAY.get(name.capitalize(), 0) * k, px, py) for (x, px, py), k in zip(path, (0, .15, .45, .8, 1.25, 1.6))]
    mane.lock('Grave feather ' + name, path[:4], [w * 1.04 for w in widths[:3]], mat=SOAKED)

def exit_wound(name, x, z, r, mat, lift, seed, stretch=1.):
    d = Decal(shell, (x, 16, z), (0, -1, 0), (0, 0, 1)); part('Shot ' + name, lambda p: d(p, lambda x, y: ragged(x, y / stretch, r, seed), lift, deep=3), *d.bounds(r * max(1, stretch) * 1.7 + .6), mat, ['chest', 'spine'], .14, faces=1500)


exit_wound('back soaked', 1.2, 50.5, 4.1, SOAKED, .24, .35, 1.25)
exit_wound('back run', -3.4, 46, 1.7, SOAKED, .26, .8, 2.1)
exit_wound('back fresh', 1.4, 51.4, 2.3, FRESH, .4, .15, 1.2)
exit_wound('back skin', 1.5, 51.6, 1.0, GLOVE, .55, .6)
exit_wound('back fleck', 5.4, 44.4, .8, FRESH, .28, .45, 1.6)
