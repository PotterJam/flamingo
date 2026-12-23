from base import *

ARMS = ['chest', 'spine', 'clavicle', 'upperarm', 'forearm']
def arm_axis(c):
    c = A(c); t1 = np.clip((c - SHOULDER) @ (ELBOW - SHOULDER) / float((ELBOW - SHOULDER) @ (ELBOW - SHOULDER)), 0, 1); a = SHOULDER + (ELBOW - SHOULDER) * t1
    t2 = np.clip((c - ELBOW) @ LOW_ARM, 0, 9); b = ELBOW + LOW_ARM * t2
    return a if np.linalg.norm(c - a) < np.linalg.norm(c - b) else b
core = lambda c: (0, 0, c[2])
K = .86
fold_at = lambda *rows: [on_arm(t, d, r * K) for t, d, r in rows]
ARM_FOLDS = [
    (fold_at((.22, -75, 3.47), (.42, -25, 3.47), (.6, 40, 3.36)), 1.1, .55, 1), (fold_at((.3, -95, 3.47), (.58, -55, 3.36), (.86, -30, 3.25)), 1.0, .5, 1),
    (fold_at((1.0, -30, 3.02), (.88, 25, 3.14), (.7, 75, 3.25)), 1.05, .6, -1), (fold_at((1.02, -20, 3.02), (1.03, 40, 3.14), (.95, 100, 3.14)), .9, .55, 1),
    (fold_at((1.05, -40, 2.91), (1.16, 15, 3.02), (1.34, 65, 2.91)), .9, .55, 1), (fold_at((1.36, 190, 2.91), (1.26, 130, 3.02), (1.12, 95, 3.02)), .9, .45, 1),
    (fold_at((.24, 250, 3.47), (.46, 205, 3.47), (.7, 160, 3.36)), 1.1, .5, -1), (fold_at((1.7, -30, 2.8), (1.58, 30, 2.9), (1.4, 80, 2.9)), .8, .5, -1),
    (fold_at((1.72, 60, 2.7), (1.62, 110, 2.8), (1.5, 160, 2.8)), .8, .45, 1), (fold_at((.34, 60, 3.6), (.52, 90, 3.5), (.78, 118, 3.3)), .8, .45, 1),
]
B = .92
body_at = lambda *rows: [A(x * B, y * B, z) for x, y, z in rows]
BODY_FOLDS = [
    (body_at((7.93, -3.45, 53), (6.55, -5.75, 51.6), (2.99, -6.44, 51.4)), 1.0, .5, -1), (body_at((8.05, -2.99, 51.6), (7.01, -4.83, 48.2), (6.9, -4.94, 44.6)), 1.1, .55, 1),
    (body_at((5.63, -4.83, 41.3), (5.4, -5.29, 43.6), (6.44, -4.6, 46.4)), .95, .52, 1), (body_at((2.76, -5.52, 41.3), (3.1, -5.75, 43.4), (3.91, -5.75, 45.4)), .8, .42, 1),
    (body_at((7.93, 3.68, 53), (5.98, 5.75, 50.6), (2.18, 6.21, 49.2)), 1.2, .6, 1), (body_at((7.82, 3.22, 51), (6.55, 4.83, 47.6), (4.83, 5.63, 44.6)), 1.15, .55, -1),
    (body_at((5.06, 5.06, 41.3), (4.14, 5.63, 44), (4.48, 5.75, 47)), 1.0, .5, 1),
]


def sleeve(p):
    d = tube(p, [SHOULDER - UP_ARM * .6, SHOULDER + UP_ARM * 5, ELBOW, CUFF], [3.15, 2.95, 2.6, 2.05], 16)
    for line, w, depth, lean in ARM_FOLDS: d = d + fold(p, line, arm_axis, w, depth * 1.5, lean)
    return d
def shell(p):
    q = limb(p, None); body = torso(p) - .7 - .5 * bump(p[:, 2] - 42.4, 1.6)
    d = smin(body, sleeve(q), 1.5)
    for line, w, depth, lean in BODY_FOLDS: d = d + fold(q, line, core, w, depth * 1.5, lean)
    return smin(d, np.minimum(torso(p) - .38, tube(q, [SHOULDER - UP_ARM * .6, ELBOW, CUFF], [2.5, 1.9, 1.5], 8)), .25)
