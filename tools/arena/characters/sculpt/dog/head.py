from base import *

SKULL = A(0, .6, 69.4)
NECK = [(0, 1.0, 55), (0, 1.4, 59.5), (0, 1.2, 64), (0, .8, 67)]
def head(p):
    q = limb(p, None)
    neck = tube(p, NECK, [4.4, 3.8, 3.8, 4.0], 14)
    skull = ellipsoid(p, SKULL, (5.3, 6.0, 4.9))
    cheek = ellipsoid(q, (2.9, -1.8, 67.2), (2.9, 3.7, 3.2))
    muzzle = oval(p, [(0, -3.2, 67.7), (0, -6.8, 67.5), (0, -10, 67.2), (0, -11.8, 66.9)], [3.7, 3.15, 2.75, 2.0], [3.0, 2.55, 2.25, 1.6], 26)
    chops = ellipsoid(q, (1.35, -9.0, 65.7), (1.75, 2.9, 1.9))
    jaw = tube(p, [(0, -3, 64.6), (0, -6.6, 64.2), (0, -9.4, 64.4)], [2.6, 1.9, 1.3], 8)
    d = smin(skull, neck, 1.6); d = smin(d, cheek, 1.4); d = smin(d, muzzle, 1.5)
    return smin(smin(d, chops, .7), jaw, .8)
BONES = ['neck1', 'neck2', 'neck3', 'head']
HEAD = ['head']
part('Head and neck', head, (-7, -14.5, 53.5), (7, 8, 76), TAN, BONES, .17, faces=6000)


def white(p):
    x, y, z = p.T; a = np.abs(x)
    blaze = np.maximum(a - np.interp(y, [-7, -4.6, -2, 1, 4, 6.6], [2.4, 1.5, 1.25, 1.35, 1.15, .5]), 68 - z)
    snout = (y + 5.4 - .5 * (67.6 - z) + .1 * a) * .87
    throat = np.maximum(z - 65.6 - .25 * y, y + .4 - .5 * np.abs(np.mod(z * .55, 1) - .5))
    return union(.9, blaze, snout, throat)
part('Face blaze', lambda p: smax(smax(head(p) - .13, white(p), .05), -(head(p) + .5), .1), (-7, -14.5, 53.5), (7, 8, 76), WHITE, BONES, .13, faces=5000)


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


OUT = unit((.52, -.62, .62)); BIG = 1.24
face = Decal(head, A(3.15, -3.5, 71.9) + OUT * 6, -OUT, (0, 0, 1))
if face.s[1] > 0: face.s = -face.s
def on_face(p, shape, lift, soft=.04, deep=3): return face(p, lambda x, y: shape(x / BIG, y / BIG) * BIG, lift, soft=soft, deep=deep)

LID = [(1.7, -.45), (1.3, .4), (.4, 1.0), (-.6, 1.12), (-1.55, .6)]
OPEN = [(1.5, -.45), (1.1, .36), (.38, .92), (-.55, 1.02), (-1.4, .5), (-1.5, -.3), (-1.1, -1.0), (-.1, -1.32), (.9, -1.28), (1.35, -.95)]
eye = lambda x, y: outline(x, y, OPEN)
def lash(x, y):
    d = curve2(x, y, LID, [.04, .16, .22, .24, .2])
    for pts, r in (([(-1.2, .85), (-1.95, .8), (-2.6, 1.15)], [.2, .13, .01]), ([(-1.4, .5), (-1.95, .3), (-2.35, .4)], [.16, .1, .01])):
        d = np.minimum(d, curve2(x, y, pts, r, 8))
    return np.minimum(d, curve2(x, y, [(.9, -1.34), (0, -1.38), (-1.1, -1.06), (-1.55, -.45)], [.02, .06, .06, .02], 10))
IRIS_AT = (.12, -.12)
round_at = lambda x, y, cx, cy, rx, ry: (np.hypot((x - cx) / rx, (y - cy) / ry) - 1) * min(rx, ry)
iris = lambda x, y: np.maximum(round_at(x, y, *IRIS_AT, .82, 1.3), eye(x, y) + .02)
def dark(x, y):
    top = np.maximum(round_at(x, y, *IRIS_AT, .86, 1.34), .35 - y); ring = np.abs(round_at(x, y, *IRIS_AT, .82, 1.3)) - .06
    return np.maximum(np.minimum(np.minimum(round_at(x, y, IRIS_AT[0], IRIS_AT[1] - .05, .42, .8), top), ring), eye(x, y) + .02)
