from base import *

ARMS = ['chest', 'spine', 'pelvis', 'belly', 'clavicle', 'upperarm', 'forearm']
def arm_axis(c):
    c = A(c); t1 = np.clip((c - SHOULDER) @ (ELBOW - SHOULDER) / float((ELBOW - SHOULDER) @ (ELBOW - SHOULDER)), 0, 1); a = SHOULDER + (ELBOW - SHOULDER) * t1
    t2 = np.clip((c - ELBOW) @ LOW_ARM, 0, 9); b = ELBOW + LOW_ARM * t2
    return a if np.linalg.norm(c - a) < np.linalg.norm(c - b) else b
core = lambda c: (0, 0, c[2])
R = 1.36
arm_ = lambda t, deg, r: on_arm(t, deg, r * R)
ARM_FOLDS = [
    ([arm_(.2, -70, 3.5), arm_(.42, -20, 3.5), arm_(.62, 45, 3.4)], 1.7, .95, 1), ([arm_(.34, -95, 3.5), arm_(.6, -50, 3.4), arm_(.88, -25, 3.2)], 1.5, .85, 1),
    ([arm_(1.0, -30, 3.0), arm_(.86, 28, 3.1), arm_(.66, 78, 3.3)], 1.6, 1.0, -1), ([arm_(1.02, -20, 3.0), arm_(1.05, 40, 3.1), arm_(.95, 100, 3.1)], 1.4, .85, 1),
    ([arm_(1.1, -40, 2.9), arm_(1.22, 15, 3.0), arm_(1.42, 70, 2.9)], 1.4, .85, 1), ([arm_(1.46, 190, 2.9), arm_(1.34, 130, 3.0), arm_(1.16, 95, 3.0)], 1.4, .75, 1),
    ([arm_(.24, 250, 3.5), arm_(.46, 205, 3.5), arm_(.72, 160, 3.3)], 1.6, .85, -1), ([arm_(1.0, 235, 3.0), arm_(.9, 190, 3.1), arm_(.74, 150, 3.3)], 1.4, .75, 1),
    ([arm_(.3, 62, 3.6), arm_(.5, 92, 3.5), arm_(.78, 120, 3.3)], 1.1, .7, 1),
]
T = lambda z, deg: on_torso(z, deg, 1.4)
BODY_FOLDS = [
    ([T(52, 62), T(50.2, 42), T(49.6, 20)], 1.4, .8, -1), ([T(50, 72), T(46, 58), T(42, 50)], 1.5, .85, 1), ([T(36.5, 48), T(39.4, 40), T(43, 52)], 1.3, .8, 1),
    ([T(36.5, 18), T(38.6, 24), T(41.5, 26)], 1.2, .7, 1), ([T(52, 118), T(49.4, 138), T(48, 160)], 1.6, .9, 1), ([T(50, 108), T(45.6, 126), T(42, 140)], 1.5, .85, -1),
    ([T(36.5, 128), T(40, 138), T(44, 132)], 1.4, .8, 1), ([T(36.5, 166), T(39, 172), T(42, 164)], 1.2, .7, -1), ([T(44, 84), T(40.5, 92), T(37, 86)], 1.4, .8, 1),
]


def sleeve(p):
    d = tube(p, [SHOULDER - UP_ARM * 1.2, SHOULDER + UP_ARM * 5, ELBOW, CUFF], [6.1, 5.4, 4.6, 3.8], 14)
    for line, w, depth, lean in ARM_FOLDS: d = d + fold(p, line, arm_axis, w, depth, lean)
    return d
quick = lambda p: torso(p) - .9 - .8 * bump(p[:, 2] - 37.4, 1.7)
def shell(p):
    q = limb(p, None); d = smin(quick(p), sleeve(q), 2.2)
    for line, w, depth, lean in BODY_FOLDS: d = d + fold(q, line, core, w, depth, lean)
    return smin(d, np.minimum(torso(p) - .4, tube(q, [SHOULDER - UP_ARM * .6, ELBOW, CUFF], [4.2, 3.4, 2.9], 8)), .25)