def jacket(p):
    x, y, z = p.T
    d = shell(p) - .2 * step(1.1 - np.abs(x), 0, .14) * step(-y, 0, 1)
    d = smax(d, -(torso(p) - .25), .12); d = smax(d, 40.4 - z, .3)
    d = smax(d, -(ellipsoid(p, (0, .2, 60.6), (4.2, 3.9, 4.6))), .4)
    return smax(d, (limb(p, None) - CUFF) @ LOW_ARM, .3)
part('Jacket', jacket, (-24.5, -8.5, 39), (24.5, 8.5, 62.5), PLUM, ARMS, .15, faces=15000)

def band(p):
    rib = .12 * bump(np.sin(np.arctan2(p[:, 1], p[:, 0]) * 22), .45)
    return smax(smax(torso(p) - .95 + rib, np.abs(p[:, 2] - 39.9) - 1.2, .25), -(torso(p) - .2), .1)
part('Jacket hem', band, (-8.5, -7.5, 38), (8.5, 7.5, 41.6), WELT, ['spine', 'pelvis'], .13, faces=2600)
def cuffed(p, at, half, r):
    c = CUFF + LOW_ARM * at; t = (p - c) @ LOW_ARM; far = norm(p - c - t[:, None] * LOW_ARM)
    return smax(np.hypot(np.maximum(np.abs(t) - half, 0), np.maximum(far - r, 0)) - .25, -(far - r + .8), .12)
CUFF_BOX = ((16, -4, 38.5), (25.5, 4.5, 48.5))
part('Cuff', lambda p: cuffed(p, .5, .85, 2.0), *CUFF_BOX, WELT, ['forearm'], .11, True, 1300)
part('Cuff braid', lambda p: cuffed(p, -.75, .3, 2.25), *CUFF_BOX, GILT, ['forearm'], .1, True, 1100)
part('Shirt', lambda p: smax(torso(p, -.7), 38.6 - p[:, 2], .3), (-8.5, -5.6, 38), (8.5, 5.6, 60), DARK, ['chest', 'spine'], .22, faces=1800)

placket = lambda p: smax(smax(jacket(p) - .16, np.abs(p[:, 0]) - .34, .06), p[:, 1] + .5, .1)
part('Zip', lambda p: smax(smax(placket(p), p[:, 2] - 56.5, .1), 41 - p[:, 2], .1), (-1.2, -7.6, 40), (1.2, -1, 58), GILT, ['chest', 'spine'], .09, faces=900)
clasp = Decal(lambda p: shell(p) - .3, (0, -10, 54.9), (0, 1, 0), (0, 0, 1))
part('Clasp', lambda p: clasp(p, lambda x, y: box2(x, y, 2.6, 2.3, .35), .55, deep=3) + .22 * bump(clasp.local(p)[1] - .2, .12), *clasp.bounds(2.4), GILT, ['chest'], .08, faces=900)


rail = lambda p: 4.5 + .055 * (p[:, 2] - 42) + .5 * step(p[:, 1], -2, 4)
def strap(p, lift=.42, wide=1.0):
    q = limb(p, None); d = smax(shell(p) - lift, np.abs(q[:, 0] - rail(q)) - wide, .12)
    return smax(smax(d, -(shell(p) + .3), .05), 41.4 - p[:, 2], .1)
part('Strap', strap, (2.4, -8.5, 41), (8.2, 8.5, 62), HIDE, ['chest', 'spine', 'clavicle'], .11, True, 3400)
def crossbar(p): return smax(smax(smax(shell(p) - .38, np.abs(p[:, 2] - 48.6) - .95, .1), 1 - p[:, 1], .1), smax(-(shell(p) + .3), np.abs(p[:, 0]) - 5.2, .05), .05)
part('Strap cross', crossbar, (-6, 1, 46.8), (6, 8.5, 50.4), HIDE, ['chest', 'spine'], .12, faces=1100)
rig_ = Decal(shell, (5.2, -10, 52.3), (0, 1, 0), (.05, 0, 1))
def buckle(p):
    outer = rig_(p, lambda x, y: box2(x, y, 3.4, 2.7, .45), .95, deep=3); hole = rig_(p, lambda x, y: np.minimum(box2(x, y + .62, 2.3, .62, .15), box2(x, y - .62, 2.3, .62, .15)), 3, sink=-.6, deep=4)
    return smax(outer, -hole, .06)
