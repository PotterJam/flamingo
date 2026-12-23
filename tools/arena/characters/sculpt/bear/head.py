from base import *

HEAD = ['head']
CORE = A(0, -1.2, 67.6)
def skull(p):
    q = limb(p, None)
    d = ellipsoid(p, (0, -.6, 68.0), (8.9, 8.3, 7.3))
    d = smin(d, ellipsoid(q, (5.6, -3.4, 64.6), (4.6, 5.2, 4.6)), 2.4)
    d = smin(d, ellipsoid(q, (3.5, -5.6, 70.6), (3.4, 3.2, 2.2)), 1.8)
    return smin(d, tube(p, [(0, 1.0, 53.5), (0, .8, 58), (0, .2, 64)], [6.6, 6.9, 7.6], 10), 1.6)
def snout(p):
    d = oval(p, [(0, -5, 65.2), (0, -9, 65.2), (0, -12.0, 64.9), (0, -13.6, 64.6)], [5.3, 5.3, 4.8, 3.9], [4.5, 4.2, 3.7, 3.0], 24)
    chin = ellipsoid(p, (0, -10.2, 61.7), (3.2, 3.8, 1.9)); bridge = tube(p, [(0, -6, 69.4), (0, -10, 68.2), (0, -12.8, 67.0)], [2.6, 2.1, 1.6], 8)
    return smin(smin(d, chin, 1.2), bridge, 1.2)
def head(p): return smin(skull(p), snout(p), 1.1)
def tan(p):
    x, y, z = p.T; a = np.arctan2(x, z - 64.6); rag = np.abs(np.mod(a * 2.55 + .1 * np.sin(a * 5), 1) - .5) + .5 * np.abs(np.mod(a * 4.3 + .37, 1) - .5)
    low = step(np.abs(a), 1.4, 2.4)
    return ellipsoid(p, (0, -13.0, 63.4), (6.9, 8.2, 7.0)) - (.35 + .55 * low) * rag * 1.3
part('Head and neck', head, (-12, -19, 52.5), (12, 10, 77.5), FUR, ['head', 'neck1', 'neck2'], .17, faces=6500)
MUZZLE = lambda p: smax(head(p) - .16, tan(p), .06)
part('Muzzle', MUZZLE, (-8, -20, 56), (8, -4, 71.5), TAN, HEAD, .12, faces=4200)

def nose(p):
    d = smin(ellipsoid(p, (0, -14.0, 67.3), (2.75, 1.9, 1.5)), ellipsoid(p, (0, -14.7, 65.9), (1.35, 1.2, 1.5)), 1.0)
    return d
part('Nose', nose, (-4, -18.5, 62.8), (4, -11.5, 70), NOSE, HEAD, .09, faces=1800)
hole = Decal(nose, (1.55, -20, 66.6), (0, 1, 0), (0, 0, 1))
part('Nostril', lambda p: hole(p, lambda x, y: np.hypot(x / 1.25, y) - .42, .06, soft=.03), *hole.bounds(1.3), DARK, HEAD, .05, True, 250)

centre = ('to', (0, -9.5, 64.4))
SMILE = [(0, -19, 61.9), (1.8, -18.6, 61.1), (3.9, -15.4, 60.9), (6.4, -11.4, 61.9), (7.4, -9.0, 63.4)]
thread('Mouth line', MUZZLE, [SMILE, [(-x, y, z) for x, y, z in SMILE], [(0, -20, 64.6), (0, -20, 63.2), (0, -19, 61.8)]], centre, DARK, HEAD, 0, 0, .17, .02)

face = Decal(head, (5.0, -13.5, 77.0), (-.12, .72, -.72), (0, 0, 1))
if face.s[0] < 0: face.s = -face.s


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


LID = [(-2.1, -.95), (-1.1, .05), (.4, .95), (1.7, 1.35), (2.5, 1.2)]
OPEN = [(-1.95, -1.05), (-1.0, .0), (.4, .85), (1.6, 1.2), (2.15, .9), (2.0, -.2), (1.2, -1.25), (0, -1.6), (-1.2, -1.5)]
eye = lambda x, y: outline(x, y, OPEN)
IRIS_AT = (.05, -.35)
round_at = lambda x, y, cx, cy, rx, ry: (np.hypot((x - cx) / rx, (y - cy) / ry) - 1) * min(rx, ry)
iris = lambda x, y: np.maximum(round_at(x, y, *IRIS_AT, .98, 1.35), eye(x, y) + .02)
def lash(x, y):
    d = curve2(x, y, LID, [.12, .34, .42, .4, .3])
    d = np.minimum(d, curve2(x, y, [(2.0, 1.2), (2.7, .95), (3.3, 1.05)], [.3, .2, .02], 8))
    return np.minimum(d, curve2(x, y, [(-1.6, -1.45), (-.2, -1.75), (1.3, -1.4), (2.1, -.3)], [.05, .1, .1, .05], 10))
