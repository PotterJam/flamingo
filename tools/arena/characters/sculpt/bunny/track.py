from base import *

ARMS = ['chest', 'spine', 'clavicle', 'upperarm', 'forearm']
TORSO = ['chest', 'spine']
def arm_axis(c):
    c = A(c); t1 = np.clip((c - SHOULDER) @ (ELBOW - SHOULDER) / float((ELBOW - SHOULDER) @ (ELBOW - SHOULDER)), 0, 1); a = SHOULDER + (ELBOW - SHOULDER) * t1
    t2 = np.clip((c - ELBOW) @ LOW_ARM, 0, 9); b = ELBOW + LOW_ARM * t2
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
BODY_FOLDS = [
    ([A(7.93, -3.45, 53), A(6.55, -5.75, 51.6), A(2.99, -6.44, 51.4)], 1.0, .5, -1), ([A(8.05, -2.99, 51.6), A(7.01, -4.83, 48.2), A(6.9, -4.94, 44.6)], 1.1, .55, 1),
    ([A(5.63, -4.83, 41.3), A(5.4, -5.29, 43.6), A(6.44, -4.6, 46.4)], .95, .52, 1), ([A(2.76, -5.52, 41.3), A(3.1, -5.75, 43.4), A(3.91, -5.75, 45.4)], .8, .42, 1),
    ([A(7.93, 3.68, 53), A(5.98, 5.75, 50.6), A(2.18, 6.21, 49.2)], 1.2, .6, 1), ([A(7.82, 3.22, 51), A(6.55, 4.83, 47.6), A(4.83, 5.63, 44.6)], 1.15, .55, -1),
    ([A(5.06, 5.06, 41.3), A(4.14, 5.63, 44), A(4.48, 5.75, 47)], 1.0, .5, 1), ([A(1.49, 5.63, 41.3), A(.9, 5.1, 43.4), A(1.72, 5.98, 46)], .85, .42, -1),
]



WRISTED = ELBOW + LOW_ARM * 9.3
def sleeve(p):
    d = tube(p, [SHOULDER - UP_ARM * .6, SHOULDER + UP_ARM * 5, ELBOW, ELBOW + LOW_ARM * 5, WRISTED], [3.75, 3.5, 3.1, 2.9, 2.35], 16)
    for line, w, depth, lean in ARM_FOLDS: d = d + fold(p, line, arm_axis, w, depth * 1.6, lean)
    return d
def shell(p):
    q = limb(p, None); z = p[:, 2]
    body = torso(p, 0) - .85 - .8 * bump(z - 42.4, 1.7)
    d = smin(body, sleeve(q), 1.7)
    for line, w, depth, lean in BODY_FOLDS: d = d + fold(q, line, core, w, depth * 1.6, lean)
    return smin(d, np.minimum(torso(p, 0) - .42, tube(q, [SHOULDER - UP_ARM * .6, ELBOW, WRISTED], [2.9, 2.3, 1.8], 8)), .25)
def jacket(p):
    d = smax(shell(p), -(torso(p) - .25), .12); d = smax(d, 40.4 - p[:, 2], .3)
    d = smax(d, -(ellipsoid(p, (0, .2, 60.4), (4.9, 4.7, 4.4))), .4)
    d = d + .2 * bump(p[:, 0], .2) * (p[:, 1] < 0)
    return smax(d, (limb(p, None) - WRISTED) @ LOW_ARM + .4, .3)
part('Jacket', jacket, (-25.5, -8.5, 38), (25.5, 8.5, 62.5), TRACK, ARMS, .15, faces=16000)
part('Shirt', lambda p: smax(torso(p, -.35), 38.6 - p[:, 2], .3), (-9, -5.6, 38), (9, 5.6, 60), INK, TORSO, .2, faces=1600)

NECKWARD = A(3.2, .5, 59.2)
def outward(p):
    best = np.full(len(p), 1e9, np.float32); arc = best * 0
    for a, b, top in ((NECKWARD, SHOULDER, A(0, 0, 1)), (SHOULDER, ELBOW, ARM_UP), (ELBOW, WRISTED, ARM_UP)):
        t, v = seg(p, a, b); T = unit(b - a); up = unit(top - T * float(top @ T)); side = np.cross(T, up); side = side if side[1] < 0 else -side
        r = norm(v); on = r < best; best = np.where(on, r, best); arc = np.where(on, np.arctan2(v @ side, v @ up) * np.minimum(r, 3.6), arc)
    return arc
