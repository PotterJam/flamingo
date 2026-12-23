from base import *
from head import skull

CORE = A(0, .5, 69)
def frames(c, first):
    T = np.gradient(c, axis=0); T /= norm(T)[:, None]; n = len(c); O = np.zeros_like(c); k = int(n * .55); O[k] = first(c[k])
    flat = lambda v, t: unit(v - t * float(v @ t)); O[k] = flat(O[k], T[k])
    for i in range(k + 1, n): O[i] = flat(O[i-1], T[i])
    for i in range(k - 1, -1, -1): O[i] = flat(O[i+1], T[i])
    return O
def lock(name, path, widths, bones=('head',), mat=FUR, flat=.55, mirror=True, up=.5, n=18):
    c = spline(path, n); O = frames(c, lambda c: (c - CORE) * A(.6, .6, .8) + A(0, 0, up * 8)); step_ = lambda u: O[min(n - 1, int(round(u * (n - 1))))]
    w = list(widths) + [.03]; ready(name, *blade(path, w, [q * flat for q in w[:-1]] + [.03], lambda c, u: step_(u), n, 12, .8, .5), mat, list(bones), mirror)

RUFF = {
    'high': ([(2.2, .9, 70.8), (6.6, 1.0, 70.4), (10.6, 3.4, 69.2)], [5.0, 5.6, 3.0]),
    'middle': ([(2.2, -.7, 69.0), (6.4, -1.2, 68.4), (10.4, .2, 66.8)], [4.8, 5.2, 2.8]),
    'low': ([(2.0, -1.4, 67.0), (5.2, -2.8, 66.0), (8.0, -2.9, 63.8)], [4.2, 4.2, 2.2]),
    'back': ([(2.0, 2.6, 69.4), (5.6, 4.6, 68.8), (8.2, 7.8, 67.0)], [4.8, 5.2, 2.8]),
    'under': ([(2.2, 1.4, 67.0), (5.2, 2.6, 65.6), (7.6, 4.6, 63.4)], [4.0, 4.0, 2.0]),
}
for name, (path, widths) in RUFF.items(): lock('Ruff ' + name, path, widths)
NAPE = {
    'centre': ([(0, 3.0, 70.8), (.6, 6.0, 69.6), (.4, 9.4, 66.8)], [5.2, 5.6, 3.0]), 'low': ([(0, 3.2, 67), (-.4, 5.4, 64.8), (.2, 6.8, 61.6)], [4.6, 4.4, 2.2]),
}
for name, (path, widths) in NAPE.items(): lock('Nape ' + name, path, widths, mirror=False)
CROWN = {
    'fore': ([(.3, 1.8, 73.0), (.8, -.4, 74.4), (-.1, -2.8, 73.9)], [2.6, 2.6, 1.4]), 'tall': ([(-.4, 1.6, 72.9), (-1.4, 2.4, 75.0), (-2.6, 4.6, 75.6)], [3.0, 3.0, 1.5]),
    'rear': ([(.6, 2.8, 72.6), (1.4, 5.2, 73.6), (1.4, 8.2, 73.0)], [4.2, 4.4, 2.3]),
}
for name, (path, widths) in CROWN.items(): lock('Crown ' + name, path, widths, mirror=False)


H = 11.4
def ear_space(p):
    q = p - EAR_BASE; h, x, n = q @ EAR_UP, q @ EAR_SIDE, q @ EAR_FACE; t = np.clip(h / H, 0, 1)
    return h, x - .9 * t * t, n, t
def ear_edge(h, x, t, inset=0.):
    inner, outer = 3.6 * (1 - t) ** .8 - inset, 4.6 * (1 - t ** 1.7) ** .9 - inset
    return np.maximum(np.maximum(-x - inner, x - outer) * .86, np.maximum(-h - 1.6, h - H + inset * 1.8))
def ear_cup(x, t): return -1.5 * np.maximum(0, 1 - (x / 4.6) ** 2) * (1 - .55 * t)
BITE = [(3.6, 7.0), (1.5, 6.3), (2.4, 5.4), (.9, 4.6), (3.9, 3.9)]
def ear(p, bitten=False):
    h, x, n, t = ear_space(p); d = smax(ear_edge(h, x, t), np.abs(n - ear_cup(x, t)) - .42 - .5 * (1 - t) ** 3, .3)
    return smax(d, -np.minimum(np.hypot((x - 4.0) / 1.0, (h - 6.4) / .62) * 1.0 - 2.1, 9), .1) if bitten else d
def lining(p, bitten=False):
    h, x, n, t = ear_space(p); d = smax(ear_edge(h, x, t, .62), np.abs(n - ear_cup(x, t) - .6 - .4 * (1 - t) ** 3) - .2, .1)
    return smax(smax(d, -.4 - h, .1), -(np.hypot((x - 4.0), (h - 6.4) / .62) - 2.8), .1) if bitten else smax(d, -.4 - h, .1)
EAR_BOX = ((-2.5, -4.5, 69.5), (12.5, 10, 86))
right = lambda f: lambda p: f(limb(p, -1), True)
RIGHT_BOX = ((-12.5, -4.5, 69.5), (2.5, 10, 86))
part('Ear', ear, *EAR_BOX, FUR, ['ear'], .11, True, 2600)
part('Ear lining', lining, *EAR_BOX, CORAL, ['ear'], .1, True, 1500)
part('Wound ear', right(ear), *RIGHT_BOX, FUR, ['ear'], .11, faces=2600)
part('Wound ear lining', right(lining), *RIGHT_BOX, CORAL, ['ear'], .1, faces=1500)
at = lambda x, h, n: EAR_BASE + EAR_SIDE * x + EAR_UP * h + EAR_FACE * n
for i, (a, b, c, w) in enumerate([((-2.6, .2, .2), (-1.6, 2.2, .7), (-.2, 4.0, .5), 1.3), ((-1.8, -.4, .5), (0, .9, 1.0), (1.7, 2.3, .7), 1.4)]):
    ready(f'Ear tuft {i}', *blade([at(*a), at(*b), at(*c)], [w, w * .8, .03], [.5, .4, .03], lambda c, u: EAR_FACE, 12, 8), TUFT, ['ear'], True)
