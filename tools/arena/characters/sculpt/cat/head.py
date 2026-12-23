from base import *

HEAD = ['head']
def neck(p): return tube(p, [(0, -.1, 54.5), (0, 0, 59), (0, .8, 63), (0, 1.2, 67)], [3.3, 2.65, 2.7, 3.4], 14)
def skull(p):
    q = limb(p, None)
    crown = ellipsoid(p, (0, .9, 70.2), (5.0, 5.0, 3.7)); cheek = ellipsoid(q, (3.0, -1.2, 68.2), (2.6, 3.2, 2.7))
    bridge = oval(p, [(0, -1.2, 71.9), (0, -4.0, 69.9), (0, -6.6, 68.2)], [3.3, 1.9, .95], [1.7, 1.5, .95], 14)
    muzzle = ellipsoid(q, (.85, -5.2, 67.0), (1.3, 1.9, 1.2)); chin = ellipsoid(p, (0, -4.5, 65.8), (1.2, 1.7, .95))
    d = smin(crown, cheek, 1.5); d = smin(d, bridge, 1.3); d = smin(d, muzzle, .8); return smin(d, chin, .9)
def head(p): return smin(skull(p), neck(p), 1.0)
part('Head', head, (-7, -9, 54), (7, 7, 76), FUR, ['neck1', 'neck2', 'head'], .14, faces=6500)


face = Decal(skull, (4.9, -9, 75.6), (-.3, .9, -.78), (0, 0, 1))
EYE = 1.45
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


OPEN = [(-1.85, -1.0), (-1.2, .05), (-.2, .72), (1.0, 1.08), (2.15, 1.15), (2.15, .3), (1.6, -.62), (.5, -1.2), (-.8, -1.3)]
big = lambda f: lambda x, y: f(x / EYE, y / EYE) * EYE
eye = lambda x, y: outline(x, y, OPEN)
part('Eye white', lambda p: face(p, big(eye), .2, soft=.04), *face.bounds(4), IVORY, HEAD, .065, True, 800)
AT = (.05, -.12)
ring = lambda x, y, cx, cy, rx, ry: (np.hypot((x - cx) / rx, (y - cy) / ry) - 1) * min(rx, ry)
part('Iris', lambda p: face(p, big(lambda x, y: np.maximum(ring(x, y, *AT, 1.0, 1.25), eye(x, y) + .02)), .27, soft=.03), *face.bounds(3.2), IRIS, HEAD, .05, True, 600)
def slit(x, y):
    d = np.minimum(ring(x, y, *AT, .3, .95), np.abs(ring(x, y, *AT, 1.0, 1.25)) - .06); return np.maximum(d, eye(x, y) + .02)
part('Pupil', lambda p: face(p, big(slit), .34, soft=.03), *face.bounds(3.2), DARK, HEAD, .045, True, 700)
part('Eye glint', lambda p: face(p, big(lambda x, y: ring(x, y, -.32, .32, .27, .34)), .42, soft=.03), *face.bounds(1.8), CREAM, HEAD, .045, True, 250)
def lash(x, y):
    d = curve2(x, y, [(-2.15, -1.3), (-1.25, .15), (-.2, .86), (1.0, 1.24), (2.2, 1.3), (3.3, 1.75)], [.06, .24, .3, .32, .28, .02], 18)
    return np.minimum(d, curve2(x, y, [(2.2, 1.1), (2.0, .1), (1.4, -.8), (.3, -1.32), (-1.1, -1.4)], [.16, .1, .07, .07, .03], 14))
part('Lashes', lambda p: face(p, big(lash), .44, soft=.05), *face.bounds(5), DARK, HEAD, .06, True, 1300)
def brow(p):
    x, y, n = face.local(p); s = curve2(x, y, [(-3.0, -.6), (-1.8, 1.45), (.2, 2.6), (2.4, 3.1), (4.6, 3.7)], [.1, .36, .42, .34, .03], 18)
    return smax(smax(skull(p) - .5, s, .4), -(skull(p) + .4), .1)
part('Brow', brow, *face.bounds(5.4), FUR, HEAD, .085, True, 1300)
part('Blush', lambda p: face(p, lambda x, y: np.min([curve2(x, y, [(1.7 + i * .55, -2.3 + i * .14), (1.35 + i * .55, -3.1 + i * .14)], [.07, .02], 3) for i in range(4)], 0), .13, soft=.03), *face.bounds(5.2), CREAM, HEAD, .055, True, 350)

nose = Decal(skull, (0, -12, 68.15), (0, 1, -.05), (0, 0, 1))
part('Nose', lambda p: nose(p, lambda x, y: np.maximum(np.abs(x) * .8 - .56 - .5 * np.clip(y, -1, .5), np.abs(y) - .45), .32, soft=.25), *nose.bounds(1.8), NOSE, HEAD, .055, faces=700)
def smile(p):
    x, y, z = p.T; a = np.abs(x); path = 66.9 - .75 * np.sin(np.clip(a / 1.9, 0, 1) * np.pi) * .7 + .35 * np.clip(a - 1.3, 0, 2)
    line = np.minimum(np.abs(z - path) - .075, np.maximum(a - .075, np.abs(z - 67.4) - .5))
    return smax(smax(np.abs(skull(p)) - .1, np.maximum(line, a - 2.7), .03), y + 3.6, .05)
part('Mouth line', smile, (-3.2, -9, 65), (3.2, -3.4, 68.8), DARK, HEAD, .065, faces=900)
def whiskers(side_y, tips, name):
    for i, (start, mid, end) in enumerate(tips):
        ready(f'Whisker {name} {i}', *blade([start, mid, end], [.26, .24, .04], [.2, .18, .04], lambda c, u: A(0, -.3, 1), 14, 6), CREAM, HEAD, True)
whiskers(0, [((2.0, -5.7, 67.7), (5.8, -6.2, 68.6), (10.0, -4.4, 68.6)), ((2.1, -5.4, 67.2), (6.0, -5.2, 67.4), (10.4, -2.8, 66.6)), ((2.0, -5.2, 66.6), (5.4, -4.5, 66.3), (9.0, -1.9, 64.8))], 'long')
