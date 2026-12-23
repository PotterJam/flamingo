from base import *

ARMS = ['chest', 'spine', 'clavicle', 'upperarm', 'forearm']


def arm_axis(c):
    c = A(c); t1 = np.clip((c - SHOULDER) @ (ELBOW - SHOULDER) / float((ELBOW - SHOULDER) @ (ELBOW - SHOULDER)), 0, 1); a = SHOULDER + (ELBOW - SHOULDER) * t1
    t2 = np.clip((c - ELBOW) @ LOW_ARM, 0, 9); b = ELBOW + LOW_ARM * t2
    return a if np.linalg.norm(c - a) < np.linalg.norm(c - b) else b


core = lambda c: (0, 0, c[2])

ARM_FOLDS = [
    ([on_arm(.22, -75, 3.5), on_arm(.42, -25, 3.5), on_arm(.6, 40, 3.4)], 1.4, .62, 1),
    ([on_arm(.3, -95, 3.5), on_arm(.58, -55, 3.4), on_arm(.86, -30, 3.3)], 1.2, .55, 1),
    ([on_arm(1.0, -30, 3.1), on_arm(.88, 25, 3.2), on_arm(.7, 75, 3.3)], 1.3, .66, -1),
    ([on_arm(1.02, -20, 3.1), on_arm(1.03, 40, 3.2), on_arm(.95, 100, 3.2)], 1.1, .58, 1),
    ([on_arm(1.05, -40, 3.0), on_arm(1.16, 15, 3.1), on_arm(1.34, 65, 3.0)], 1.1, .6, 1),
    ([on_arm(1.36, 190, 3.0), on_arm(1.26, 130, 3.1), on_arm(1.12, 95, 3.1)], 1.1, .48, 1),
    ([on_arm(.24, 250, 3.5), on_arm(.46, 205, 3.5), on_arm(.7, 160, 3.4)], 1.3, .58, -1),
    ([on_arm(1.44, -50, 2.9), on_arm(1.52, 20, 3.0), on_arm(1.66, 85, 2.9)], 1.1, .62, 1),
    ([on_arm(1.72, -20, 2.8), on_arm(1.66, 45, 2.9), on_arm(1.5, 110, 2.9)], 1.0, .55, -1),
    ([on_arm(1.74, 200, 2.8), on_arm(1.62, 150, 2.9), on_arm(1.44, 110, 2.9)], 1.0, .5, 1),
]
BODY_FOLDS = [
    ([A(7.93, -3.45, 53), A(6.55, -5.75, 51.6), A(2.4, -6.44, 51.0)], 1.1, .55, -1), ([A(8.05, -2.99, 51.6), A(7.01, -4.83, 48.2), A(6.2, -5.2, 44.6)], 1.2, .55, 1),
    ([A(5.63, -4.83, 41.3), A(5.0, -5.29, 43.6), A(5.8, -4.8, 46.4)], 1.0, .55, 1), ([A(2.2, -5.52, 41.3), A(2.6, -5.75, 43.4), A(3.6, -5.75, 45.8)], .9, .45, 1),
    ([A(7.93, 3.68, 53), A(5.98, 5.75, 50.6), A(2.18, 6.21, 49.2)], 1.2, .6, 1), ([A(7.82, 3.22, 51), A(6.55, 4.83, 47.6), A(4.83, 5.63, 44.6)], 1.15, .55, -1),
    ([A(5.06, 5.06, 41.3), A(4.14, 5.63, 44), A(4.48, 5.75, 47)], 1.0, .5, 1), ([A(1.49, 5.63, 41.3), A(.9, 5.1, 43.4), A(1.72, 5.98, 46)], .85, .42, -1),
]


def sleeve(p):
    d = tube(p, [SHOULDER - UP_ARM * .6, SHOULDER + UP_ARM * 5, ELBOW, ELBOW + LOW_ARM * 4.6, CUFF], [3.9, 3.6, 3.15, 3.0, 2.3], 18)
    for line, w, depth, lean in ARM_FOLDS: d = d + fold(p, line, arm_axis, w, depth * 1.6, lean)
    return d


def shell(p):
    q = limb(p, None); z = p[:, 2]
    d = smin(torso(p, 0) - .8 - .8 * bump(z - 42.6, 1.8), sleeve(q), 1.7)
    for line, w, depth, lean in BODY_FOLDS: d = d + fold(q, line, core, w, depth * 1.5, lean)
    return smin(d, np.minimum(torso(p, 0) - .42, tube(q, [SHOULDER - UP_ARM * .6, ELBOW, CUFF], [2.9, 2.3, 1.7], 8)), .25)


def gap(p): return np.abs(p[:, 0]) - (.02 + 3.6 * np.clip((p[:, 2] - 53) / 5, 0, 1) ** 1.3)


