from base import *

NECK = [(0, -.4, 55.5), (0, -.9, 59.5), (0, .6, 63.6), (0, 3.6, 67.4), (0, 4.5, 70.8), (0, 2.5, 74)]
def head(p):
    n = tube(p, NECK, [3.6, 2.9, 2.35, 2.15, 2.4, 3.0], 26)
    skull = ellipsoid(p, (0, -.5, 75.7), (2.95, 4.7, 3.5)); q = limb(p, None)
    cheek = ellipsoid(q, (1.75, -1.7, 73.6), (1.95, 2.9, 2.05))
    jaw = tube(q, [A(.8, -4.6, 72.7), A(1.6, -2.2, 71.9), A(1.4, .6, 71.7)], [.9, 1.15, 1.1], 8)
    d = smin(skull, n, 1.5); d = smin(d, cheek, 1.3)
    return smin(d, jaw, 1.0)
part('Head and neck', head, (-5, -7, 54), (5, 7.5, 80), CORAL, ['neck1', 'neck2', 'neck3', 'head'], .15, faces=6000)

face = Decal(head, (9, -5.4, 77.4), (-1, .36, -.22), (0, 0, 1))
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

LID = [(1.8, -.95), (1.35, .02), (.55, .88), (-.5, 1.42), (-1.45, 1.3)]
OPEN = [(1.55, -.85), (1.15, .05), (.5, .85), (-.5, 1.32), (-1.35, 1.1), (-1.5, .1), (-1.15, -.95), (-.1, -1.42), (.95, -1.62), (1.4, -1.3)]
PATCH = [(2.75, -1.1), (2.1, .35), (1.0, 1.9), (-.7, 3.1), (-2.8, 2.9), (-3.9, 1.0), (-3.1, -.75), (-1.75, -1.5), (-.85, -1.8), (-.3, -2.6), (.8, -3.7), (2.4, -4.3), (3.4, -3.0)]
eye = lambda x, y: outline(x, y, OPEN)
def lash(x, y):
    d = curve2(x, y, LID, [.04, .24, .33, .34, .27])
    for pts, r in (([(-1.0, 1.3), (-1.95, 1.45), (-3.05, 2.1)], [.24, .17, .01]), ([(-1.15, 1.1), (-1.9, 1.0), (-2.75, 1.25)], [.24, .15, .01]), ([(-1.25, 1.0), (-1.7, .5), (-2.25, .45)], [.2, .14, .01]), ([(-.5, 1.45), (-1.2, 1.8), (-1.9, 2.35)], [.16, .1, .01])):
        d = np.minimum(d, curve2(x, y, pts, r, 8))
    under = curve2(x, y, [(1.05, -1.7), (0, -1.5), (-1.2, -1.02), (-1.75, -1.08)], [.03, .07, .06, .01], 10)
    back = curve2(x, y, [(-1.35, .9), (-1.5, .1), (-1.3, -.5)], [.12, .05, .01], 8)
    return np.minimum(np.minimum(d, under), back)

HEAD = ['head']
part('Face', lambda p: smax(face(p, lambda x, y: outline(x, y, PATCH), .16, soft=.05, deep=4), .2 - p[:, 0], .1), *face.bounds(5.6), PORCELAIN, HEAD, .1, True, 1800)
part('Eye white', lambda p: face(p, eye, .22, soft=.04), *face.bounds(2.6), PORCELAIN, HEAD, .065, True, 800)
IRIS = (.52, -.2)
round_at = lambda x, y, cx, cy, rx, ry: (np.hypot((x - cx) / rx, (y - cy) / ry) - 1) * min(rx, ry)
iris = lambda x, y: np.maximum(round_at(x, y, *IRIS, .74, 1.42), eye(x, y) + .02)
part('Iris', lambda p: face(p, iris, .28, soft=.03), *face.bounds(2.2), VERMILION, HEAD, .05, True, 600)
def dark(x, y):
    top = np.maximum(round_at(x, y, *IRIS, .78, 1.46), .3 - y); ring = np.abs(round_at(x, y, *IRIS, .74, 1.42)) - .05
    return np.maximum(np.minimum(np.minimum(round_at(x, y, IRIS[0], IRIS[1] - .05, .34, .85), top), ring), eye(x, y) + .02)
