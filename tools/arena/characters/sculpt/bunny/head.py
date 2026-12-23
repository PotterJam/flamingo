from base import *

HEAD = ['head']
NECK = [(0, -.2, 55), (0, -.5, 60), (0, .1, 65), (0, .9, 70), (0, 1, 74)]


def head(p):
    q = limb(p, None); neck = tube(p, NECK, [3.7, 3.3, 3.1, 3.4, 3.6], 18)
    skull = ellipsoid(p, (0, 1.1, 75.6), (5.2, 6.3, 5.0)); brow = ellipsoid(q, (2.1, -3.2, 77.0), (2.7, 2.9, 2.5))
    cheek = ellipsoid(q, (3.1, -1.3, 72.9), (2.9, 4.2, 3.0)); muzzle = ellipsoid(p, (0, -6.0, 73.0), (2.75, 3.7, 2.45)); chin = ellipsoid(p, (0, -5.0, 70.9), (2.0, 2.7, 1.5))
    puff = ellipsoid(q, (1.15, -7.4, 72.4), (1.5, 1.9, 1.45))
    d = smin(skull, neck, 1.6); d = smin(d, brow, 1.6); d = smin(d, cheek, 1.6); d = smin(d, muzzle, 2.0); d = smin(d, chin, 1.0)
    return smin(d, puff, .7)
part('Head and neck', head, (-7, -11, 54), (7, 8.5, 82), FACE, ['neck1', 'neck2', 'neck3', 'head'], .16, faces=6000)

face = Decal(head, (11, -9.2, 78.6), (-1, .72, -.25), (0, .4, 1))
if face.s[1] > 0: face.s = -face.s


def curve2(x, y, pts, r, n=14):
    c = spline([(a, b, 0) for a, b in pts], n)[:, :2]; w = np.interp(np.linspace(0, len(r) - 1, n), range(len(r)), r)
    q = np.stack([x, y], -1); d = np.full(len(q), 1e9, np.float32)
    for i in range(n - 1):
        t, v = seg(q, c[i], c[i+1]); d = np.minimum(d, norm(v) - w[i] - (w[i+1] - w[i]) * t)
    return d
def outline(x, y, pts, n=48):
    c = spline([(a, b, 0) for a, b in list(pts) + [pts[0]]], n)[:, :2]; q = np.stack([x, y], -1)
    d = np.full(len(q), 1e9, np.float32); inside = np.zeros(len(q), bool)
    for a, b in zip(c, c[1:]):
        d = np.minimum(d, norm(seg(q, a, b)[1])); cross = (a[1] > y) != (b[1] > y)
        inside ^= cross & (x < (b[0] - a[0]) * (y - a[1]) / np.where(abs(b[1] - a[1]) < 1e-9, 1e-9, b[1] - a[1]) + a[0])
    return np.where(inside, -d, d)


K = 1.42
big = lambda f: lambda x, y: f(x / K, y / K) * K
LID = [(1.95, -.6), (1.5, .4), (.55, 1.14), (-.6, 1.46), (-1.75, 1.25)]
OPEN = [(1.72, -.55), (1.3, .4), (.5, 1.08), (-.6, 1.36), (-1.5, 1.05), (-1.68, .1), (-1.25, -1.0), (-.2, -1.55), (.95, -1.6), (1.55, -1.15)]
eye = big(lambda x, y: outline(x, y, OPEN))
def lash_(x, y):
    d = curve2(x, y, LID, [.01, .05, .1, .15, .16])
    for pts, r in (([(-1.4, 1.4), (-2.3, 1.7), (-3.3, 2.5)], [.15, .1, .01]), ([(-1.4, 1.1), (-2.2, 1.1), (-2.95, 1.5)], [.13, .08, .01]), ([(-1.45, .9), (-1.9, .55), (-2.4, .6)], [.1, .07, .01])):
        d = np.minimum(d, curve2(x, y, pts, r, 8))
    under = curve2(x, y, [(1.15, -1.72), (0, -1.5), (-1.2, -.95), (-1.75, -.7)], [.03, .08, .07, .01], 10)
    return np.minimum(d, under)
lash = big(lash_)
part('Eye white', lambda p: face(p, eye, .22, soft=.04, deep=3), *face.bounds(3.8), GLINT, HEAD, .075, True, 800)
IRIS_AT = (.42, -.12); round_at = lambda x, y, cx, cy, rx, ry: (np.hypot((x - cx) / rx, (y - cy) / ry) - 1) * min(rx, ry)
eye_ = lambda x, y: outline(x, y, OPEN)
iris = big(lambda x, y: np.maximum(round_at(x, y, *IRIS_AT, .8, 1.4), eye_(x, y) + .02))
part('Iris', lambda p: face(p, iris, .29, soft=.03, deep=3), *face.bounds(3), IRIS, HEAD, .06, True, 600)
def dark_(x, y):
    top = np.maximum(round_at(x, y, *IRIS_AT, .84, 1.44), .35 - y); ring = np.abs(round_at(x, y, *IRIS_AT, .8, 1.4)) - .06
    return np.maximum(np.minimum(np.minimum(round_at(x, y, IRIS_AT[0], IRIS_AT[1] - .05, .38, .85), top), ring), eye_(x, y) + .02)
