from base import *

ARMS = ['chest', 'spine', 'clavicle', 'upperarm', 'forearm']
def arm_axis(c):
    c = A(c); t1 = np.clip((c - SHOULDER) @ (ELBOW - SHOULDER) / float((ELBOW - SHOULDER) @ (ELBOW - SHOULDER)), 0, 1); a = SHOULDER + (ELBOW - SHOULDER) * t1
    t2 = np.clip((c - ELBOW) @ LOW_ARM, 0, 10); b = ELBOW + LOW_ARM * t2
    return a if np.linalg.norm(c - a) < np.linalg.norm(c - b) else b
core = lambda c: (0, 0, c[2])

ARM_FOLDS = [
    ([on_arm(.22, -75, 3.47), on_arm(.42, -25, 3.47), on_arm(.6, 40, 3.36)], 1.25, .62, 1),
    ([on_arm(.3, -95, 3.47), on_arm(.58, -55, 3.36), on_arm(.86, -30, 3.25)], 1.1, .58, 1),
    ([on_arm(1.0, -30, 3.02), on_arm(.88, 25, 3.14), on_arm(.7, 75, 3.25)], 1.15, .66, -1),
    ([on_arm(1.02, -20, 3.02), on_arm(1.03, 40, 3.14), on_arm(.95, 100, 3.14)], 1.0, .58, 1),
    ([on_arm(1.05, -40, 2.91), on_arm(1.16, 15, 3.02), on_arm(1.34, 65, 2.91)], 1.0, .6, 1),
    ([on_arm(1.36, 190, 2.91), on_arm(1.26, 130, 3.02), on_arm(1.12, 95, 3.02)], 1.0, .48, 1),
    ([on_arm(.24, 250, 3.47), on_arm(.46, 205, 3.47), on_arm(.7, 160, 3.36)], 1.2, .58, -1),
    ([on_arm(1.0, 235, 3.02), on_arm(.92, 190, 3.14), on_arm(.78, 150, 3.25)], 1.05, .5, 1),
]
ARM_FOLDS += [
    ([on_arm(.72, 95, 3.2), on_arm(.6, 40, 3.3), on_arm(.36, 5, 3.4)], .8, .5, -1), ([on_arm(1.0, 60, 3), on_arm(1.12, 85, 3), on_arm(1.3, 120, 2.9)], .8, .5, -1),
    ([on_arm(.34, 60, 3.6), on_arm(.52, 90, 3.5), on_arm(.78, 118, 3.3)], .8, .48, 1), ([on_arm(1.38, -40, 2.8), on_arm(1.28, 10, 2.9), on_arm(1.12, 40, 3)], .7, .5, -1),
]
ARM_FOLDS += [
    ([on_arm(1.76, -30, 2.6), on_arm(1.66, 30, 2.7), on_arm(1.5, 85, 2.8)], .85, .55, -1), ([on_arm(1.78, 70, 2.6), on_arm(1.7, 125, 2.7), on_arm(1.55, 180, 2.8)], .85, .5, -1),
    ([on_arm(1.5, -20, 2.8), on_arm(1.6, -70, 2.7), on_arm(1.74, -120, 2.6)], .8, .5, 1), ([on_arm(1.82, 10, 2.5), on_arm(1.76, 60, 2.6), on_arm(1.68, 110, 2.7)], .6, .4, -1),
]
BODY_FOLDS = [
    ([A(7.93, -3.45, 53), A(6.55, -5.75, 51.6), A(2.99, -6.44, 51.4)], 1.0, .5, -1), ([A(8.05, -2.99, 51.6), A(7.01, -4.83, 48.2), A(6.9, -4.94, 44.6)], 1.1, .55, 1),
    ([A(5.63, -4.83, 41.3), A(5.4, -5.29, 43.6), A(6.44, -4.6, 46.4)], .95, .52, 1), ([A(2.76, -5.52, 41.3), A(3.1, -5.75, 43.4), A(3.91, -5.75, 45.4)], .8, .42, 1),
    ([A(7.93, 3.68, 53), A(5.98, 5.75, 50.6), A(2.18, 6.21, 49.2)], 1.2, .6, 1), ([A(7.82, 3.22, 51), A(6.55, 4.83, 47.6), A(4.83, 5.63, 44.6)], 1.15, .55, -1),
    ([A(5.06, 5.06, 41.3), A(4.14, 5.63, 44), A(4.48, 5.75, 47)], 1.0, .5, 1), ([A(1.49, 5.63, 41.3), A(.9, 5.1, 43.4), A(1.72, 5.98, 46)], .85, .42, -1),
]


def sleeve(p):
    d = tube(p, [SHOULDER - UP_ARM * .6, SHOULDER + UP_ARM * 5, ELBOW, ELBOW + LOW_ARM * 4.5, CUFF], [4.1, 3.75, 3.35, 3.0, 2.5], 16)
    for line, w, depth, lean in ARM_FOLDS: d = d + fold(p, line, arm_axis, w * 1.0, depth * 1.7, lean)
    return d