gap = lambda p: np.abs(p[:, 0]) - (.35 + 4.8 * np.clip((p[:, 2] - 49) / 9, 0, 1) ** 1.1)
def jacket(p):
    x, y, z = p.T; g = gap(p); d = shell(p) - .22 * step(1.3 - g, 0, .18) * step(-y, 0, 1)
    d = smax(d, -(torso(p) - .25), .12); d = smax(d, -smax(g, y + .5, .2), .14); d = smax(d, 36.4 - z, .3)
    d = smax(d, -(ellipsoid(p, (0, .2, 60.5), (6.4, 6.0, 5.0))), .4)
    return smax(d, (limb(p, None) - CUFF) @ LOW_ARM, .3)
part('Jacket', jacket, (-34.5, -14, 35), (34.5, 13, 61.5), OLIVE, ARMS, .19, faces=17000)


def band(p):
    rib = .16 * bump(np.sin(np.arctan2(p[:, 1], p[:, 0]) * 26), .45)
    return smax(smax(smax(torso(p) - 1.25 + rib, np.abs(p[:, 2] - 35.6) - 1.5, .3), -smax(gap(p) - .1, p[:, 1], .1), .1), -(torso(p) - .2), .1)
part('Jacket hem', band, (-15, -14, 33), (15, 12.5, 38), MOSS, ['pelvis', 'spine'], .15, faces=3200)
def cuff(p):
    c = CUFF + LOW_ARM * 1.1; q = p - c; t = q @ LOW_ARM; r = norm(q - t[:, None] * LOW_ARM); rib = .14 * bump(np.sin(np.arctan2(q @ FRONT, q @ ARM_UP) * 11), .45)
    return smax(np.hypot(np.maximum(np.abs(t) - 1.0, 0), np.maximum(r - 3.25 + rib - .1 * t, 0)) - .4, -(r - 2.0), .15)
part('Cuff', cuff, (21.5, -6, 33), (35, 6, 45.5), MOSS, ['forearm'], .13, True, 2400)
part('Shirt', lambda p: smax(torso(p, -.3), 34.6 - p[:, 2], .3), (-13, -12, 34), (13, 11, 60), DARK, ['chest', 'spine', 'pelvis', 'belly'], .24, faces=2200)

near = shell
pocket = Decal(near, (5.6, -18, 43.6), (0, 1, 0), (.02, 0, 1))
def pouch(x, y): return box2(x, y + .5, 5.0, 5.4, .6)
def pleated(p): x, y, n = pocket.local(p); return pocket(p, pouch, .5) + .32 * bump(np.abs(x) - .75, .1) * (y < .8)
part('Chest pocket', pleated, *pocket.bounds(4.2), OLIVE, ARMS, .12, True, 1500)
def flap(x, y): return np.maximum(box2(x, y - 1.5, 5.4, 2.6, .25), -(y - .38 - .42 * np.abs(x) / 2.6) * .9)
part('Pocket flap', lambda p: pocket(p, flap, .95), *pocket.bounds(4.2), MOSS, ARMS, .1, True, 1100)
part('Pocket stud', lambda p: pocket(p, lambda x, y: np.hypot(x, y - 1.2) - .55, 1.25, soft=.25), *pocket.bounds(2.6), BRASS, ARMS, .075, True, 400)
hip = Decal(near, (8.4, -18, 38.4), (-.25, 1, 0), (0, 0, 1))
part('Hip pocket flap', lambda p: hip(p, lambda x, y: box2(x + .28 * y, y, 5.0, 1.2, .3), .6), *hip.bounds(3.8), MOSS, ARMS, .1, True, 700)

