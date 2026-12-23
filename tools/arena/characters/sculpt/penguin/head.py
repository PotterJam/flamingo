from base import *

HC = A(0, -.4, 66.8)
def head(p):
    skull = ellipsoid(p, HC, (6.3, 6.5, 6.1)); neck = tube(p, [(0, .2, 55.5), (0, .1, 60), (0, -.2, 64)], [5.0, 5.0, 5.4], 10)
    q = limb(p, None); cheek = ellipsoid(q, (2.7, -2.3, 64.2), (3.3, 3.7, 3.3))
    return smin(smin(skull, neck, 2.2), cheek, 1.6)
part('Head and neck', head, (-7.5, -8, 54.5), (7.5, 7, 74.5), CREST, ['neck1', 'neck2', 'neck3', 'head'], .18, faces=6000)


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


HEAD, NECK = ['head'], ['neck1', 'neck2', 'neck3', 'head']
around = lambda p: np.arctan2(np.abs(p[:, 0]), -p[:, 1] + HC[1]) * 6.3
CHEEK = [(-.2, 64.6), (.7, 66.4), (1.6, 68.4), (3.2, 70.0), (5.3, 70.2), (7.3, 68.7), (8.2, 66.3), (7.8, 63.7), (6.3, 61.4), (4.7, 59.3), (3.6, 57.2), (0, 56.4), (-2, 60)]
def face(p):
    a, z = around(p), p[:, 2]; rag = .28 * np.abs(np.mod(z * .9 + a * .3, 1) - .5) * step(a, 4, 6.5)
    return smax(smax(head(p) - .15, outline(a, z, CHEEK) + rag, .06), -(head(p) + .5), .05)
part('Face', lambda p: smax(face(p), -.04 - p[:, 0], .02), (-.3, -8, 55), (8, 5, 71), PORCELAIN, NECK, .13, True, 3600)

eye_at = Decal(head, (8.6, -9.8, 67.7), (-.66, .75, 0), (0, 0, 1))
if eye_at.s[0] > 0: eye_at.s = -eye_at.s
BIG = 1.18
LID = [(1.8, -.95), (1.35, .02), (.55, .88), (-.5, 1.42), (-1.45, 1.3)]
OPEN = [(1.55, -.85), (1.15, .05), (.5, .85), (-.5, 1.32), (-1.35, 1.1), (-1.5, .1), (-1.15, -.95), (-.1, -1.42), (.95, -1.62), (1.4, -1.3)]
def patch(name, shape, lift, mat, res, faces, deep=2.2):
    part(name, lambda p: eye_at(p, lambda x, y: shape(x / BIG, y / BIG) * BIG, lift, soft=.04, deep=deep), *eye_at.bounds(5), mat, HEAD, res, True, faces)
def lash(x, y):
    d = curve2(x, y, [(2.35, -1.5), (1.8, -.75), (1.1, .4), (.2, 1.3), (-.9, 1.75), (-1.9, 1.75), (-2.6, 1.35)], [.05, .3, .42, .42, .36, .22, .02], 20)
    under = curve2(x, y, [(1.05, -1.7), (0, -1.5), (-1.2, -1.02), (-1.75, -1.0)], [.03, .09, .08, .01], 10)
    return np.minimum(np.minimum(d, under), curve2(x, y, [(-1.45, 1.2), (-1.65, .2), (-1.4, -.6)], [.16, .1, .02], 8))
eye = lambda x, y: outline(x, y, OPEN)
round_at = lambda x, y, cx, cy, rx, ry: (np.hypot((x - cx) / rx, (y - cy) / ry) - 1) * min(rx, ry)
IRIS = (.35, -.15)
patch('Eye white', eye, .24, PIPING, .07, 800)
patch('Iris', lambda x, y: np.maximum(round_at(x, y, *IRIS, .85, 1.35), eye(x, y) + .02), .31, FUR, .055, 600)
def dark(x, y):
    top = np.maximum(round_at(x, y, *IRIS, .9, 1.4), .45 - y); ring = np.abs(round_at(x, y, *IRIS, .85, 1.35)) - .06
    return np.maximum(np.minimum(np.minimum(round_at(x, y, IRIS[0], IRIS[1] - .05, .42, .8), top), ring), eye(x, y) + .02)
patch('Pupil', dark, .37, INDIGO, .05, 700)
patch('Eye glint', lambda x, y: np.minimum(round_at(x, y, -.05, .4, .34, .4), round_at(x, y, .75, -.8, .15, .2)), .46, PIPING, .05, 300)
patch('Lashes', lash, .5, INDIGO, .065, 1500)
patch('Blush', lambda x, y: np.min([curve2(x, y, [(-1.7 - i * .62, -1.75 + i * .1), (-2.2 - i * .62, -2.5 + i * .1)], [.09, .02], 3) for i in range(3)], 0), .24, INDIGO, .055, 400)