def shell(p):
    q = limb(p, None); x, y, z = p.T
    body = torso(p, 0) - .8 - .7 * bump(z - 42.6, 1.6)
    d = smin(body, sleeve(q), 1.7)
    for line, w, depth, lean in BODY_FOLDS: d = d + fold(q, line, core, w * 1.0, depth * 1.6, lean)
    return smin(d, np.minimum(torso(p, 0) - .42, tube(q, [SHOULDER - UP_ARM * .6, ELBOW, CUFF], [2.9, 2.2, 1.9], 8)), .25)
def gap(p):
    x, y, z = p.T; return np.abs(x) - (.22 + 3.4 * np.clip((z - 50) / 7, 0, 1) ** 1.3)
def jacket(p):
    x, y, z = p.T; g = gap(p)
    d = shell(p) - .2 * step(1.1 - g, 0, .16) * step(-y, 0, 1)
    d = smax(d, -(torso(p) + .1), .12); d = smax(d, -smax(g, y + .5, .2), .14); d = smax(d, 40.6 - z, .3)
    d = smax(d, -(ellipsoid(p, (0, .8, 60), (4.9, 4.5, 4.4))), .4)
    return smax(d, (limb(p, None) - CUFF) @ LOW_ARM, .3)
part('Jacket', jacket, (-26, -9, 37), (26, 9, 62.5), JACKET, ARMS, .15, faces=16000)

def band(p):
    rib = .13 * bump(np.sin(np.arctan2(p[:, 1], p[:, 0]) * 24), .45)
    return smax(smax(torso(p) - 1.1 + rib, np.abs(p[:, 2] - 39.9) - 1.25, .25), -smax(gap(p) - .1, p[:, 1], .1), .1)
part('Jacket hem', lambda p: smax(band(p), -(torso(p) - .2), .1), (-9.5, -8, 38), (9.5, 8, 41.6), LEATHER, ['spine', 'pelvis'], .13, faces=3000)
def cuff(p):
    c = ELBOW + LOW_ARM * 9.1; t = (p - c) @ LOW_ARM; r = norm(p - c - t[:, None] * LOW_ARM); a = np.arctan2((p - c) @ FRONT, (p - c) @ ARM_UP)
    return smax(np.hypot(np.maximum(np.abs(t) - .95, 0), np.maximum(r - 2.0 + .1 * t - .1 * np.sin(a * 16), 0)) - .28, -(r - 1.3), .15)
part('Cuff', cuff, (18, -5, 36.5), (28.5, 5, 47), LEATHER, ['forearm'], .12, True, 1800)
part('Shirt', lambda p: smax(smax(torso(p, -.4), 41 - p[:, 2], .3), smax(np.abs(p[:, 0]) - 5.6, p[:, 1] + .6, .3), .3), (-9.5, -6, 38), (9.5, 6, 60), INDIGO, ['chest', 'spine'], .2, faces=2200)

PAD = ['chest', 'clavicle', 'spine']
def sash(p, wide=1.05):
    q = limb(p, None); return np.abs(q[:, 0] - np.interp(p[:, 2], [40, 50, 58, 62], [4.6, 6.0, 8.6, 9.0])) - wide
def strap(p, up=.42, wide=1.05): return smax(smax(smax(shell(p) - up, sash(p, wide), .12), -(shell(p) + .3), .1), 41.4 - p[:, 2], .1)
part('Harness', strap, (-11.5, -9, 41), (11.5, 9, 63.5), LEATHER, PAD, .14, faces=5200)
buckle_at = Decal(shell, (8.9, -7.5, 65.5), (0, .5, -.86), (.0, .86, .5))
def buckle(p):
    outer = buckle_at(p, lambda x, y: box2(x, y, 3.5, 3.3, .45), 1.0, deep=3); hole = buckle_at(p, lambda x, y: box2(x, y, 2.1, 1.7, .2), 3, sink=-.66, deep=4)
    return np.minimum(smax(outer, -hole, .06), buckle_at(p, lambda x, y: box2(x, y, 2.3, .5, .12), 1.05, deep=3))
part('Buckle', buckle, *buckle_at.bounds(3.6), METAL, PAD, .08, True, 1500)
keeper = Decal(shell, (6.0, -14, 50.4), (0, 1, 0), (0, 0, 1))
part('Buckle keeper', lambda p: keeper(p, lambda x, y: box2(x, y, 2.7, .95, .25), .72, deep=3), *keeper.bounds(2.2), METAL, PAD, .08, True, 500)
ARM_AT = SHOULDER + (ELBOW - SHOULDER) * .8
def arm_strap(p):
    t = (p - ARM_AT) @ UP_ARM; return smax(smax(smax(shell(p) - .42, np.abs(t) - 1.0, .12), -(shell(p) + .3), .1), norm(p - ARM_AT) - 5.5, .1)
