from base import *

at = lambda px, py: (-2.6 + (px - 365) * .0223, 75.6 + (420 - py) * .0223)
CORE = A(0, .6, 75.2)


def frames(c, first):
    T = np.gradient(c, axis=0); T /= norm(T)[:, None]; n = len(c); O = np.zeros_like(c); k = int(n * .55); O[k] = first(c[k])
    flat = lambda v, t: unit(v - t * float(v @ t)); O[k] = flat(O[k], T[k])
    for i in range(k + 1, n): O[i] = flat(O[i-1], T[i])
    for i in range(k - 1, -1, -1): O[i] = flat(O[i+1], T[i])
    return O
def lock(name, path, widths, bones=('crest', 'head'), mat=CREST, flat=.7, n=28):
    pts = [A(x, *at(px, py)) for x, px, py in path]; c = spline(pts, n)
    O = frames(c, lambda c: A((c[0] - CORE[0]) * 1.5, (c[1] - CORE[1]) * .55, (c[2] - CORE[2]) * .8 + .3)); step_ = iter(range(n))
    w = [q * .9 for q in widths] + [.03]; ready(name, *blade(pts, w, [q * flat for q in w[:-1]] + [.03], lambda c, u: O[min(n - 1, int(round(u * (n - 1))))], n, 16, .8, .55), mat, list(bones))
def forked(name, path, widths, spread, **k):
    lock(name, path, widths, **k)
    if not spread: return
    a = [np.array(q, float) for q in path]; m = len(a) - 1; dx, dy, dz = spread
    child = [a[1] * .4 + a[2] * .6] + [q + np.array([dz, dx, dy]) * f for q, f in zip(a[3:], (.55, 1.0))] if m >= 4 else None
    if child is not None: lock(name + ' fork', [tuple(q) for q in child], [widths[1] * .72, widths[2] * .62, widths[-1] * .5], **k)


part('Crown volume', lambda p: union(1.4, ellipsoid(p, (0, 1.6, 77.3), (2.5, 3.7, 2.8)), ellipsoid(p, (0, 3.6, 75.6), (2.7, 3.2, 3.6)), ellipsoid(p, (0, 4.6, 72.8), (2.1, 2.2, 2.8))), (-5, -5, 68), (5, 9, 82), CREST, ['crest', 'head'], .2, faces=900)

