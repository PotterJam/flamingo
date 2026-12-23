from base import *

HEAD = ['head']
AXIS = unit(A(0, -.8, .6)); LIFT = unit(A(0, .6, .8)); DISC = A(0, -11.7, 68.7)
def head(p):
    q = limb(p, None)
    d = union(2.6, ellipsoid(p, (0, .8, 69.6), (8.2, 7.5, 6.8)), ellipsoid(p, (0, -2.6, 69.6), (7.3, 5.6, 5.6)), ellipsoid(q, (4.6, -1.4, 65.4), (4.5, 5.6, 4.4)))
    d = smin(d, tube(p, [(0, -4.4, 66.8), (0, -7.4, 67.2), (0, -9.4, 67.7)], [5.4, 4.7, 4.0], 12), 1.8)
    d = smin(d, ellipsoid(p, (0, -6.2, 63.2), (3.7, 4.4, 2.5)), 1.4)
    ridge = tube(q, [A(2.0, -6.4, 74.2), A(4.4, -5.6, 74.9), A(6.8, -3.2, 74.0)], [.4, .7, .5], 8)
    d = smin(smin(d, ridge, 1.4), tube(p, [(0, .8, 55), (0, .4, 60), (0, .4, 64)], [5.8, 6.0, 6.2], 6), 1.8)
    return smax(d, (p - DISC) @ AXIS + .4, .2)
part('Head', head, (-11, -17, 54), (11, 10, 78), SKIN, ['neck', 'head'], .17, faces=6500)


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


face = Decal(head, (4.5, -13, 74.6), (-.14, 1, -.5), (0, 0, 1))
OPEN = [(-2.1, -.95), (-1.35, .55), (.1, 1.45), (1.6, 1.3), (2.5, .35), (1.9, -.75), (.5, -1.35), (-1.0, -1.35)]
eye = lambda x, y: outline(x, y, OPEN)
round_at = lambda x, y, cx, cy, rx, ry: (np.hypot((x - cx) / rx, (y - cy) / ry) - 1) * min(rx, ry)
IRIS_AT = (-.05, .02)
part('Eye white', lambda p: face(p, eye, .2, soft=.04, deep=3.4), *face.bounds(3.2), CUFFS, HEAD, .075, True, 900)
part('Iris', lambda p: face(p, lambda x, y: np.maximum(round_at(x, y, *IRIS_AT, 1.12, 1.45), eye(x, y) + .02), .28, soft=.03, deep=3.4), *face.bounds(2.4), IRIS, HEAD, .06, True, 600)
def dark(x, y):
    top = np.maximum(round_at(x, y, *IRIS_AT, 1.14, 1.47), .5 - y); ring = np.abs(round_at(x, y, *IRIS_AT, 1.12, 1.45)) - .06
    return np.maximum(np.minimum(np.minimum(round_at(x, y, IRIS_AT[0], IRIS_AT[1] - .05, .5, .82), top), ring), eye(x, y) + .02)
part('Pupil', lambda p: face(p, dark, .34, soft=.03, deep=3.4), *face.bounds(2.4), NAVY, HEAD, .05, True, 700)
part('Eye glint', lambda p: face(p, lambda x, y: np.minimum(round_at(x, y, -.42, .5, .4, .45), round_at(x, y, .5, -.7, .16, .2)), .43, soft=.03, deep=3.4), *face.bounds(2), CUFFS, HEAD, .05, True, 300)
def lash(x, y):
    d = curve2(x, y, [(-2.35, -1.25), (-1.5, .55), (.05, 1.62), (1.65, 1.5), (2.65, .55)], [.05, .2, .28, .3, .24])
    for pts, r in (([(2.2, 1.0), (3.1, 1.1), (4.1, 1.75)], [.26, .18, .01]), ([(2.5, .6), (3.3, .5), (4.1, .7)], [.2, .12, .01]), ([(1.7, 1.45), (2.5, 1.9), (3.3, 2.7)], [.18, .1, .01])): d = np.minimum(d, curve2(x, y, pts, r, 8))
    return np.minimum(d, curve2(x, y, [(-1.2, -1.42), (.4, -1.5), (1.9, -.95)], [.03, .1, .05], 10))
part('Lashes', lambda p: face(p, lash, .5, soft=.05, deep=3.6), *face.bounds(5), NAVY, HEAD, .07, True, 1500)
part('Brow line', lambda p: face(p, lambda x, y: curve2(x, y, [(-2.9, 1.3), (-1.4, 2.7), (.8, 3.55), (3.4, 3.2)], [.04, .2, .24, .03], 12), .2, soft=.05, deep=4.5), *face.bounds(5.2), NAVY, HEAD, .08, True, 500)
part('Shut lid', lambda p: face(p, lambda x, y: eye(x, y) - .35, .62, soft=.1, deep=3.6), *face.bounds(3.8), SKIN, HEAD, .09, True, 800)
part('Shut lash', lambda p: face(p, lambda x, y: np.minimum(curve2(x, y, [(-2.2, -.5), (-.8, -1.2), (.9, -1.15), (2.6, -.1)], [.1, .3, .34, .2], 12), np.minimum(curve2(x, y, [(2.2, -.5), (3.0, -.7), (3.8, -.4)], [.24, .16, .01], 6), curve2(x, y, [(1.5, -.95), (2.1, -1.4), (2.8, -1.6)], [.22, .14, .01], 6))), .84, soft=.05, deep=3.8), *face.bounds(4.8), NAVY, HEAD, .07, True, 700)
cheek = Decal(head, (16, -7.4, 66.6), (-1, .45, 0), (0, 0, 1))
part('Blush', lambda p: cheek(p, lambda x, y: np.min([curve2(x, y, [(-1.6 + i * 1.05, .9), (-2.1 + i * 1.05, -.7)], [.13, .03], 3) for i in range(4)], 0), .14, soft=.03, deep=3), *cheek.bounds(3.4), WELL, HEAD, .07, True, 400)