def jacket(p):
    d = smax(shell(p), -(torso(p) + .1), .12)
    d = smax(d, -smax(gap(p), p[:, 1] + .5, .2), .14); d = smax(d, 40.6 - p[:, 2], .3)
    d = smax(d, -(ellipsoid(p, (0, .4, 60), (4.8, 4.6, 4.6))), .4)
    return smax(d, (limb(p, None) - CUFF) @ LOW_ARM, .3)


part('Jacket', jacket, (-26.5, -8.5, 36.5), (26.5, 8.5, 62.5), JACKET, ARMS, .16, faces=16000)


def band(p):
    rib = .14 * bump(np.sin(np.arctan2(p[:, 1], p[:, 0]) * 18), .45)
    return smax(torso(p) - 1.05 + rib, np.abs(p[:, 2] - 39.9) - 1.2, .25)


part('Jacket hem', lambda p: smax(band(p), -(torso(p) - .2), .1), (-9, -7.5, 38), (9, 7.5, 41.6), STRAP, ['spine', 'pelvis'], .14, faces=2400)


def cuff(p):
    t = (p - CUFF) @ LOW_ARM; r = norm(p - CUFF - t[:, None] * LOW_ARM)
    return smax(np.hypot(np.maximum(np.abs(t) - .85, 0), np.maximum(r - 2.15, 0)) - .32, -(r - 1.2), .15) + .2 * bump(t + .1, .13)


part('Cuff', cuff, (18.5, -5, 36), (27.5, 5, 46.5), STRAP, ['forearm'], .12, True, 1500)


SECTION = [A(7.9, 60.5), A(10.6, 60.7), A(12.9, 59.3), A(14.2, 57.0)]
LENGTHS = [float(np.linalg.norm(b - a)) for a, b in zip(SECTION, SECTION[1:])]; SPAN = sum(LENGTHS)
mid = A(SHOULDER[0], SHOULDER[2])
RIM = [a + (b - a) * t for a, b in zip(SECTION, SECTION[1:]) for t in np.linspace(0, 1, 12)]
TURNS = [float(np.degrees(np.arctan2(*(q - mid)))) for q in RIM]
RUNS = [float(r) for r in np.concatenate([o + l * np.linspace(0, 1, 12) for o, l in zip([0, LENGTHS[0], LENGTHS[0] + LENGTHS[1]], LENGTHS)])]
TURNS = [TURNS[0] - 30, *[t + i * 1e-4 for i, t in enumerate(TURNS)], TURNS[-1] + 30]; RUNS = [-3, *RUNS, SPAN + 3]


def dome(p):
    y = p[:, 1] - .3; rel = np.stack([p[:, 0] - SHOULDER[0], p[:, 2] - SHOULDER[2]], -1); r = np.maximum(norm(rel), .3)
    drop = .26 * np.maximum(np.abs(y) - .8, 0) + .052 * y * y
    q = rel * (1 + drop / r)[:, None] + mid; best = np.full(len(p), 1e9, np.float32); inner = best * 0
    for a, b in zip(SECTION, SECTION[1:]):
        t, v = seg(q, a, b); d = norm(v); on = d < best; n = unit(A((b - a)[1] * -1, (b - a)[0]))
        best = np.where(on, d, best); inner = np.where(on, v @ n, inner)
    turn = np.degrees(np.arctan2(rel[:, 0], rel[:, 1])); return best, np.interp(turn, TURNS, RUNS), inner, y


border = lambda s, y, inset=0.: box2(s - SPAN / 2, y, SPAN + .8 - inset * 2, 6.4 - .12 * s - inset * 2, max(.3, 1.7 - inset))
SEAMS = (LENGTHS[0] + .1, LENGTHS[0] + LENGTHS[1] + .1)


def guard(p):
    d, s, n, y = dome(p); d = d - .5
    for at in SEAMS: d = d + .42 * bump(s - at, .14) - .16 * bump(s - at + .6, .45)
    return smax(d, border(s, y), .22) * .8


PAD = ['clavicle']
box_ = ((3.6, -7.2, 49), (19.5, 7.8, 64.5))
part('Shoulder guard', guard, *box_, MINT, PAD, .12, True, 4200)


def lipped(p):
    d, s, n, y = dome(p); b = border(s, y); return smax(smax(np.maximum(d, 0) - .4, b - .34, .1), -b - .1, .06) * .8


part('Guard edge', lipped, *box_, STRAP, PAD, .1, True, 3000)
part('Guard lining', lambda p: (lambda d, s, n, y: smax(np.abs(n + .75) - .3, border(s, y, .35), .1) * .8)(*dome(p)), *box_, STRAP, PAD, .17, True, 1200)
bolt = Decal(guard, (11.7, -2.2, 68), (0, 0, -1), (0, 1, 0))


def screw(deck, r, lift):
    return lambda p: smax(deck(p, lambda x, y: np.hypot(x, y) - r, lift, soft=.3, deep=3), -deck(p, lambda x, y: box2(x + y * .5, y, r * .3, r * 1.5, .05), 3, sink=-lift * .55), .03)


