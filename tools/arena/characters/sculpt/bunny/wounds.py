from base import *
from track import shell, ARMS, TORSO
from head import tuft, head as skull, HEAD
import ears

SOAKED, FRESH = 16, 17
DOWN = (0, 0, -1)


def ragged(x, y, r, seed, k=.34):
    a = np.arctan2(y, x); edge = 1 + k * (np.abs(np.mod(a * 1.43 + seed, 1) - .5) * 2 - .5) + k * .7 * (np.abs(np.mod(a * 2.55 - seed * 1.7, 1) - .5) * 2 - .5)
    return (np.hypot(x, y) / edge - r) * .7
def patch(name, f, start, direction, r, mat, bones, lift, seed, stretch=1., up=(0, 1, 0)):
    d = Decal(f, start, direction, up); part(name, lambda p: d(p, lambda x, y: ragged(x, y / stretch, r, seed), lift, deep=3), *d.bounds(r * max(1, stretch) * 1.7 + .6), mat, bones, .11, faces=1100)


patch('Wound sleeve soaked', shell, (-14.6, -1.2, 64), DOWN, 2.4, SOAKED, ARMS, .24, .2, 1.1)
patch('Wound sleeve fur', shell, (-14.8, -1.5, 64), DOWN, 1.35, FACE, ARMS, .36, .7)
patch('Wound sleeve fresh', shell, (-15.0, -1.2, 64), DOWN, .7, FRESH, ARMS, .5, .4, 1.5)
patch('Wound brow', skull, (-2.2, -1.4, 88), DOWN, 1.3, SOAKED, HEAD, .2, .3, 1.7)
patch('Grave shoulder soaked', shell, (-10.4, .4, 68), DOWN, 3.4, SOAKED, ARMS, .26, .5)
patch('Grave shoulder fur', shell, (-10.2, -.4, 68), DOWN, 2.0, FACE, ARMS, .4, .9, 1.3)
patch('Grave shoulder fresh', shell, (-10.0, .3, 68), DOWN, 1.1, FRESH, ARMS, .54, .1, 1.7)
patch('Grave left sleeve', shell, (15.4, -.6, 64), DOWN, 1.6, SOAKED, ARMS, .26, .3, 1.5)
patch('Grave crown', skull, (1.6, 1.4, 88), DOWN, 2.0, SOAKED, HEAD, .22, .6, 1.4)
patch('Grave crown fresh', skull, (1.4, .8, 88), DOWN, .9, FRESH, HEAD, .36, .2, 1.8)

flip = A(-1, 1, 1)
def torn(name, first, last, mat, seed, lift):
    edge = lambda i: float(np.sin(np.pi * np.clip((i - first) / (last - first), .04, .96)) ** .5) * (.82 + .16 * np.sin(i * 1.9 + seed))
    v, f = ears.sheet(edge, lambda i, x: -.05, lambda i, x: lift, first, last + 1); ready(name, v * flip, [q[::-1] for q in f], mat, ears.EAR)
n = ears.TOP
def stump(name, sheet, mat):
    v, f = sheet; ready(name, v * flip, [q[::-1] for q in f], mat, ears.EAR)
stump('Grave ear', ears.sheet(lambda i: 1, ears.back, ears.rim, 0, n + 1), FUR)
stump('Grave ear lining', ears.sheet(ears.rag, lambda i, x: -.02, lambda i, x: .2, 2, n + 1), PINK)
torn('Wound ear soaked', n - 15, n - 5, SOAKED, .4, .34)
torn('Grave ear soaked', n - 14, n, SOAKED, 1.1, .36)
torn('Grave ear fresh', n - 6, n, FRESH, 2.0, .5)
for i, (x, k) in enumerate([(-.7, 2.6), (-.1, 3.6), (.55, 2.2)]):
    a, b = ears.at(n - 3, x, .2) * flip, ears.at(n, x, .2) * flip; way = unit(b - a); tuft(f'Grave ear shred {i}', [a, b, b + way * k * .6, b + way * k], [1.9, 1.8, 1.0], (-.4, -.3, 1), ears.EAR, (SOAKED, FUR, SOAKED)[i], .3, 12)


def exit_wound(name, x, z, r, mat, lift, seed, stretch=1.):
    d = Decal(shell, (x, 16, z), (0, -1, 0), (0, 0, 1)); part('Shot ' + name, lambda p: d(p, lambda x, y: ragged(x, y / stretch, r, seed), lift, deep=3), *d.bounds(r * max(1, stretch) * 1.7 + .6), mat, TORSO, .14, faces=1500)


exit_wound('back soaked', 1.6, 50.5, 4.1, SOAKED, .5, .35, 1.25)
exit_wound('back run', -3.6, 46, 1.7, SOAKED, .5, .8, 2.1)
exit_wound('back fresh', 1.8, 51.4, 2.3, FRESH, .66, .15, 1.2)
exit_wound('back fleck', 5.4, 44.4, .8, FRESH, .5, .45, 1.6)