part('Pupil', lambda p: face(p, dark, .34, soft=.03), *face.bounds(2.2), INDIGO, HEAD, .045, True, 700)
part('Eye glint', lambda p: face(p, lambda x, y: np.minimum(round_at(x, y, .12, .42, .33, .42), round_at(x, y, .88, -.95, .13, .18)), .43, soft=.03), *face.bounds(1.8), PIPING, HEAD, .045, True, 300)
part('Lashes', lambda p: face(p, lash, .5, soft=.05), *face.bounds(3.8), INDIGO, HEAD, .06, True, 1500)
part('Blush', lambda p: face(p, lambda x, y: np.min([curve2(x, y, [(-1.25 - i * .5, -2.05 + i * .12), (-1.65 - i * .5, -2.8 + i * .12)], [.075, .02], 3) for i in range(4)], 0), .13, soft=.03), *face.bounds(4.4), INDIGO, HEAD, .055, True, 400)
BROW = [(2.9, -.8), (2.3, .5), (1.35, 1.6), (-.1, 2.6), (-2.2, 3.3)]
def brow(p):
    x, y, n = face.local(p); s = curve2(x, y, BROW, [.2, .72, .62, .36, .03], 18)
    return smax(smax(head(p) - .6, s, .4), -(head(p) + .4), .1)
part('Brow', brow, *face.bounds(4.4), CORAL, HEAD, .085, True, 1500)


BILL = [(0, -4.0, 74.2), (0, -7.3, 74.6), (0, -9.9, 73.6), (0, -11.6, 71.1), (0, -11.4, 67.4)]
LIPS = [(-3.3, 74.1), (-4.9, 73.2), (-7.2, 72.75), (-8.8, 72.0), (-10.1, 70.5), (-10.7, 68.9)]
def bill(p):
    d = oval(p, BILL, [2.25, 1.95, 1.7, 1.2, .1], [2.75, 2.5, 2.15, 1.5, .1], 80)
    keel = tube(p, [(0, -4.2, 77.0), (0, -7.2, 77.2), (0, -10.0, 75.7), (0, -12.0, 73)], [.35, .6, .5, .2], 14)
    return smin(d, keel, .8)
def lips(p):
    return near(np.stack([np.zeros(len(p)), p[:, 1], p[:, 2]], -1).astype(np.float32), [(0, *q) for q in LIPS], 22)
def mouth(p): return bill(p) + .22 * bump(lips(p), .13)
def tip(p):
    x, y, z = p.T; n = (p - A(0, -9.3, 73.6)) @ unit(A(0, -.86, -.4)); t = z - 72
    rag = .34 * np.abs(((t * .62) % 1) - .5) * 2 + .2 * np.abs(((t * 1.45 + .3) % 1) - .5) * 2
    return n - .1 * x * x + .5 - rag - .5 * np.exp(-((z - 71.6) / 1.4) ** 2)
part('Bill', lambda p: smax(mouth(p), tip(p) - .2, .05), (-3.4, -14, 66), (3.4, -2.3, 79), APRICOT, HEAD, .1, faces=3400)
part('Bill hook', lambda p: smax(mouth(p) - .07, -tip(p), .05), (-3.4, -14, 65), (3.4, -4.5, 78), INDIGO, HEAD, .09, faces=3400)
part('Mouth line', lambda p: smax(np.abs(mouth(p)) - .1, lips(p) - np.interp(p[:, 1], [-11, -9, -4.5, -3.6], [.05, .08, .07, .02]), .03), (-3, -11.4, 68), (3, -3.2, 74.6), INDIGO, HEAD, .07, faces=1200)
nose = Decal(bill, (8, -7.4, 75.6), (-1, 0, 0), (0, 0, 1))
part('Nostril', lambda p: nose(p, lambda x, y: curve2(x, y, [(-.75, -.12), (0, .06), (.75, .28)], [.02, .16, .04], 6), .1, soft=.03), *nose.bounds(1.5), INDIGO, HEAD, .05, True, 250)