def plate(p):
    q = p - DISC; n, x, v = q @ AXIS, q[:, 0], q @ LIFT
    wide = 5.3 - .16 * v; r = np.hypot(x / wide, (v + .06 * x * x * .3) / 3.95); edge = (r - 1) * 3.9
    dish = .34 * np.clip(1 - r, 0, 1) * 1.4
    return smax(edge, np.abs(n + dish * (n > 0)) - .95, .75)
part('Snout', plate, (-6.4, -17, 63), (6.4, -7, 74.6), SNOUT, HEAD, .11, faces=2600)
def nostril(p):
    q = limb(p, None) - DISC; n, x, v = q @ AXIS, q[:, 0], q @ LIFT; tilt = x - 1.95 + .16 * v
    return smax(smax(np.abs(plate(p)) - .1, (np.hypot(tilt / .74, (v - .1) / 1.45) - 1) * .6, .04), -n, .05)
part('Nostril', nostril, (-3.6, -16, 65), (3.6, -9, 73.4), NAVY, HEAD, .07, faces=700)
wrinkle = lambda k, w: [A(x, -8.6 + k + .055 * x * x, 80) for x in np.linspace(-w, w, 9)]
thread('Snout seam', head, [wrinkle(0, 2.7), wrinkle(1.3, 2.0)], (0, 0, -1), WELL, HEAD, 0, 0, .13, .03)
thread('Mouth seam', head, [[A(0, -11.0, 50), A(2.8, -10.0, 50), A(4.8, -8.2, 50)]], (0, 0, 1), NAVY, HEAD, 0, 0, .1, .04, True)
smirk = [A(5.6, -10, 62.6), A(7.5, -8.5, 63.0), A(9, -6.4, 64.2), A(10, -4.6, 65.6)]
thread('Mouth corner seam', head, [smirk], ('to', (0, -3, 65)), NAVY, HEAD, 0, 0, .13, .04, True)


def leaf(path, front, back, thick, outward, n=44, sides=22, cup=None, shift=0.):
    c = spline(path, n); u = np.linspace(0, 1, n); f, b, h = (np.interp(u, np.linspace(0, 1, len(q)), q) for q in (front, back, thick)); verts, faces = [], []
    for i in range(n):
        T = unit(c[min(i+1, n-1)] - c[max(i-1, 0)]); O = A(outward(u[i])); O = unit(O - T * float(O @ T)); S = np.cross(T, O); S = S if S[1] < 0 or u[i] > .6 else -S
        for j in range(sides):
            a = 2 * np.pi * j / sides; x, y = np.cos(a), np.sin(a); y = np.sign(y) * abs(y) ** 1.2
            verts.append(c[i] + S * x * (f[i] if x > 0 else b[i]) + O * (y * h[i] / 2 + shift + (cup(u[i], x) if cup else 0)))
    for i in range(n - 1):
        for j in range(sides): k = (j + 1) % sides; faces.append((i*sides+j, i*sides+k, (i+1)*sides+k, (i+1)*sides+j))
    for ring, tip, flip in ((0, c[0], False), (n - 1, c[-1], True)):
        verts.append(tip); t = len(verts) - 1
        for j in range(sides): a, b_ = ring * sides + j, ring * sides + (j + 1) % sides; faces.append((a, b_, t) if flip else (b_, a, t))
    return np.array(verts, np.float32), faces
EAR = [(4.6, 2.4, 72.4), (6.8, 3.2, 74.8), (9.2, 3.2, 76.3), (11.6, 2.2, 76.6), (13.8, -.4, 75.2), (15.2, -3.8, 72.8), (16.2, -7.4, 70.0)]
FRONT_EDGE = [3.2, 4.4, 5.0, 5.2, 4.6, 2.9, .05]
BACK_EDGE = [3.2, 4.4, 5.0, 4.8, 3.9, 2.4, .05]
def over(u): t = float(step(np.float32(u), .5, .66)); return (-.3 * (1 - t) + .92 * t, .62 * (1 - t) + .3 * t, .84 - .34 * t)
bend = lambda u, x: -.55 * x * x * np.sin(np.pi * min(1, u * 1.3)) + .25 * np.sin(x * 5 + u * 6) * u * (1 - u)
EARS = ['ear1', 'ear2']
def ear(name, front, back, sides=(True,)):
    v, f = leaf(EAR, front, back, [1.6, 1.3, 1.1, 1.1, 1.0, .8, .1], over, cup=bend)
    w, g = leaf(EAR, [a * .92 + 2.1 * k for a, k in zip(front, (0, .6, 1, 1, .7, .4, 0))], [a * .8 for a in back], [1.2, 1.0, .8, .8, .7, .5, .05], over, cup=bend, shift=-.62)
    ready(name, v, f, SKIN, EARS, True); ready(name + ' well', w, g, WELL, EARS, True)