teeth = [A(.35 + 4.8 * np.clip((z - 49) / 9, 0, 1) ** 1.1 - .08, -16, z) for z in np.linspace(37.2, 55, 12)]
thread('Zip', lambda p: shell(p) - .1, [teeth], (0, 1, 0), METAL, ARMS, .26, .18, .17, .05, True)
thread('Yoke seam', shell, [[A(x, 14, 53.4 - .02 * x * x) for x in np.linspace(-9, 9, 9)]], (0, -1, 0), DEEP, ARMS, 0, 0, .09, 0)
thread('Shoulder seam', shell, [[on_arm(.12, a, 9) for a in np.linspace(-60, 200, 11)]], ('to', tuple(SHOULDER + UP_ARM * 1.4)), DEEP, ARMS, 0, 0, .09, 0, True)
thread('Yoke stitching', shell, [[A(x, 14, 52.7 - .02 * x * x) for x in np.linspace(-9, 9, 9)]], (0, -1, 0), QUILT, ARMS, .6, .36, .08, .02)
patch = Decal(near, (0, 14, 47.4), (0, -1, 0), (0, 0, 1))
def paw(x, y): return np.min([np.hypot(x / 1.35, (y + .9) / 1.05) - 1, *(np.hypot((x - a) / .56, (y - b) / .74) - 1 for a, b in ((-1.65, .5), (-.6, 1.35), (.6, 1.35), (1.65, .5)))], 0) * .7
part('Back badge', lambda p: patch(p, lambda x, y: np.hypot(x, y) - 3.2, .3, deep=3), *patch.bounds(3.8), MOSS, ['chest', 'spine'], .11, faces=1200)
part('Back badge paw', lambda p: patch(p, paw, .45, deep=3), *patch.bounds(3.2), QUILT, ['chest', 'spine'], .09, faces=1400)

STRAPS = ['chest', 'spine', 'pelvis', 'belly', 'clavicle']
track = lambda p: 8.6 + .035 * (p[:, 2] - 46) - .9 * step(p[:, 1], 0, 5)
def strap(p):
    q = limb(p, None); d = smax(shell(p) - .55, -(shell(p) + .25), .05)
    return smax(smax(d, np.abs(q[:, 0] - track(p)) - 1.15, .1), 36.4 - p[:, 2], .1)
part('Harness strap', strap, (5, -14, 35.5), (12.5, 13, 61.5), STRAP, STRAPS, .13, True, 3400)
chest_ = Decal(near, (0, 14, 42.4), (0, -1, 0), (0, 0, 1))
part('Harness back strap', lambda p: smax(smax(smax(shell(p) - .5, -(shell(p) + .25), .05), np.abs(p[:, 2] - 42.4) - 1.0, .1), np.maximum(-p[:, 1], np.abs(p[:, 0]) - 8.2), .1), (-9, 0, 41), (9, 13, 44), STRAP, STRAPS, .13, faces=1500)
clasp = Decal(near, (9.0, -16, 51.6), (0, 1, 0), (0, 0, 1))
def buckle(p):
    outer = clasp(p, lambda x, y: box2(x, y, 3.7, 3.1, .45), 1.1, deep=3); hole = clasp(p, lambda x, y: np.minimum(box2(x, y + .72, 2.5, .62, .12), box2(x, y - .72, 2.5, .62, .12)), 3, sink=-.7, deep=4)
    return smax(outer, -hole, .06)
part('Buckle', buckle, *clasp.bounds(3.2), METAL, STRAPS, .085, True, 1500)
top = Decal(near, (8.5, 1.2, 72), (0, 0, -1), (0, 1, 0))
part('Buckle keeper', lambda p: top(p, lambda x, y: np.maximum(box2(x, y, 3.3, 2.1, .4), -box2(x, y, 1.9, .6, .15)), 1.05, deep=3), *top.bounds(2.6), METAL, STRAPS, .085, True, 1100)


def ring(p, inner=0.):
    x, y, z = p.T; y = y - .9; h = z - 56.4 - y * .1; a = np.degrees(np.arctan2(np.abs(x), -y)); r = np.hypot(x * .95, y * 1.02)
    return h, a, r - (8.6 + (.36 + .38 * step(a, 45, 125)) * np.clip(h, -1, 7) - inner)
