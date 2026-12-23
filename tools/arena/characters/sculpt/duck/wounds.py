from base import *
from jacket import shell, ARMS
import mane

SOAKED, FRESH = 16, 17


def ragged(x, y, r, seed, k=.55):
    a = np.arctan2(y, x); edge = 1 + k * np.sin(a + seed * 9) * .5 + k * .5 * np.sin(a * 2 - seed * 17) + k * .45 * (np.abs(np.mod(a * 3 / np.pi / 2 * 1.0 + seed, 1) - .5) * 2 - .5)
    return (np.hypot(x, y) / edge - r) * .7
def patch(name, f, start, direction, r, mat, bones, lift, seed, stretch=1.):
    d = Decal(f, start, direction, (0, 1, 0)); part(name, lambda p: d(p, lambda x, y: ragged(x, y / stretch, r, seed), lift, deep=3), *d.bounds(r * max(1, stretch) * 1.7 + .6), mat, bones, .11, faces=1100)


DOWN = (0, 0, -1)
patch('Wound sleeve soaked', shell, (-15, -1.0, 62), DOWN, 3.1, SOAKED, ARMS, .2, .2, 1.5)
patch('Wound sleeve skin', shell, (-15.2, -1.3, 62), DOWN, 1.0, YELLOW, ARMS, .32, .7, 1.7)
patch('Wound sleeve fresh', shell, (-15.8, -.2, 62), DOWN, .75, FRESH, ARMS, .45, .4, 2.0)
patch('Grave shoulder soaked', shell, (-10.6, .4, 66), DOWN, 3.5, SOAKED, ARMS, .22, .5)
patch('Grave shoulder skin', shell, (-10.4, -.4, 66), DOWN, 1.35, YELLOW, ARMS, .36, .9, 1.6)
patch('Grave shoulder fresh', shell, (-10.2, .3, 66), DOWN, 1.2, FRESH, ARMS, .5, .1, 2.0)
patch('Grave left sleeve', shell, (15.6, -.6, 62), DOWN, 1.5, SOAKED, ARMS, .22, .3, 1.5)
mane.lock('Wound feather', [(-8.2, 3.6, 73.2), (-9.0, 6.2, 72.6), (-9.4, 9.4, 71.3), (-7.3, 13.4, 69.4)], [3.4, 5.5, 3.5], mat=SOAKED)
for name, more in (('Top left', 1.05), ('Back right', 1.05)):
    path, widths = mane.LOCKS[name]; mane.lock('Grave feather ' + name.lower(), path[:-1], [w * more for w in widths[:len(path) - 2]], mat=SOAKED)

def chest_wound(name, x, z, r, mat, lift, seed, stretch=1.):
    d = Decal(shell, (x, -16, z), (0, 1, 0), (0, 0, 1)); part('Shot ' + name, lambda p: d(p, lambda x, y: ragged(x, y / stretch, r, seed), lift, deep=3), *d.bounds(r * max(1, stretch) * 1.7 + .6), mat, ['chest', 'spine'], .14, faces=1500)


chest_wound('chest soaked', -1.4, 49.6, 4.4, SOAKED, .5, .35, 1.25)
chest_wound('chest run', 4.2, 45, 1.8, SOAKED, .5, .8, 2.0)
chest_wound('chest fresh', -1.6, 50.4, 2.5, FRESH, .7, .15, 1.2)
chest_wound('chest hole', -1.7, 50.6, 1.0, DARK, .85, .6)
chest_wound('chest fleck', -5.6, 44.2, .9, FRESH, .55, .45, 1.6)
chest_wound('chest spot', 5.4, 52, 1.0, FRESH, .55, .2, 1.4)