def banded(p):
    q = limb(p, None); arc = outward(q); lines = np.abs(np.abs(arc + .1) - 1.25) - .55
    d = smax(smax(shell(p) - .1, -(shell(p) + .35), .05), lines * .8, .06)
    return smax(smax(d, 4.7 - q[:, 0], .1), (q - ELBOW) @ LOW_ARM - 1.2, .1)
part('Sleeve stripe', banded, (4, -5, 41), (25.5, 6, 62), WHITE, ARMS, .12, True, 5200)


def ring(p, at, half, r, ribs, bulge=.35):
    c = ELBOW + LOW_ARM * at; t = (p - c) @ LOW_ARM; v = p - c - t[:, None] * LOW_ARM; a = np.arctan2(v @ FRONT, v @ ARM_UP)
    d = np.hypot(np.maximum(np.abs(t) - half + bulge, 0), np.maximum(norm(v) - r + bulge, 0)) - bulge + .1 * bump(np.sin(a * ribs), .5)
    return smax(d, -(norm(v) - r + 1.1), .1)
part('Cuff', lambda p: ring(p, 9.5, 1.0, 2.6, 9), (18.5, -4.5, 36), (29, 4, 46), RED, ['forearm'], .1, True, 1500)
part('Cuff band', lambda p: ring(p, 8.2, .5, 2.75, 0, .3), (18, -4.5, 37), (28, 4, 47), INK, ['forearm'], .1, True, 700)

def band(p, grow=1.1, z=39.7, tall=1.25):
    rib = .13 * bump(np.sin(np.arctan2(p[:, 1], p[:, 0]) * 24), .45)
    return smax(smax(torso(p) - grow + rib, np.abs(p[:, 2] - z) - tall, .3), -(torso(p) - .2), .1)
part('Jacket hem', band, (-9, -7.5, 38), (9, 7.5, 41.6), RED, ['spine', 'pelvis'], .13, faces=2600)

LEAN = 6.2
def collar(p, inner=0., low=-1.6, rise=0., thick=.42):
    x, y, z = p.T; y = y - .5; h = z - 57.4 + y * -.1
    a = np.degrees(np.arctan2(np.abs(x), -y)); r = np.hypot(x * .98, y * 1.02)
    top = 5.2 + 1.2 * step(a, 50, 160) + rise; R = 4.95 + .3 * np.clip(h, -1, 7) + .5 * step(h, 1, 5) * step(a, 100, 30) - inner
    d = smax(smax(np.abs(r - R) - thick, h - top, .2), low - h, .3)
    return smax(d, (15 + 5.2 * np.clip(h, 0, 8) - a) * r * np.pi / 180, .16) * .9
part('Collar', collar, (-9.5, -9.5, 54), (9.5, 10, 67), TRACK, ['chest'], .12, faces=4200)
def piping(p):
    x, y, z = p.T; y0 = y - .5; h = z - 57.4 + y0 * -.1; a = np.degrees(np.arctan2(np.abs(x), -y0)); r = np.hypot(x * .98, y0 * 1.02)
    edge = np.minimum(5.2 + 1.2 * step(a, 50, 160) - h, (a - 15 - 5.2 * np.clip(h, 0, 8)) * r * np.pi / 180)
    return smax(collar(p) - .3, edge - 1.15, .1)
part('Collar trim', piping, (-10, -10, 55), (10, 10.5, 67.5), RED, ['chest'], .11, faces=4200)
part('Collar lining', lambda p: collar(p, .5, -1.4, -.5, .22), (-9.5, -9.5, 55), (9.5, 10, 66), INK, ['chest'], .13, faces=2200)
snap = Decal(collar, (8, -10, 60.4), (-.72, .72, 0), (0, 0, 1))
part('Collar snap', lambda p: snap(p, lambda x, y: np.hypot(x, y) - .95, .55, soft=.3), *snap.bounds(2), METAL, ['chest'], .07, True, 700)

