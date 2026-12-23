from base import *
from jacket import shell, ARMS
from head import head

SOAKED, FRESH = 16, 17
def ragged(x, y, r, seed, k=.34):
    a = np.arctan2(y, x); edge = 1 + k * (np.abs(np.mod(a * 1.43 + seed, 1) - .5) * 2 - .5) + k * .7 * (np.abs(np.mod(a * 2.55 - seed * 1.7, 1) - .5) * 2 - .5)
    return (np.hypot(x, y) / edge - r) * .7
def patch(name, f, start, direction, r, mat, bones, lift, seed, stretch=1.):
    d = Decal(f, start, direction, (0, 1, 0)); part(name, lambda p: d(p, lambda x, y: ragged(x, y / stretch, r, seed), lift, deep=3), *d.bounds(r * max(1, stretch) * 1.7 + .6), mat, bones, .11, faces=1100)


def gash(name, f, a, b, r, mat, bones, lift, seed):
    mid = (A(a) + A(b)) / 2; d = Decal(f, (mid[0], mid[1], 90), (0, 0, -1), unit(A(b) - A(a))); half = float(np.linalg.norm(A(b) - A(a))) / 2
    def shape(x, y):
        t = np.clip(y / half, -1, 1); bend = .5 * np.sin(t * 2.2 + seed); nick = np.where(x > bend, .4 * np.abs(np.mod(y * .45 + seed, 1) - .5), .12)
        return np.maximum(np.abs(x - bend) - r * (1 - np.abs(t) ** 1.7) * (.85 + nick), np.abs(y) - half) * .8
    part(name, lambda p: d(p, shape, lift, deep=3), *d.bounds(half + 1.2), mat, bones, .1, faces=900)


DOWN = (0, 0, -1); HEAD = ['head']
gash('Wound brow soaked', head, (-7.0, 3.0, 0), (.2, -2.2, 0), 1.15, SOAKED, HEAD, .16, .4)
gash('Wound brow fresh', head, (-6.0, 2.3, 0), (-.8, -1.5, 0), .6, FRESH, HEAD, .28, .4)
patch('Wound sleeve soaked', shell, (-18.2, -1.0, 66), DOWN, 2.6, SOAKED, ARMS, .22, .2, 1.1)
patch('Wound sleeve skin', shell, (-18.4, -1.3, 66), DOWN, 1.5, SKIN, ARMS, .34, .7)
patch('Wound sleeve fresh', shell, (-18.6, -1.0, 66), DOWN, .8, FRESH, ARMS, .48, .4, 1.5)
patch('Grave shoulder soaked', shell, (-13.4, 1.6, 70), DOWN, 3.7, SOAKED, ARMS, .24, .5)
patch('Grave shoulder skin', shell, (-13.6, 1.0, 70), DOWN, 2.2, SKIN, ARMS, .38, .9, 1.3)
patch('Grave shoulder fresh', shell, (-13.2, 1.6, 70), DOWN, 1.2, FRESH, ARMS, .52, .1, 1.7)
patch('Grave left sleeve', shell, (18.6, -.6, 66), DOWN, 1.7, SOAKED, ARMS, .24, .3, 1.5)
gash('Grave crown soaked', head, (1.0, 5.4, 0), (5.8, -2.4, 0), 1.5, SOAKED, HEAD, .18, 1.7)
gash('Grave crown fresh', head, (1.8, 4.2, 0), (5.2, -1.5, 0), .8, FRESH, HEAD, .3, 1.7)


def exit_wound(name, x, z, r, mat, lift, seed, stretch=1.):
    d = Decal(shell, (x, 18, z), (0, -1, 0), (0, 0, 1)); part('Shot ' + name, lambda p: d(p, lambda x, y: ragged(x, y / stretch, r, seed), lift, deep=3), *d.bounds(r * max(1, stretch) * 1.7 + .6), mat, ['chest', 'spine'], .14, faces=1500)


exit_wound('back soaked', 1.0, 46.2, 4.0, SOAKED, .3, .35, 1.2)
exit_wound('back run', -4.4, 44.4, 1.7, SOAKED, .32, .8, 1.8)
exit_wound('back fresh', 1.2, 46.6, 2.3, FRESH, .46, .15, 1.2)
exit_wound('back skin', 1.3, 46.8, 1.0, NAVY, .6, .6)
exit_wound('back fleck', 6.0, 43.6, .8, FRESH, .34, .45, 1.6)
