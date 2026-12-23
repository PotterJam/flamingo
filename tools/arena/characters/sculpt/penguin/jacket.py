from base import *

ARMS = ['chest', 'spine', 'clavicle', 'upperarm', 'forearm']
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
    ([A(9.6, -3.4, 53), A(8, -6.4, 50.6), A(4, -8, 49.4)], 1.2, .55, -1), ([A(10, -2.6, 50.6), A(9.2, -5.4, 46.6), A(7.6, -7, 42.6)], 1.3, .6, 1),
    ([A(7.8, -7, 32), A(7.6, -8, 36), A(9.4, -5.8, 41)], 1.1, .55, 1), ([A(3.6, -9, 32), A(4.2, -9.6, 35.6), A(6, -8.6, 39)], 1, .5, 1),
    ([A(9.6, 3.8, 53), A(7.6, 6.4, 49.6), A(6.6, 7, 47)], 1.3, .6, 1), ([A(9.8, 3, 50), A(8.6, 5.2, 45), A(6.6, 6.6, 41)], 1.3, .6, -1),
    ([A(7.6, 5.8, 32), A(6.4, 7, 36), A(7, 7, 41)], 1.1, .55, 1), ([A(2.2, 8, 32), A(1.4, 8, 34.6), A(2.6, 7.6, 37.6)], .9, .45, -1),
]


def sleeve(p):
    d = tube(p, [SHOULDER - UP_ARM * .4, SHOULDER + UP_ARM * 5, ELBOW, CUFF], [5.9, 5.5, 4.5, 3.8], 14)
    for line, w, depth, lean in ARM_FOLDS: d = d + fold(p, line, arm_axis, w * 1.1, depth * 1.75, lean)
    return d
def shell(p):
    q = limb(p, None); body = torso(p) - .9 - .5 * bump(p[:, 2] - 33.5, 2.4)
    d = smin(body, sleeve(q), 1.8)
    for line, w, depth, lean in BODY_FOLDS: d = d + fold(q, [a * A(1.14, 1.1, 1) for a in line], core, w * 1.1, depth * 1.7, lean)
    return smin(d, np.minimum(torso(p) - .45, tube(q, [SHOULDER - UP_ARM * .4, ELBOW, CUFF], [4.6, 3.6, 2.9], 8)), .25)
def jacket(p):
    d = smax(shell(p), 30.2 - p[:, 2], .3)
    d = d + .3 * bump(p[:, 0], .14) * step(-p[:, 1], 1, 3)
    return smax(d, (limb(p, None) - CUFF) @ LOW_ARM, .3)
part('Jacket', jacket, (-26.5, -13, 29.4), (26.5, 11.5, 63), CREAM, ARMS + ['pelvis'], .16, faces=16000)
def band(p):
    rib = .16 * bump(np.sin(np.arctan2(p[:, 1], p[:, 0]) * 26), .45)
    return smax(torso(p) - .75 + rib, np.abs(p[:, 2] - 29.4) - 1.4, .3)
part('Jacket hem', band, (-13, -11.5, 27.4), (13, 11.5, 31.6), GLOVE, ['spine', 'pelvis'], .15, faces=3000)
def cuff(p):
    c = CUFF + LOW_ARM * .2; t = (p - c) @ LOW_ARM; v = p - c - t[:, None] * LOW_ARM; r = norm(v)
    rib = .12 * bump(np.sin(np.arctan2(v @ FRONT, v @ ARM_UP) * 9), .5)
    return smax(np.hypot(np.maximum(np.abs(t - .3) - 1.0, 0), np.maximum(r - 2.6 + rib, 0)) - .4, -(r - 1.5), .15)
part('Sleeve roll', cuff, (16, -5.5, 35.5), (28, 6, 50), GLOVE, ['forearm'], .12, True, 1800)
flash_at = Decal(shell, tuple(on_arm(1.18, 62, 12)), tuple(on_arm(1.18, 62, 0) - on_arm(1.18, 62, 12)), tuple(LOW_ARM))
part('Sleeve flash', lambda p: flash_at(p, lambda x, y: box2(x, y, 3.2, 1.5, .2), .3, deep=3), *flash_at.bounds(2.8), VERMILION, ['forearm', 'upperarm'], .1, True, 700)