ear('Ear', FRONT_EDGE, BACK_EDGE)
def crease():
    v, _ = leaf(EAR, FRONT_EDGE, BACK_EDGE, [1.6, 1.3, 1.1, 1.1, 1.0, .8, .1], over, cup=bend, n=88, sides=44); v = v[:88 * 44].reshape(88, 44, 3)
    pts = [v[int(round(88 * (.56 + .1 * t))), int(round(1 + 20 * (.5 - .5 * t)))] for t in np.linspace(-1, 1, 15)]
    return blade(pts, [.05, .34, .4, .34, .05], [.3, .5, .5, .5, .3], lambda c, u: A(.2, .1, 1), 24, 8)
ready('Ear crease seam', *crease(), WELL, EARS, True)
def bitten(edge, at, deep, n=44):
    u = np.linspace(0, 1, n); e = np.interp(u, np.linspace(0, 1, len(edge)), edge); a = np.abs(u - at) / .075; tooth = np.clip(1 - a, 0, 1) * (1 + .25 * np.sin(u * 90)); return list(e * (1 - deep * tooth))
ear('Nicked ear', FRONT_EDGE, bitten(BACK_EDGE, .56, .8))
ear('Torn ear', bitten(FRONT_EDGE, .74, .85), [a * (1 if i < 26 else .55 + .25 * (i % 3 == 0)) for i, a in enumerate(bitten(BACK_EDGE, .5, .95))])


def lock(name, path, widths, bones, mat, out=(0, .4, 68), flat=.62, n=24):
    c = spline(path, n); w = [*widths, .03]
    ready(name, *blade(path, w, [q * flat for q in widths] + [.03], lambda c, u: c - A(out), n, 14, .8, .5), mat, bones)
part('Tuft root', lambda p: ellipsoid(p, (-.2, 1.2, 75.4), (1.7, 1.9, 1.7)), (-3, -2, 73), (3, 4.4, 78), HAIR, ['tuft', 'head'], .16, faces=400)
def strand(turn, reach, up, x=0., y=0., wide=2.4, swirl=2.2):
    t = np.radians(turn); d = A(np.sin(t), -np.cos(t), 0); side = A(np.cos(t), np.sin(t), 0); base = A(x, y, 75.2)
    return [base, base + d * reach * .3 + A(0, 0, up * .8), base + d * reach * .7 + side * swirl * .35 + A(0, 0, up), base + d * reach + side * swirl + A(0, 0, up * .62)], [wide, wide * 1.12, wide * .72]
TUFT = {'a': strand(-70, 4.8, 2.4, -.4, .8, 1.7), 'b': strand(-38, 6.0, 3.4, -.3, .4, 2.0), 'c': strand(-6, 5.3, 3.8, .2, .4, 1.8, 2.0), 'd': strand(34, 3.4, 2.7, .6, .8, 1.4, 1.3),
        'f': strand(204, 4.8, 2.4, -.2, 2.0, 1.8), 'g': strand(166, 3.4, 2.1, .5, 1.9, 1.5, 1.1)}
for name, (path, widths) in TUFT.items(): lock('Tuft ' + name, path, widths, ['tuft', 'head'], HAIR)
rng = np.random.default_rng(5)
for i, a in enumerate(np.radians([-72, -50, -29, -9, 12, 32, 52, 74])):
    d = A(np.sin(a), np.cos(a), 0); r = 6.4; j = rng.uniform(-.6, .6)
    lock(f'Bristle {i}', [A(0, .6, 0) + d * r + A(0, 0, 71.5 + j), A(0, .6, 0) + d * (r + 1.9) + A(0, 0, 70.0 + j), A(0, .6, 0) + d * (r + 2.6 + j * .6) + A(d[1] * .8, 0, 67.6), A(0, .6, 0) + d * (r + 3.1 + j * .6) + A(d[1] * 1.6, 0, 65.0)], [2.9, 2.9, 1.7], HEAD, SKIN)
for s, tag in ((1, 'left'), (-1, 'right')):
    for i, (y, z, l) in enumerate(((-.2, 64.8, 2.0), (2.6, 64.2, 2.4))): lock(f'Bristle cheek {tag} {i}', [(s * 7.0, y - 1.4, z + 1.6), (s * 8.6, y - .4, z + .6), (s * (8.8 + l * .5), y + .9, z - .6), (s * (8.6 + l * .75), y + 2.3, z - 2.0)], [2.5, 2.3, 1.3], HEAD, SKIN)
