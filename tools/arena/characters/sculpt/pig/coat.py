from base import *

ARMS = ['chest', 'spine', 'clavicle', 'upperarm', 'forearm']
def arm_axis(c):
    c = A(c); t1 = np.clip((c - SHOULDER) @ (ELBOW - SHOULDER) / float((ELBOW - SHOULDER) @ (ELBOW - SHOULDER)), 0, 1); a = SHOULDER + (ELBOW - SHOULDER) * t1
    t2 = np.clip((c - ELBOW) @ LOW_ARM, 0, 9); b = ELBOW + LOW_ARM * t2
    return a if np.linalg.norm(c - a) < np.linalg.norm(c - b) else b
core = lambda c: (0, 0, c[2])
R = lambda r: r * 1.32
ARM_FOLDS = [([on_arm(t, d, R(r)) for t, d, r in line], w, depth, lean) for line, w, depth, lean in (
    (((.22, -75, 3.47), (.42, -25, 3.47), (.6, 40, 3.36)), 1.25, .62, 1), (((.3, -95, 3.47), (.58, -55, 3.36), (.86, -30, 3.25)), 1.1, .58, 1),
    (((1.0, -30, 3.02), (.88, 25, 3.14), (.7, 75, 3.25)), 1.15, .66, -1), (((1.02, -20, 3.02), (1.03, 40, 3.14), (.95, 100, 3.14)), 1.0, .58, 1),
    (((1.05, -40, 2.91), (1.16, 15, 3.02), (1.34, 65, 2.91)), 1.0, .6, 1), (((1.36, 190, 2.91), (1.26, 130, 3.02), (1.12, 95, 3.02)), 1.0, .48, 1),
    (((.24, 250, 3.47), (.46, 205, 3.47), (.7, 160, 3.36)), 1.2, .58, -1), (((1.0, 235, 3.02), (.92, 190, 3.14), (.78, 150, 3.25)), 1.05, .5, 1),
    (((1.62, -40, 2.7), (1.5, 20, 2.8), (1.36, 80, 2.8)), .9, .5, -1), (((1.66, 60, 2.7), (1.54, 110, 2.8), (1.42, 160, 2.8)), .9, .45, 1))]
BODY_FOLDS = [([on_body(d, z) for d, z in line], w, depth, lean) for line, w, depth, lean in (
    (((62, 53), (44, 51.4), (22, 51)), 1.1, .5, -1), (((64, 50.5), (50, 47), (44, 43)), 1.2, .55, 1), (((40, 34.4), (36, 37.4), (48, 41.6)), 1.0, .55, 1), (((18, 34.4), (22, 37), (28, 40)), .9, .45, 1),
    (((118, 53), (138, 50.4), (162, 49)), 1.2, .6, 1), (((112, 50), (128, 46), (146, 42)), 1.2, .55, -1), (((136, 34.4), (146, 38), (140, 44)), 1.0, .5, 1), (((164, 34.4), (172, 37), (160, 43)), .9, .45, -1), (((80, 34.6), (86, 38), (72, 41.6)), 1.0, .5, 1))]


def sleeve(p):
    d = tube(p, [SHOULDER - UP_ARM * .6, SHOULDER + UP_ARM * 5, ELBOW, CUFF], [5.0, 4.7, 4.1, 3.3], 14)
    for line, w, depth, lean in ARM_FOLDS: d = d + fold(p, line, arm_axis, w, depth * 1.7, lean)
    return d
def shell(p):
    q = limb(p, None); body = torso(p, 0) - .8 - .75 * bump(p[:, 2] - 35.2, 2.0)
    d = smin(body, sleeve(q), 1.9)
    for line, w, depth, lean in BODY_FOLDS: d = d + fold(q, line, core, w, depth * 1.6, lean)
    return smin(d, np.minimum(torso(p, 0) - .42, tube(q, [SHOULDER - UP_ARM * .6, ELBOW, CUFF], [3.8, 3.1, 2.4], 8)), .25)
def jacket(p):
    d = smax(shell(p), -(torso(p) - .28), .12); d = smax(d, 33 - p[:, 2], .3)
    d = smax(d, -(ellipsoid(p, (0, .4, 62.4), (6.5, 6.2, 5.2))), .4)
    return smax(d, (limb(p, None) - CUFF) @ LOW_ARM, .3)
part('Jacket', jacket, (-25, -13, 31.6), (25, 12.5, 63), COAT, ARMS, .165, faces=17000)

def band(p):
    rib = .13 * bump(np.sin(np.arctan2(p[:, 1], p[:, 0]) * 28), .45)
    return smax(smax(torso(p) - 1.05 + rib, np.abs(p[:, 2] - 31.9) - 1.3, .25), -(torso(p) - .2), .1)
part('Jacket hem', band, (-13, -11.5, 29.8), (13, 11.5, 34), STRAP, ['spine', 'pelvis'], .14, faces=2600)

def along(q):
    t, v = seg(q, SHOULDER - UP_ARM * 8, ELBOW); return (t * 19.4 - 8) / 11.4, v @ FRONT, v @ ARM_UP
def stripe(p):
    q = limb(p, None); t, side, up = along(q); s = np.abs(side + .1)
    return smax(smax(smax(shell(p) - .17, -(shell(p) + .3), .05), np.abs(s - 1.62) - .86, .06), np.maximum(np.maximum(.2 - up, (t - .93) * 9), 7.4 - q[:, 0]), .06)