BEAK = [(0, -5.2, 64.1), (0, -7.8, 64.3), (0, -10.0, 63.8), (0, -11.7, 62.8)]
def beak(p):
    d = oval(p, BEAK, [2.6, 2.15, 1.2, .1], [1.75, 1.5, 1.0, .1], 60)
    keel = tube(p, [(0, -5.2, 65.6), (0, -8.0, 65.5), (0, -10.2, 64.4), (0, -11.7, 63)], [.3, .5, .35, .1], 14)
    return smin(d, keel, .8)
def lips(p): return near(np.stack([np.zeros(len(p)), p[:, 1], p[:, 2]], -1).astype(np.float32), [(0, -4.6, 64.1), (0, -7, 63.5), (0, -9.4, 63.2), (0, -11.5, 62.7)], 18)
def mouth(p): return beak(p) + .24 * bump(lips(p), .14)
part('Bill', mouth, (-3.8, -14, 61), (3.8, -4, 68), APRICOT, HEAD, .11, faces=3000)
part('Mouth line', lambda p: smax(np.abs(mouth(p)) - .1, lips(p) - .09, .03), (-3.6, -13.4, 61.4), (3.6, -5, 66), INDIGO, HEAD, .08, faces=1000)
nose = Decal(beak, (8, -7.4, 65.6), (-1, 0, -.18), (0, 0, 1))
part('Nostril', lambda p: nose(p, lambda x, y: curve2(x, y, [(-.6, -.1), (0, .06), (.6, .2)], [.03, .17, .04], 6), .1, soft=.03), *nose.bounds(1.4), INDIGO, HEAD, .055, True, 250)


RISE = np.radians(60)
GOG = Decal(head, tuple(HC + A(0, -np.cos(RISE), np.sin(RISE)) * 14), (0, np.cos(RISE), -np.sin(RISE)), (0, 0, 1))
if GOG.s[0] < 0: GOG.s = -GOG.s
def mask(x, y, inset=0.):
    a = np.abs(x); top = y - 2.75 + .028 * a * a; low = -y - 2.15 + 1.35 * np.clip(1 - a / 1.9, 0, 1) - .1 * np.clip(a - 2, 0, 3)
    return smax(smax(top, low, .5), a - 6.15 + .22 * np.abs(y), .9) + inset
GB = (tuple(GOG.c - 7.6), tuple(GOG.c + 7.6))
def frame(p):
    outer = GOG(p, lambda x, y: mask(x, y), 1.5, sink=.3, soft=.35, deep=6); hole = GOG(p, lambda x, y: mask(x, y, .78), 3, sink=-1.0, soft=.1, deep=7)
    return smax(outer, -hole, .15)
part('Goggle frame', frame, *GB, GLOVE, HEAD, .13, faces=5000)
part('Goggle gasket', lambda p: GOG(p, lambda x, y: mask(x, y, -.32), .55, soft=.2, deep=6), *GB, INDIGO, HEAD, .15, faces=2200)
part('Goggle lens', lambda p: GOG(p, lambda x, y: mask(x, y, .72), 1.28, sink=-.5, soft=.12, deep=6), *GB, RED, HEAD, .13, faces=3600)
slant = lambda x, y, at, w: np.maximum(np.abs(x + y * .45 - at) - w, mask(x, y, .95))
part('Goggle glint', lambda p: GOG(p, lambda x, y: np.minimum(np.minimum(slant(x, y, -3.2, .5), slant(x, y, -1.95, .2)), slant(x, y, 4.4, .24)), 1.36, sink=-1.0, soft=.03, deep=6), *GB, GOLD, HEAD, .09, faces=1600)
BAND = unit(A(0, .34, 1)); BAND_AT = GOG.c + A(0, 4.4, -2.1)
def strap(p, lift, wide):
    h = (p - BAND_AT) @ BAND; return smax(smax(head(p) - lift, np.abs(h) - wide, .1), -(p[:, 1] + 2.6), .1)
part('Goggle strap', lambda p: smax(strap(p, .5, 1.05), -(head(p) + .3), .05), (-7.6, -4, 63), (7.6, 7.6, 74), INDIGO, HEAD, .13, faces=2400)
def clip(p):
    y = p[:, 1]; keep = np.minimum(np.abs(y + 1.75) - 1.0, np.minimum(np.abs(y - .25) - .42, np.abs(y - 1.5) - .42))
    return smax(smax(strap(p, .85, 1.35), keep, .1), 4.4 - np.abs(p[:, 0]), .1)
part('Goggle clip', clip, (3, -4, 64), (8, 3, 74), GLOVE, HEAD, .1, True, 1400)