part('Arm strap', arm_strap, (10.5, -5.5, 43.5), (21.5, 6, 56), LEATHER, ARMS, .12, True, 1400)
def arm_buckle(p):
    q = p - ARM_AT - ARM_UP * 4.35; side = np.cross(ARM_UP, UP_ARM); x, y, n = q @ side, q @ UP_ARM, q @ ARM_UP
    ring = np.maximum(box2(x, y, 3.6, 3.7, .4), -box2(x, y, 2.0, 2.0, .2)); return smax(np.minimum(ring, box2(x, y, 2.4, .55, .1)), np.abs(n + .09 * x * x) - .42, .12)
part('Buckle arm', arm_buckle, ARM_AT + ARM_UP * 4.35 - 3, ARM_AT + ARM_UP * 4.35 + 3, METAL, ARMS, .08, True, 1200)
back_ring = Decal(shell, (0, 16, 53.6), (0, -1, 0), (0, 0, 1))
part('Harness back', lambda p: smax(smax(shell(p) - .42, np.abs(p[:, 2] - 53.6) - .95, .12), smax(-(shell(p) + .3), smax(np.abs(p[:, 0]) - 6.6, -p[:, 1], .1), .1), .1), (-7.6, 0, 52), (7.6, 9, 55.4), LEATHER, PAD, .13, faces=1600)
part('Buckle ring', lambda p: np.hypot(np.hypot((p - back_ring.c)[:, 0], (p - back_ring.c)[:, 2] + 1.2) - 1.35, (p - back_ring.c)[:, 1] - .7) - .32, *back_ring.bounds(3.4), METAL, PAD, .08, faces=900)

pocket = Decal(shell, (5.4, -10, 45.6), (0, 1, 0), (.12, 0, 1))
part('Pocket flap', lambda p: pocket(p, lambda x, y: np.maximum(box2(x, y, 4.4, 1.5, .25), -9), .62), *pocket.bounds(3.2), LEATHER, ARMS, .09, True, 1100)
part('Pocket stud', lambda p: pocket(p, lambda x, y: np.hypot(x, y) - .4, .95, soft=.2), *pocket.bounds(1.8), METAL, ARMS, .065, True, 400)
teeth = [A(.22 + 3.4 * np.clip((z - 50) / 7, 0, 1) ** 1.3 - .06, -10, z) for z in np.linspace(41.4, 54, 12)]
thread('Zip', lambda p: np.maximum(shell(p) - .1, -9), [teeth], (0, 1, 0), GOLD, ARMS, .22, .16, .16, .05, True)
pull = Decal(shell, (.5, -10, 48.6), (0, 1, 0), (0, 0, 1))
part('Zip pull', lambda p: pull(p, lambda x, y: np.minimum(box2(x, y - .5, .9, 1.0, .2), box2(x, y + .75, .7, 1.8, .25)), .6), *pull.bounds(2.2), GOLD, ARMS, .07, faces=700)
thread('Side seam', shell, [[A(10, -.4, 51), A(10, -.4, 48), A(10, -.4, 45), A(10, -.4, 41.6)]], (-1, 0, 0), STITCH, ARMS, 0, 0, .06, 0, True)
thread('Yoke seam', shell, [[A(x, 10, 50.4 - .015 * x * x) for x in np.linspace(-7.6, 7.6, 9)]], (0, -1, 0), STITCH, ARMS, 0, 0, .07, 0)


def collar(p):
    x, y, z = p.T; y = y - 1.0; h = z - 57.0 + y * -.06; a = np.degrees(np.arctan2(np.abs(x), -y)); r = np.hypot(x, y * 1.03)
    point = step(a, 72, 34); q = np.stack([r, h, np.zeros(len(p))], -1).astype(np.float32); rim = 8.7 + 1.5 * point
    stand = seg(q, (5.0, -1, 0), (5.7, 3.3, 0))[1]; b = np.stack([rim, np.full(len(p), 1.5) - .9 * point], -1); s0 = A(5.7, 3.3); d = b - s0
    t = np.clip(((q[:, :2] - s0) * d).sum(-1) / (d * d).sum(-1), 0, 1); fall = norm(q[:, :2] - s0 - d * t[:, None] - np.stack([np.zeros(len(p)), .7 * np.sin(np.pi * t)], -1))
    wave = .14 * np.sin(a * .11 + 1)
    return smax(smin(norm(stand) - .42, fall - .46 - wave * t, .35), (27 + 2.2 * np.clip(r - 5.6, 0, 5) - a) * r * np.pi / 180, .2) * .85
part('Collar', collar, (-12, -11.5, 55), (12, 12, 65), COLLAR, ['chest'], .12, faces=5600)
snap = Decal(collar, (6.3, -5.4, 66), (0, 0, -1), (0, 1, 0))
part('Collar snap', lambda p: smax(snap(p, lambda x, y: np.hypot(x, y) - .95, .5, soft=.3), -snap(p, lambda x, y: box2(x + y * .25, y, .2, 1.5, .05), 2, sink=-.3), .03), *snap.bounds(2.2), METAL, ['chest'], .06, True, 900)