part('Pupil', lambda p: face(p, big(dark_), .36, soft=.03, deep=3), *face.bounds(3), INK, HEAD, .055, True, 700)
part('Eye glint', lambda p: face(p, big(lambda x, y: np.minimum(round_at(x, y, .02, .42, .33, .42), round_at(x, y, .8, -.85, .14, .18))), .45, soft=.03, deep=3), *face.bounds(2.6), GLINT, HEAD, .055, True, 300)
part('Lashes', lambda p: face(p, lash, .5, soft=.05, deep=3.4), *face.bounds(5.8), INK, HEAD, .075, True, 1500)
part('Blush', lambda p: face(p, lambda x, y: np.min([curve2(x, y, [(-1.7 - i * .62, -2.7 + i * .16), (-2.15 - i * .62, -3.6 + i * .16)], [.09, .02], 3) for i in range(5)], 0), .13, soft=.03, deep=3), *face.bounds(6), INK, HEAD, .07, True, 500)

BRIDGE = Decal(head, (0, -7.6, 82), (0, .25, -1), (0, -1, 0))
part('Muzzle line', lambda p: BRIDGE(p, lambda x, y: curve2(np.abs(x), y, [(1.25, 1.3), (1.0, .1), (1.35, -1.1)], [.02, .07, .01], 8), .12, soft=.03, deep=3), *BRIDGE.bounds(2.8), INK, HEAD, .06, faces=400)
snout = Decal(head, (0, -13, 74.6), (0, 1, -.22), (0, 0, 1))
def nose(x, y): return outline(x, y, [(0, .72), (.95, .62), (1.12, .2), (.45, -.55), (0, -.82), (-.45, -.55), (-1.12, .2), (-.95, .62)], 40)
part('Nose', lambda p: snout(p, nose, .55, soft=.35, deep=3), *snout.bounds(2.2), NOSE, HEAD, .07, faces=700)
def smirk(x, y):
    a = np.abs(x); d = curve2(x, y, [(0, -.75), (0, -1.75)], [.08, .07], 4)
    return np.minimum(d, curve2(a, y, [(0, -1.75), (1.1, -2.15), (2.1, -1.75), (2.7, -1.15)], [.07, .11, .09, .02], 12))
part('Mouth line', lambda p: snout(p, smirk, .12, soft=.03, deep=3.4), *snout.bounds(3.6), INK, HEAD, .07, faces=700)


def frames(c, first):
    T = np.gradient(c, axis=0); T /= norm(T)[:, None]; n = len(c); O = np.zeros_like(c); k = int(n * .55); flat = lambda v, t: unit(v - t * float(v @ t))
    O[k] = flat(A(first), T[k])
    for i in range(k + 1, n): O[i] = flat(O[i-1], T[i])
    for i in range(k - 1, -1, -1): O[i] = flat(O[i+1], T[i])
    return O
def tuft(name, pts, widths, out, bones=HEAD, mat=FUR, flat=.55, n=20, mirror=False):
    c = spline(pts, n); O = frames(c, out); w = list(widths) + [.03]
    ready(name, *blade(pts, w, [q * flat for q in w[:-1]] + [.03], lambda c, u: O[min(n - 1, int(round(u * (n - 1))))], n, 14, .8, .5), mat, list(bones), mirror)


CHEEK = [
    ((4.0, -2.8, 74.8), (4.4, 3.4, -.2), 3.8, 3.1), ((4.7, -1.2, 73.0), (4.8, 5.0, -1.4), 4.2, 3.5), ((4.4, -1.4, 71.2), (3.2, 4.0, -4.0), 3.8, 3.0),
    ((4.5, 1.2, 74.0), (4.0, 6.4, -1.4), 4.0, 3.2), ((3.7, 2.4, 71.8), (2.6, 5.6, -3.8), 3.8, 2.9),
]
for i, (at, way, wide, belly) in enumerate(CHEEK):
    at, way = A(at), A(way); lift = A(way[0] * .25, -.4, .9); k = 1 + .14 * ((i * 3) % 4 - 1.5) / 1.5
    path = [at - way * .16, at + way * .3 * k + lift * .8, at + way * .72 * k + lift * .8, at + way * 1.12 * k - A(0, 0, .5)]
    tuft(f'Cheek ruff {i}', path, [wide * .8, wide, belly * .72], (.6, -.2, 1), mirror=True)
CROWN = [
    ((.2, -2.6, 80.0), (.7, 3.4, 3.0), 2.9), ((1.9, -1.6, 79.6), (2.4, 4.4, 1.7), 2.7), ((-1.8, -1.2, 79.7), (-2.6, 4.8, 1.6), 2.8), ((-.4, .8, 80.2), (-.5, 6.4, 1.0), 3.4),
]
for i, (at, way, wide) in enumerate(CROWN):
    at, way = A(at), A(way); bow = A(0, -.7, .9)
    tuft(f'Crown tuft {i}', [at - way * .2 - A(0, 0, .4), at + way * .3 + bow, at + way * .75 + bow * .7, at + way * 1.18], [wide * .85, wide, wide * .62], (way[0] * .2, -.5, 1), ['crest', 'head'])
for i, (at, way, wide) in enumerate([((0, 6.0, 75.6), (.4, 4.2, -3.2), 3.0), ((2.0, 5.8, 74.0), (1.4, 4.0, -4.0), 2.8), ((-1.9, 5.9, 74.2), (-1.7, 4.4, -3.6), 2.8), ((.3, 5.0, 72.0), (-.3, 3.2, -5.0), 3.0)]):
    at, way = A(at), A(way); tuft(f'Nape tuft {i}', [at - way * .25, at + way * .35 + A(0, .7, .5), at + way * .75 + A(0, .5, .2), at + way * 1.1], [wide * .8, wide, wide * .6], (0, 1, .6))