part('Shoulder stripe', stripe, (6.6, -4.4, 45), (24, 4.8, 63.6), WHITE, ARMS, .115, True, 2600)
elbow_line = [on_arm(.95, a, 9) for a in range(-80, 261, 20)]
thread('Sleeve seam', lambda p: sleeve(p), [elbow_line], ('to', tuple(SHOULDER + (ELBOW - SHOULDER) * .95)), SEAM, ARMS, 0, 0, .09, .03, True)
thread('Yoke seam', shell, [[on_body(d, 53.6 - .6 * np.cos(np.radians(d * 2)), 6) for d in range(130, 231, 10)]], (0, -1, 0), SEAM, ARMS, 0, 0, .08, .02)
thread('Yoke stitching', shell, [[on_body(d, 52.9 - .6 * np.cos(np.radians(d * 2)), 6) for d in range(130, 231, 10)]], (0, -1, 0), SEAM, ARMS, .55, .32, .07, .02)
thread('Front seam', shell, [[A(.7, -14, z) for z in np.linspace(33.6, 56, 10)]], (0, 1, 0), SEAM, ARMS, 0, 0, .08, .03)

def roll(p):
    t = (p - CUFF) @ LOW_ARM; r = norm(p - CUFF - t[:, None] * LOW_ARM); R_ = 3.2 - .13 * t
    return smax(smax(np.abs(t - 1.0) - 1.35, r - R_, .3), -(r - 1.7), .15) + .12 * bump(t - 2.0, .1)
part('Cuff', roll, (18.5, -4.5, 36), (28.4, 4.5, 49), STRAP, ['forearm'], .12, True, 1600)
knob = Decal(roll, tuple(CUFF + LOW_ARM * 1.0 + ARM_UP * 8 - A(0, 1.6, 0)), tuple(-ARM_UP), tuple(LOW_ARM))
part('Cuff stud', lambda p: knob(p, lambda x, y: np.hypot(x, y) - .72, .3, soft=.2), *knob.bounds(1.8), BRASS, ['forearm'], .07, True, 400)


strap_x = lambda p: 8.0 - .02 * np.clip(56 - p[:, 2], 0, 20)
def harness(p):
    q = limb(p, None); d = shell(p); flat = smax(np.abs(q[:, 0] - strap_x(p)) - 1.05, 33.4 - p[:, 2], .1)
    cross = smax(np.abs(p[:, 2] - 48) - .95, 2 - p[:, 1], .1)
    return smax(smax(d - .36, -(d + .3), .05), np.minimum(flat, np.maximum(cross, q[:, 0] - 8.2)), .1)
part('Harness', harness, (-10.2, -13, 32), (10.2, 12, 63), STRAP, ['chest', 'spine', 'clavicle'], .14, faces=5000)
clip = Decal(shell, (8.0, -8.6, 64), (0, .55, -1), (0, 1, .5))
def buckle(p):
    outer = clip(p, lambda x, y: box2(x, y, 3.5, 3.0, .45), .95, deep=3); hole = clip(p, lambda x, y: box2(x, y, 2.3, 1.7, .2), 3, sink=-.6, deep=4)
    return np.minimum(smax(outer, -hole, .06), clip(p, lambda x, y: box2(x, y, 2.6, .5, .12), 1.02, deep=3))
part('Buckle', buckle, *clip.bounds(3.6), METAL, ['chest', 'clavicle'], .085, True, 1500)
pack = Decal(shell, (0, 14, 48), (0, -1, 0), (0, 0, 1))
part('Back ring', lambda p: smax(pack(p, lambda x, y: np.hypot(x, y) - 1.9, .95, deep=3), -pack(p, lambda x, y: np.hypot(x, y) - 1.05, 3, sink=-.5, deep=4), .06), *pack.bounds(3.2), METAL, ['chest'], .09, faces=1200)


def collar(p, inner=0., rise=0., thick=.46):
    x, y, z = p.T; y = y - 1.0; h = z - 57.0 + y * -.06
    a = np.degrees(np.arctan2(np.abs(x), -y)); r = np.hypot(x * 1.04, y * 1.0)
    top = 5.6 + 1.5 * step(a, 60, 165) + rise
    wide = 7.0 + .42 * np.clip(h, -1, 9) + .02 * np.clip(h, 0, 9) ** 2 + (3.4 * step(a, 85, 165) + 3.6 * step(a, 110, 60)) * step(h, 1.5, 7) - inner
    d = smax(smax(np.abs(r - wide) - thick, h - top, .18), -.9 - h, .3)
    return smax(d, (27 + 2.4 * np.clip(h, 0, 8) - a) * r * np.pi / 180, .2) * .88
part('Collar', collar, (-16.5, -15, 55), (16.5, 18.5, 66), PLUM, ['chest'], .13, faces=5200)
def on_collar(deg, h, out=18): a = np.radians(deg); return A(np.sin(a) * out, 1.0 - np.cos(a) * out, 57 + h)
snap = Decal(collar, tuple(on_collar(50, 3.6)), tuple(A(0, 1, 60.6) - on_collar(50, 3.6)), (0, 0, 1))
part('Collar snap', lambda p: snap(p, lambda x, y: np.hypot(x, y) - 1.1, .5, soft=.3), *snap.bounds(2.2), METAL, ['chest'], .07, True, 700)
thread('Collar stitching', collar, [[on_collar(a, 4.7 + 1.5 * float(step(np.float32(a), 60, 165)) - .06 * (np.cos(np.radians(a)) * 9)) for a in np.linspace(44, 180, 14)]], ('to', (0, 1.0, 60)), SEAM, ['chest'], .6, .36, .08, .02, True)
tab = Decal(shell, (0, -14, 55), (0, 1, 0), (0, 0, 1))
part('Zip tab', lambda p: tab(p, lambda x, y: box2(x, y, 3.6, 2.0, .35), .7, deep=3), *tab.bounds(3), BRASS, ['chest'], .09, faces=700)