part('Buckle', buckle, *rig_.bounds(3.2), NICKEL, ['chest', 'clavicle'], .08, True, 1400)
tab = Decal(shell, (4.7, -10, 46.2), (0, 1, 0), (0, 0, 1))
part('Strap keeper', lambda p: tab(p, lambda x, y: box2(x, y, 2.6, .9, .2), .72, deep=3), *tab.bounds(2.2), NICKEL, ['chest', 'spine'], .08, True, 500)

shoulder_top = Decal(sleeve, (13.2, .4, 66), (0, 0, -1), (0, -1, 0))
part('Epaulette', lambda p: shoulder_top(p, lambda x, y: box2(x, y, 5.2, 3.5, .9), .34, deep=3), *shoulder_top.bounds(4.2), WELT, ['clavicle', 'upperarm'], .11, True, 1000)
part('Epaulette braid', lambda p: shoulder_top(p, lambda x, y: np.abs(box2(x, y, 4.7, 3.0, .8)) - .22, .5, deep=3), *shoulder_top.bounds(4.2), GILT, ['clavicle', 'upperarm'], .085, True, 1100)
moon = Decal(shell, (0, 10, 52.8), (0, -1, 0), (0, 0, 1))
part('Back moon', lambda p: moon(p, lambda x, y: np.maximum(np.hypot(x, y) - 1.9, 1.55 - np.hypot(x - .85, y - .5)), .22, deep=3), *moon.bounds(2.8), GILT, ['chest'], .08, faces=600)

teeth = ([A(9.4, .2, 51), A(9, -.2, 48), A(9, -.2, 45), A(9, -.2, 41.6)],)
thread('Side seam', shell, teeth, (-1, 0, 0), DARK, ARMS, 0, 0, .06, 0, True)
for off in (-.68, .68):
    thread(f'Strap stitching {off}', lambda p: strap(p), [[A(4.6 + .055 * (z - 42) + off, -10, z) for z in np.linspace(42, 57, 9)]], (0, 1, 0), CREAM, ['chest', 'spine', 'clavicle'], .5, .32, .06, .02, True)
thread('Yoke stitching', shell, [[A(x, 10, 55.2 - .015 * x * x) for x in np.linspace(-6.6, 6.6, 9)]], (0, -1, 0), GILT, ARMS, .55, .32, .06, .02)


def collar(p, inner=0., rise=0., thick=.42):
    x, y, z = p.T; y = y - .6; h = z - 56.6 + y * -.1; a = np.degrees(np.arctan2(np.abs(x), -y)); r = np.hypot(x * .97, y * 1.04)
    top = 5.9 + .9 * step(a, 70, 160) + rise; R = 5.3 + .42 * np.clip(h, -1, 7) + .5 * step(h, 1, 6) * step(a, 100, 30) - inner
    d = smax(smax(np.abs(r - R) - thick, h - top, .16), -.9 - h, .3)
    return smax(d, (30 + 2.0 * np.clip(h, 0, 7) - a) * r * np.pi / 180, .16) * .9
COLLAR_BOX = ((-11.5, -10.5, 55), (11.5, 12, 66.5))
def rim_(p):
    x, y, z = p.T; y = y - .6; h = z - 56.6 + y * -.1; a = np.degrees(np.arctan2(np.abs(x), -y)); r = np.hypot(x * .97, y * 1.04)
    return np.minimum(5.9 + .9 * step(a, 70, 160) - h, (a - 30 - 2.0 * np.clip(h, 0, 7)) * r * np.pi / 180)
part('Collar', lambda p: smax(collar(p), .3 - rim_(p), .1), *COLLAR_BOX, PLUM, ['chest'], .12, faces=4000)
part('Collar lining', lambda p: smax(collar(p, .5, -.6, .3), 1.2 - rim_(p), .1), *COLLAR_BOX, DARK, ['chest'], .14, faces=2200)
def trim(p): return smax(collar(p, 0, .12, .68), rim_(p) - 1.6, .1)
part('Collar braid', trim, *COLLAR_BOX, GILT, ['chest'], .1, faces=4600)
snap = Decal(collar, (11, -6.4, 60.6), (-.86, .5, 0), (0, 0, 1))
part('Collar snap', lambda p: snap(p, lambda x, y: np.hypot(x, y) - .82, .62, soft=.3), *snap.bounds(1.9), NICKEL, ['chest'], .06, True, 700)