part('Eye white', lambda p: face(p, eye, .2, soft=.04), *face.bounds(3.2), WHITE, HEAD, .075, True, 800)
part('Iris', lambda p: face(p, iris, .27, soft=.03), *face.bounds(2.4), IRIS, HEAD, .06, True, 600)
part('Pupil', lambda p: face(p, lambda x, y: np.maximum(np.minimum(round_at(x, y, IRIS_AT[0], IRIS_AT[1], .5, .85), np.maximum(round_at(x, y, *IRIS_AT, 1.0, 1.38), .2 - y)), eye(x, y) + .02), .33, soft=.03), *face.bounds(2.4), DARK, HEAD, .055, True, 600)
part('Eye glint', lambda p: face(p, lambda x, y: np.minimum(round_at(x, y, -.35, .12, .36, .4), round_at(x, y, .45, -.9, .16, .2)), .42, soft=.03), *face.bounds(2), WHITE, HEAD, .05, True, 300)
part('Lashes', lambda p: face(p, lash, .5, soft=.05), *face.bounds(4.2), DARK, HEAD, .07, True, 1400)
thread('Scratches', head, [[(4.6 + i * 1.15, -13, 66.4 + i * .5), (5.3 + i * 1.15, -13, 65.2 + i * .5), (5.9 + i * 1.15, -13, 63.9 + i * .5)] for i in range(3)], (-.35, 1, 0), DARK, HEAD, 0, 0, .13, .02, True)
BROW = [(-2.9, -.4), (-1.7, 1.2), (.4, 2.3), (2.6, 2.9), (4.2, 2.5)]
def brow(p):
    x, y, n = face.local(p); s = curve2(x, y, BROW, [.3, .85, .8, .5, .04], 18)
    return smax(smax(head(p) - .55, s, .4), -(head(p) + .4), .1)
part('Brow', brow, *face.bounds(5.4), FUR, HEAD, .1, True, 1500)

EAR = A(8.5, 1.8, 74.4); EAR_N = unit(A(.3, -.6, .74)); EAR_U = unit(A(.62, .5, .6) - EAR_N * float(A(.62, .5, .6) @ EAR_N)); EAR_S = np.cross(EAR_U, EAR_N)
def ear_local(p): q = (p - EAR) / 1.22; return q @ EAR_S, q @ EAR_U, q @ EAR_N
def ear(p):
    x, y, n = ear_local(p); r = np.hypot(x, y - .5); a = np.arctan2(x, y)
    rag = .22 * np.abs(np.mod(a * 1.9 + .2, 1) - .5)
    shell_ = ellipsoid(np.stack([x, y - .5, n + .5], -1), (0, 0, 0), (4.1, 4.1, 2.0)) - rag
    bowl = ellipsoid(np.stack([x, y - .3, n - 1.6], -1), (0, 0, 0), (2.75, 2.75, 1.9))
    return smin(smax(shell_, -bowl, .4) * 1.22, tube(p, [EAR - EAR_U * 4.4 - EAR_N * .8, EAR - EAR_U * 1.8 - EAR_N * .7], [2.6, 2.3], 4), 1)
part('Ear', ear, (-.5, -7, 65.5), (18, 11, 84.5), FUR, ['ear', 'head'], .13, True, 2600)
def hollow(p):
    x, y, n = ear_local(p); a = np.arctan2(x, y - .2); rag = .5 * np.abs(np.mod(a * 2.1 + .2, 1) - .5) * step(-y, -.6, 1.2)
    return smax(smax(ear(p) - .07, np.hypot(x, y - .3) - 2.45 + rag * 1.6, .05), -n - .9, .05)
part('Ear hollow', hollow, (-.5, -7, 65.5), (18, 11, 84.5), DEEP, ['ear', 'head'], .11, True, 1200)
