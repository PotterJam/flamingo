from base import *

NECK = [(0, .3, 55), (0, .6, 59), (0, 1.2, 63), (0, 1.6, 67)]


def head(p):
    q = limb(p, None)
    skull = ellipsoid(p, (0, .4, 71.6), (8.5, 6.8, 6.4))
    snout = ellipsoid(p, (0, -4.0, 69.4), (7.2, 5.5, 4.5))
    cheek = ellipsoid(q, (5.3, -.8, 69.0), (3.5, 4.4, 3.5))
    d = smin(smin(skull, snout, 2.6), cheek, 2)
    brow = ellipsoid(q, (4.9, -4.5, 72.6), (2.5, 2.3, 2.0))
    d = smin(d, brow, 1.4)
    return smin(d, tube(p, NECK, [4.4, 3.9, 3.9, 4.3], 14), 1.8)


HEAD = ['head']
WHOLE = ['neck1', 'neck2', 'head']
part('Head', head, (-10, -12, 54), (10, 9, 79), WET, WHOLE, .17, faces=7000)


def lip(p):
    x, y = np.abs(p[:, 0]), p[:, 1]
    return 67.7 + .01 * x * x + 1.9 * step(y, -6.6, -2.4)


CORNER = -2.6


def pale(p):
    x, y, z = np.abs(p[:, 0]), p[:, 1], p[:, 2]
    back = np.interp(z, [54, 60, 64, 67, 69], [-.4, -.2, -.8, -1.6, CORNER])
    return smax(z - lip(p), y - back, .8)


part('Throat', lambda p: smax(head(p) - .13, pale(p), .1), (-10, -12, 54), (10, 3, 70), CREAM, WHOLE, .13, faces=4200)


def mouth(p):
    x, y, z = np.abs(p[:, 0]), p[:, 1], p[:, 2]
    fade = np.interp(y, [-11, -5, CORNER - .4, CORNER + .5], [.21, .24, .3, .05])
    return smax(smax(np.abs(head(p)) - .26, np.abs(z - lip(p)) - fade, .04), y - CORNER - .5, .05)


part('Mouth', mouth, (-10, -12, 65), (10, 0, 70.5), DARK, HEAD, .08, faces=2600)

face = Decal(head, (11.6, -14.4, 78.4), (-5.6, 9.4, -5.6), (0, 0, 1))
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


OPEN = [(2.15, -1.25), (1.85, .1), (1.0, 1.25), (-.35, 1.9), (-1.6, 1.75), (-2.05, .6), (-1.75, -.9), (-.6, -1.95), (.8, -2.05), (1.8, -1.75)]
LID = [(2.3, -.95), (1.8, .35), (.9, 1.45), (-.4, 2.0), (-1.7, 1.8), (-2.7, 1.45)]
eye = lambda x, y: outline(x, y, OPEN)
SPOT = (-.45, 0)
round_at = lambda x, y, cx, cy, rx, ry: (np.hypot((x - cx) / rx, (y - cy) / ry) - 1) * min(rx, ry)
iris = lambda x, y: np.maximum(round_at(x, y, *SPOT, 1.18, 1.72), eye(x, y) + .02)


def dark(x, y):
    top = np.maximum(round_at(x, y, *SPOT, 1.22, 1.76), .75 - y); ring = np.abs(round_at(x, y, *SPOT, 1.18, 1.72)) - .06
    return np.maximum(np.minimum(np.minimum(round_at(x, y, SPOT[0], SPOT[1], .62, 1.1), top), ring), eye(x, y) + .02)


def lash(x, y):
    top = curve2(x, y, LID, [.04, .13, .2, .22, .2, .03])
    under = curve2(x, y, [(1.5, -2.0), (.4, -2.25), (-.9, -1.95), (-1.8, -1.05)], [.02, .09, .09, .02], 10)
    return np.minimum(top, under)


part('Eye white', lambda p: face(p, eye, .24, soft=.04), *face.bounds(3.4), CREAM, HEAD, .075, True, 900)
part('Iris', lambda p: face(p, iris, .3, soft=.03), *face.bounds(2.8), IRIS, HEAD, .06, True, 700)
part('Pupil', lambda p: face(p, dark, .37, soft=.03), *face.bounds(2.8), DARK, HEAD, .055, True, 800)
part('Eye glint', lambda p: face(p, lambda x, y: np.minimum(round_at(x, y, -.05, .72, .46, .5), round_at(x, y, -.85, -.85, .2, .24)), .47, soft=.03), *face.bounds(2.4), CREAM, HEAD, .055, True, 300)
part('Lashes', lambda p: face(p, lash, .5, soft=.05), *face.bounds(3.9), DARK, HEAD, .07, True, 1500)
part('Blush', lambda p: face(p, lambda x, y: np.min([curve2(x, y, [(-1.7 - i * .62, -2.45 + i * .2), (-2.25 - i * .62, -3.45 + i * .2)], [.1, .03], 3) for i in range(3)], 0), .14, soft=.03, deep=3), *face.bounds(5), DARK, HEAD, .07, True, 400)

SPOTS = [(-2.7, -7.2, .24), (-1.5, -8.3, .2), (-.3, -7.7, .3), (1.2, -8.4, .22), (2.4, -7.4, .27), (-1.7, -6.4, .3), (.7, -6.7, .32), (1.9, -5.9, .22), (-.6, -5.4, .25), (-2.8, -5.6, .19), (.9, -4.9, .2)]


def freckles(p):
    d = np.min([np.hypot(p[:, 0] - x, (p[:, 1] - y) * .85) - r for x, y, r in SPOTS], 0)
    return smax(smax(head(p) - .15, d, .04), 70 - p[:, 2], .05)


part('Freckles', freckles, (-4.2, -10.6, 69.5), (4.2, -3.8, 78), FRECKLE, HEAD, .07, faces=2600)
part('Nostril', lambda p: smax(np.abs(head(p)) - .16, np.hypot(np.abs(p[:, 0]) - 1.5, (p[:, 2] - 70.2) * 1.5) - .26, .03), (-2.4, -12, 69.2), (2.4, -7, 71.2), DARK, HEAD, .06, faces=500)