LOCKS = {
    'Fore hook': ([(.5, 310, 330), (1.0, 205, 306), (1.5, 135, 326), (1.7, 98, 296), (1.4, 104, 250)], [1.8, 1.8, 1.2, .55]),
    'Fore drop': ([(-.4, 300, 320), (-1.0, 215, 312), (-1.9, 160, 340), (-2.5, 132, 384), (-2.6, 132, 432)], [1.7, 1.6, 1.0, .5]),
    'Fore curl': ([(1.6, 330, 290), (2.2, 250, 272), (2.4, 200, 286), (2.3, 168, 330)], [1.6, 1.3, .6]),
    'Fore side': ([(-1.6, 330, 290), (-2.3, 246, 270), (-2.7, 192, 296), (-2.7, 164, 352)], [1.6, 1.4, .65]),
    'Front hook': ([(-.7, 360, 300), (-1.5, 283, 235), (-2.4, 250, 170), (-3.0, 264, 118), (-3.2, 306, 84)], [1.9, 2.1, 1.6, .8]),
    'Great loop': ([(.6, 400, 310), (1.2, 342, 190), (1.9, 376, 78), (2.3, 478, 22), (2.4, 572, 50), (2.1, 606, 132)], [2.4, 2.6, 2.5, 1.9, 1.0]),
    'Top sweep': ([(-.4, 420, 290), (-.8, 500, 175), (-1.1, 640, 100), (-1.0, 770, 74), (-.5, 868, 108), (.1, 930, 214)], [2.8, 3.3, 3.1, 2.3, 1.1]),
    'Top split': ([(1.2, 480, 250), (2.2, 600, 162), (2.9, 725, 140), (3.4, 815, 170), (3.7, 866, 238)], [2.6, 3.0, 2.4, 1.2]),
    'Back high': ([(.2, 500, 260), (.4, 670, 172), (.5, 830, 160), (.4, 945, 226), (.1, 996, 372)], [3.0, 3.4, 2.8, 1.4]),
    'Back crest': ([(-1.0, 540, 280), (-2.4, 700, 225), (-3.3, 830, 252), (-3.6, 915, 330), (-1.9, 938, 456)], [2.9, 3.3, 2.7, 1.3]),
    'Back mid': ([(1.0, 580, 310), (1.9, 720, 292), (2.2, 848, 352), (2.1, 935, 452), (1.6, 962, 600)], [2.9, 3.3, 2.6, 1.3]),
    'Back low': ([(-.6, 600, 350), (-1.1, 740, 380), (-1.3, 860, 466), (-1.2, 922, 570), (-.8, 884, 694)], [2.8, 3.1, 2.4, 1.2]),
    'Nape long': ([(.6, 610, 390), (1.2, 735, 455), (1.4, 834, 545), (1.2, 874, 640), (.8, 820, 712)], [2.6, 2.8, 2.2, 1.1]),
    'Nape short': ([(-.9, 610, 420), (-1.7, 705, 500), (-1.9, 780, 580), (-1.8, 800, 645), (-1.5, 748, 688)], [2.4, 2.5, 1.9, .9]),
}
SIDE = {
    'Side sweep': ([(1.7, 420, 300), (3.6, 520, 212), (4.5, 655, 184), (4.8, 775, 212), (4.6, 852, 290)], [2.6, 3.1, 2.6, 1.3]),
    'Side crown': ([(2.0, 440, 330), (4.0, 555, 262), (5.2, 685, 272), (5.6, 778, 330), (5.5, 796, 425)], [2.6, 3.0, 2.4, 1.2]),
    'Side back': ([(2.0, 520, 340), (3.9, 660, 325), (4.9, 790, 380), (4.9, 878, 476), (4.4, 884, 582)], [2.6, 3.0, 2.4, 1.2]),
    'Side curl': ([(2.3, 480, 350), (3.9, 570, 318), (4.9, 645, 344), (5.1, 684, 396), (4.9, 656, 452)], [1.9, 2.2, 1.7, .85]),
    'Side low': ([(1.9, 560, 380), (3.6, 690, 415), (4.3, 788, 498), (4.1, 838, 594), (3.6, 806, 660)], [2.4, 2.7, 2.1, 1.0]),
    'Side nape': ([(1.7, 570, 410), (3.1, 660, 468), (3.5, 732, 550), (3.2, 760, 618), (2.8, 732, 668)], [2.1, 2.3, 1.7, .85]),
    'Side fringe': ([(1.5, 570, 430), (2.6, 630, 490), (2.9, 684, 562), (2.7, 706, 618), (2.4, 684, 664)], [1.7, 1.8, 1.3, .65]),
}
VARY = {'Side sweep': (40, -34), 'Side crown': (-34, 16), 'Side back': (30, -14), 'Side curl': (-30, 34), 'Side low': (-40, 26), 'Side nape': (20, 34), 'Side fringe': (-14, -20)}
FORKS = {'Top sweep': (-26, 74, -.5), 'Back high': (-70, 70, .8), 'Back crest': (-58, 66, -.9), 'Back mid': (-46, 60, .7), 'Back low': (-62, 34, -.6), 'Nape long': (-66, -6, .5), 'Great loop': (-84, 20, .5), 'Side sweep': (-64, 52, .5), 'Side crown': (-62, -10, .3), 'Side back': (-60, 24, .5), 'Side low': (-56, -4, .3)}
SPLAY = {'Top sweep': -1.2, 'Top split': 2.6, 'Back high': .8, 'Back crest': -3.4, 'Back mid': 3.2, 'Back low': -2.6, 'Nape long': 2.2, 'Nape short': -2.2, 'Great loop': 1.2, 'Front hook': -1.2}
for name, (path, widths) in LOCKS.items():
    path = [(x + SPLAY.get(name, 0) * k, px, py) for (x, px, py), k in zip(path, (0, .15, .45, .8, 1.25, 1.6))]; forked('Feather ' + name.lower(), path, widths, FORKS.get(name))
for name, (path, widths) in SIDE.items():
    path = [(x + k, px, py) for (x, px, py), k in zip(path, (0, 1.2, 3.5, 6.8, 10.4))]; widths = [w * q for w, q in zip(widths, (1.05, 1.12, 1.2, 1.35))]
    fork = FORKS.get(name); forked(f'Feather {name.lower()} left', path, widths, fork)
    dx, dy = VARY[name]; n = len(path) - 1
    forked(f'Feather {name.lower()} right', [(-x, px + dx * i / n, py + dy * i / n) for i, (x, px, py) in enumerate(path)], widths, fork and (fork[0] * .8, fork[1] * 1.3, -fork[2]))