near_chest = shell
tab = Decal(near_chest, (0, -12, 55.4), (0, 1, 0), (0, 0, 1))
part('Throat tab', lambda p: tab(p, lambda x, y: box2(x, y, 2.5, 3.0, .35), .8, deep=3), *tab.bounds(2.8), RED, ['chest'], .09, faces=900)
part('Zip', lambda p: smax(smax(shell(p) - .14, np.abs(p[:, 0]) - .2, .05), np.maximum(-(shell(p) + .3), p[:, 1]), .05), (-1, -8.5, 41), (1, 0, 54), METAL, TORSO, .09, faces=700)
part('Zip pull', lambda p: Decal.__call__(PULL, p, lambda x, y: box2(x, y, .8, 1.9, .25), .5, deep=3), *(PULL := Decal(near_chest, (0, -12, 52.6), (0, 1, 0), (0, 0, 1))).bounds(1.8), BRASS, TORSO, .08, faces=300)


def webbing(p):
    x, y, z = p.T; q = limb(p, None); front = y < .3
    path = np.where(front, np.interp(z, [40, 47, 54, 58, 61], [5.9, 6.4, 6.6, 6.0, 5.2]), np.interp(z, [40, 45, 50, 55, 58, 61], [.6, 1.6, 3.4, 5.0, 5.4, 5.2]))
    slope = np.where(front, 1, .92)
    return smax(smax(shell(p) - .42, -(shell(p) + .3), .06), (np.abs(q[:, 0] - path) - 1.05) * slope * .9, .1)
part('Harness', lambda p: smax(webbing(p), 41.4 - p[:, 2], .1), (-9, -9, 41), (9, 9, 62), STRAP, ARMS[:3], .13, faces=5600)
def chest_band(p): return smax(smax(shell(p) - .4, -(shell(p) + .3), .06), np.abs(p[:, 2] - 48.2 - .02 * p[:, 0] ** 2 * (p[:, 1] < 0)) - .85, .1)
part('Harness girth', lambda p: smax(smax(chest_band(p), np.abs(p[:, 0]) - 9.2, .1), 1 - p[:, 1] - np.abs(p[:, 0]) * .75, .1), (-10, -8.5, 45), (10, 8.5, 53), STRAP, TORSO, .13, faces=2400)
clip = Decal(lambda p: shell(p) - .42, (6.5, -12, 52.6), (0, 1, 0), (.03, 0, 1))
def buckle(p):
    outer = clip(p, lambda x, y: box2(x, y, 3.5, 2.9, .5), .55, deep=3); hole = clip(p, lambda x, y: box2(x, y, 2.3, 1.5, .25), 3, sink=-.2, deep=4)
    return np.minimum(smax(outer, -hole, .06), clip(p, lambda x, y: box2(x, y, .5, 2.4, .12), .62, deep=3))
part('Buckle', buckle, *clip.bounds(3.2), METAL, ['chest', 'clavicle'], .08, True, 1300)
plate = Decal(lambda p: shell(p) - .3, (0, 12, 49), (0, -1, 0), (0, 0, 1))
part('Back plate', lambda p: plate(p, lambda x, y: np.maximum(box2(x, y, 3.8, 3.8, .7), (np.abs(x) + np.abs(y) - 2.9) * .7), .6, deep=3), *plate.bounds(3.4), METAL, TORSO, .1, faces=900)

thread('Side seam', shell, [[A(10, -.4, 51), A(10, -.4, 48), A(10, -.4, 45), A(10, -.4, 41.6)]], (-1, 0, 0), SEAM, ARMS, 0, 0, .06, 0, True)
thread('Yoke seam', shell, [[A(x, 10, 54.6 - .015 * x * x) for x in np.linspace(-7.6, 7.6, 9)]], (0, -1, 0), SEAM, ARMS, 0, 0, .06, 0)
thread('Front seam', shell, [[A(x, -10, 53.4 + .03 * x * x) for x in np.linspace(.6, 5, 6)]], (0, 1, 0), SEAM, ARMS, 0, 0, .06, 0, True)