box = lambda r: face.bounds(r * BIG)
part('Eye white', lambda p: on_face(p, eye, .2), *box(2.4), PORCELAIN, HEAD, .07, True, 800)
part('Iris', lambda p: on_face(p, iris, .26, .03), *box(2.1), IRIS, HEAD, .06, True, 600)
part('Pupil', lambda p: on_face(p, dark, .32, .03), *box(2.1), INDIGO, HEAD, .055, True, 700)
part('Eye glint', lambda p: on_face(p, lambda x, y: np.minimum(round_at(x, y, -.25, .4, .33, .38), round_at(x, y, .5, -.72, .14, .17)), .41, .03), *box(1.7), PORCELAIN, HEAD, .055, True, 300)
part('Lashes', lambda p: on_face(p, lash, .36, .05), *box(3.2), INDIGO, HEAD, .07, True, 1500)
part('Brow lash', lambda p: on_face(p, lambda x, y: curve2(x, y, [(1.3, 1.7), (.5, 2.15), (-.6, 2.25), (-1.7, 1.75)], [.03, .13, .13, .02], 12), .22, .05), *box(3.4), INDIGO, HEAD, .07, True, 500)
part('Blush', lambda p: on_face(p, lambda x, y: np.min([curve2(x, y, [(-.9 - i * .5, -2.0 + i * .16), (-1.3 - i * .5, -2.8 + i * .16)], [.085, .02], 3) for i in range(3)], 0), .16, .03), *box(4), INDIGO, HEAD, .06, True, 400)

shut = lambda x, y: outline(x, y, [(a * 1.12, b * 1.12) for a, b in OPEN])
part('Lid shut', lambda p: on_face(p, shut, .46, .08), *box(2.8), TAN, HEAD, .07, True, 700)
part('Lid line', lambda p: on_face(p, lambda x, y: np.minimum(curve2(x, y, [(1.55, -.35), (.6, -.95), (-.6, -.95), (-1.7, -.2)], [.06, .2, .22, .06], 14), curve2(x, y, [(-1.3, -.55), (-1.9, -.7), (-2.3, -.6)], [.16, .1, .01], 6)), .6, .05), *box(2.8), INDIGO, HEAD, .065, True, 500)


def nose(p):
    q = limb(p, None); d = ellipsoid(p, (0, -11.7, 68.5), (2.0, 2.15, 1.5))
    d = smin(d, ellipsoid(q, (1.25, -11.8, 68.5), (1.3, 1.75, 1.25)), .5)
    d = smax(d, -(ellipsoid(q, (1.15, -13.75, 67.75), (.5, .75, .42))), .15)
    return d + .16 * bump(p[:, 0], .14) * (p[:, 1] < -12.8)
part('Nose', nose, (-3.2, -14.8, 65.8), (3.2, -8.8, 71), NOSE, HEAD, .085, faces=1800)

SMILE = [(.05, -12.4, 65.2), (1.7, -11.0, 65.0), (2.7, -8.6, 65.0), (3.5, -6.4, 65.7), (4.0, -5.3, 66.8)]
lips = project(head, spline(SMILE, 24), A(0, 0, 0) + (A(0, -7, 66) - spline(SMILE, 24)))[0]
def mouth(p):
    d = np.full(len(p), 1e9, np.float32); r = np.interp(np.arange(24), [0, 14, 21, 23], [.1, .16, .2, .05])
    for i in range(23): d = np.minimum(d, cone(p, lips[i], lips[i+1], r[i], r[i+1]))
    return d
part('Mouth line', mouth, (-.4, -13.4, 63), (5.2, -4, 68.6), INDIGO, HEAD, .08, True, 900)


def tuft(name, pts, widths, out, mat=TAN, mirror=True, bones=HEAD, flat=.6, n=20):
    w = list(widths) + [.03]; ready(name, *blade(pts, w, [q * flat for q in w[:-1]] + [.03], lambda c, u: A(out), n, 14, .8, .5), mat, list(bones), mirror)
tuft('Crown tuft middle', [(-.3, 4.4, 72.9), (0, 6.2, 72.2), (.7, 7.7, 70.6)], [2.3, 1.8], (0, .5, 1), WHITE, mirror=False)
tuft('Crown tuft side', [(2.0, 3.8, 72.6), (2.7, 5.6, 71.6), (3.5, 6.9, 69.8)], [2.2, 1.7], (.4, .5, 1))
tuft('Crown tuft low', [(1.2, 5.4, 70.9), (1.7, 6.9, 69.2), (2.1, 7.4, 67.0)], [2.2, 1.7], (.3, 1, .4))
tuft('Cheek tuft', [(4.7, -.8, 66.8), (5.7, .8, 64.9), (6.0, 2.7, 63.2)], [2.2, 1.6], (1, 0, .3))
tuft('Cheek tuft low', [(4.0, -1.2, 65.0), (4.7, .3, 63.2), (4.7, 2.0, 61.8)], [1.9, 1.3], (1, 0, 0))