def collar(p, grow=0.):
    x, y, z = p.T; y = y - .5; a = np.degrees(np.arctan2(np.abs(x), -y)); r = np.hypot(x * .98, y); back = step(a, 60, 150); h = z - 56.6 + y * .06
    top = 5.6 + .9 * back - 1.1 * step(a, 52, 24); lean = .5 + .08 * (1 - back); R = 8.3 + lean * np.clip(h, -2, 8) + .5 * bump(a - 45, 22)
    thick = 1.25 - .22 * bump(h - 3.0, .35) * (a > 34)
    q = np.maximum(np.abs(r - R) - thick + .6, 0); up = np.maximum(h - top + .6, 0); d = np.hypot(q, up) - .6 + np.minimum(np.maximum(np.abs(r - R) - thick + .6, h - top + .6), 0)
    d = smax(d, -1.4 - h, .4)
    return smax(d, (22 + 2.6 * np.clip(h, 0, 8) - a) * r * np.pi / 180, .7) * .85 - grow
part('Collar', collar, (-15.5, -15, 54), (15.5, 15.5, 66), CORAL, ['chest'], .15, faces=6000)
snap = Decal(collar, (9.6, -16, 60.0), (-.44, .9, 0), (0, 0, 1))
part('Collar snap', lambda p: snap(p, lambda x, y: np.hypot(x, y) - 1.15, .5, soft=.35), *snap.bounds(2.2), METAL, ['chest'], .07, True, 700)
def round_collar(deg, h, out=18):
    a = np.radians(deg); return A(np.sin(a) * out, .5 - np.cos(a) * out, 56.6 + h)
to = ('to', (0, .5, 58))
thread('Collar stitching', collar, [[round_collar(a, 4.2 + .9 * float(step(np.float32(a), 60, 150))) for a in np.linspace(40, 180, 14)], [round_collar(40, 4.0), round_collar(36, 2), round_collar(33, .4)]], to, FUR, ['chest'], .7, .4, .09, .03, True)

YOKE = ['chest', 'clavicle']
def web(p, lift, wide, grow=0.):
    q = limb(p, None); mid = np.interp(p[:, 2], [40, 48, 53, 58, 61], [6.6, 7.8, 10, 12.8, 12.8])
    return smax(smax(shell(p) - lift, np.abs(q[:, 0] - mid) - wide, .12), 32 - p[:, 2], .2)
part('Harness', lambda p: smax(web(p, .42, 1.15), .02 - p[:, 0], .01), (2.5, -13, 31), (16, 11.5, 63), GLOVE, ARMS + ['pelvis'], .13, True, 7000)
buck = Decal(shell, (12.4, -9, 63), (0, .55, -.84), (0, .84, .55))
def buckle(p):
    outer = buck(p, lambda x, y: box2(x, y, 4.0, 3.5, .5), 1.15, deep=3); hole = buck(p, lambda x, y: box2(x, y, 2.5, 1.7, .2), 3, sink=-.6, deep=4)
    return np.minimum(smax(outer, -hole, .08), buck(p, lambda x, y: box2(x, y, .8, 2.4, .12), 1.2, deep=3))
part('Buckle', buckle, *buck.bounds(3.8), METAL, YOKE, .1, True, 1600)
part('Buckle slot', lambda p: buck(p, lambda x, y: box2(x, y, 2.7, 1.9, .2), .52, deep=3), *buck.bounds(3), INDIGO, YOKE, .12, True, 300)
part('Chest webbing', lambda p: smax(shell(p) - .42, np.abs(p[:, 2] - 45.5) - .85, .12) + 9 * (np.abs(p[:, 0]) > 7.8) + 9 * (p[:, 1] > 0), (-8.6, -13, 44), (8.6, 0, 47.4), GLOVE, ['chest', 'spine'], .13, faces=1600)

thread('Zip', lambda p: np.maximum(shell(p) - .1, -9), [[A(.0, -14, z) for z in np.linspace(32, 56, 16)]], (0, 1, 0), METAL, ARMS, .26, .2, .2, .03)
pull = Decal(shell, (0, -14, 55.0), (0, 1, 0), (0, 0, 1))
part('Zip pull', lambda p: pull(p, lambda x, y: np.minimum(box2(x, y - .2, 3.0, 1.0, .2), box2(x + .1, y + 1.7, 1.3, 2.6, .25)), .75), *pull.bounds(3.6), VERMILION, ['chest'], .08, faces=900)
thread('Yoke seam', shell, [[A(x, 12, 55 - .02 * x * x) for x in np.linspace(-9, 9, 9)]], (0, -1, 0), FUR, ARMS, 0, 0, .08, 0)