part('Guard screw', screw(bolt, .92, .42), *bolt.bounds(2.2), METAL, PAD, .065, True, 900)

edge_x = lambda z, off: .3 + off
thread('Placket stitching', shell, [[A(off, -10, z) for z in np.linspace(41.8, 53, 9)] for off in (1.25,)], (0, 1, 0), DARK, ARMS, .7, .4, .08, .02, True)
thread('Placket seam', shell, [[A(.72, -10, z) for z in np.linspace(41.4, 53.4, 9)]], (0, 1, 0), DARK, ARMS, 0, 0, .08, 0, True)
thread('Zip', shell, [[A(0, -10, z) for z in np.linspace(41.4, 53, 12)]], (0, 1, 0), METAL, ARMS, .24, .16, .24, .04)
thread('Yoke seam', shell, [[A(x, 10, 54.6 - .015 * x * x) for x in np.linspace(-7.6, 7.6, 9)]], (0, -1, 0), DARK, ARMS, 0, 0, .08, 0)
thread('Yoke stitching', shell, [[A(x, 10, 53.8 - .015 * x * x) for x in np.linspace(-7.6, 7.6, 9)]], (0, -1, 0), DARK, ARMS, .7, .4, .08, .02)

pull = Decal(shell, (0, -12, 53.4), (0, 1, 0), (0, 0, 1))
part('Zip pull', lambda p: pull(p, lambda x, y: np.minimum(box2(x, y - .9, 3.5, 1.35, .25), box2(x, y + 1.0, 1.5, 3.1, .25)), .95, soft=.2, deep=3), *pull.bounds(3.6), GOLD, ['chest'], .08, faces=1200)

pocket = Decal(shell, (5.0, -11, 47.6), (0, 1, 0), (.1, 0, 1))
part('Chest pocket', lambda p: pocket(p, lambda x, y: box2(x, y + .4, 4.2, 4.4, .5), .4), *pocket.bounds(3.6), JACKET, ARMS, .11, True, 1200)
part('Pocket flap', lambda p: pocket(p, lambda x, y: box2(x, y - 1.6, 4.6, 1.7, .3), .75), *pocket.bounds(3.6), MINT, ARMS, .1, True, 900)
patch_ = Decal(shell, (0, 11, 49.6), (0, -1, 0), (0, 0, 1))


def wave(x, y):
    a = np.abs(x); d = np.hypot(x, y) - 1.0
    for ang in (-.5, .12, .74):
        u, v = a * np.cos(ang) + y * np.sin(ang), -a * np.sin(ang) + y * np.cos(ang); d = np.minimum(d, np.maximum(np.abs(v) - np.interp(u, [1.3, 2.2, 3.6], [.3, .5, .03]), np.maximum(1.4 - u, u - 3.6)))
    return d


part('Back badge', lambda p: patch_(p, wave, .22, deep=3), *patch_.bounds(4.4), MINT, ['chest', 'spine'], .1, faces=1600)


def collar(p, inner=0., rise=0., thick=.42):
    x, y, z = p.T; y = y - .8; h = z - 56.6 + y * -.1
    a = np.degrees(np.arctan2(np.abs(x), -y)); r = np.hypot(x * .95, y * 1.02)
    top = 5.4 + .5 * step(a, 70, 160) + rise + .9 * step(a, 62, 44)
    R = 5.9 + .3 * np.clip(h, -1, 8) + .7 * step(h, 1, 5) * step(a, 100, 40) - inner
    d = smax(smax(np.abs(r - R) - thick, h - top, .16), -.9 - h, .3)
    return smax(d, (34 + 1.7 * np.clip(h, 0, 8) - a) * r * np.pi / 180, .16) * .9


part('Collar', collar, (-11, -10, 55), (11, 11.5, 66), JACKET, ['chest'], .13, faces=4200)
part('Collar lining', lambda p: collar(p, .62, -.35, .3), (-11, -10, 55), (11, 11.5, 66), STRAP, ['chest'], .14, faces=2600)
snap = Decal(collar, (10.8, -7.6, 60.2), (-.8, .6, 0), (0, 0, 1))
part('Collar snap', screw(snap, 1.15, .45), *snap.bounds(2.4), METAL, ['chest'], .065, True, 900)


def round_collar(deg, h):
    a = np.radians(deg); return A(np.sin(a) * 13, .8 - np.cos(a) * 13, 56.6 + h)


thread('Collar stitching', collar, [[round_collar(a, 4.7 + .4 * float(step(np.float32(a), 70, 160))) for a in np.linspace(56, 180, 12)]], ('to', (0, .8, 60)), DARK, ['chest'], .7, .4, .08, .02, True)
part('Shirt', lambda p: smax(torso(p, -.35) + 1.3 * step(np.abs(p[:, 0]), 4.2, 6), 50 - p[:, 2], .3), (-9, -5.6, 49), (9, 5.6, 60), STRAP, ['chest', 'spine'], .22, faces=900)