def quilt(p):
    h, a, d = ring(p); hue = np.clip((a - 38) / 142, 0, 1); rise = 5.7 + 1.1 * step(a, 60, 170)
    u = (a - 40) / 17.5; puff = .62 * np.sqrt(np.clip(np.abs(np.sin(u * np.pi)), 0, 1)) + .42 * np.sqrt(np.clip(np.abs(np.sin(np.clip(h / rise, 0, 1) * 2 * np.pi)), 0, 1))
    box = np.hypot(np.maximum(np.abs(d) - .75, 0), np.maximum(np.abs(h - rise / 2) - rise / 2 + .7, 0)) - .55 - puff
    return smax(box, (40 - a) * 9 * np.pi / 180, .5) * .72
part('Collar quilt', quilt, (-19.5, -15, 54.5), (19.5, 20, 66.5), QUILT, ['chest', 'collar'], .15, faces=7000)
def quilt_seams():
    first = len(PARTS); at = lambda deg, h, r: A(np.sin(np.radians(deg)) * r / .95, .9 - np.cos(np.radians(deg)) * r / 1.02, 56.4 + h)
    for i, deg in enumerate([57.5, 75, 92.5, 110, 127.5, 145, 162.5, 180]):
        out = at(deg, 0, 1) - at(deg, 0, 0); out[2] = 0; mirrored = deg < 180
        thread(f'Q{i}a', quilt, [[at(deg, h, 4) for h in (2.2, 3.5, 5, 6.2)]], tuple(out), DEEP, ['chest', 'collar'], 0, 0, .13, .03, mirrored)
        thread(f'Q{i}b', quilt, [[at(deg, h, 19) for h in (.6, 2.4, 4.4, 6.4)]], tuple(-out), DEEP, ['chest', 'collar'], 0, 0, .13, .03, mirrored)
        thread(f'Q{i}c', quilt, [[at(deg, 16, r) for r in np.linspace(8, 15.5, 6)]], (0, 0, -1), DEEP, ['chest', 'collar'], 0, 0, .13, .03, mirrored)
    made = PARTS[first:]; del PARTS[first:]
    for name, mirrored in (('Collar seam', True), ('Collar seam back', False)):
        verts, faces, n = [], [], 0
        for d in made:
            if d['mirror'] != mirrored or not len(d['verts']): continue
            verts.append(d['verts']); faces += [tuple(n + i for i in q) for q in d['polys']]; n += len(d['verts'])
        ready(name, np.concatenate(verts), faces, DEEP, ['chest', 'collar'], mirrored)
quilt_seams()
def base_(p):
    h, a, d = ring(p); return smax(np.hypot(np.maximum(np.abs(d) - .85, 0), np.maximum(np.abs(h + .4) - 1.0, 0)) - .5, (29 - a) * 9 * np.pi / 180, .3) * .85
part('Collar stand', base_, (-13.5, -12.5, 53), (13.5, 14, 60), MOSS, ['chest', 'collar'], .16, faces=3000)
def tab(p):
    h, a, d = ring(p); return smax(np.hypot(np.maximum(np.abs(d - .3) - .9, 0), np.maximum(np.abs(h - 2.3) - 2.9 + .06 * np.abs(a - 38), 0)) - .5, np.maximum(a - 47, 24 - a) * 9 * np.pi / 180, .5) * .85
part('Collar tab', tab, (1.5, -13.5, 53), (12, -2, 64), MOSS, ['chest', 'collar'], .13, True, 1500)
snap = Decal(tab, (7.6, -16, 58.6), (-.28, 1, 0), (0, 0, 1))
part('Collar snap', lambda p: snap(p, lambda x, y: np.hypot(x, y) - 1.0, .45, soft=.3), *snap.bounds(2), METAL, ['chest', 'collar'], .07, True, 700)
