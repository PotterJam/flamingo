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
    ([A(7.93, -3.45, 53), A(6.55, -5.75, 51.6), A(2.99, -6.44, 51.4)], 1.0, .5, -1), ([A(8.05, -2.99, 51.6), A(7.01, -4.83, 48.2), A(6.9, -4.94, 44.6)], 1.1, .55, 1),
    ([A(5.63, -4.83, 41.3), A(5.4, -5.29, 43.6), A(6.44, -4.6, 46.4)], .95, .52, 1), ([A(2.76, -5.52, 41.3), A(3.1, -5.75, 43.4), A(3.91, -5.75, 45.4)], .8, .42, 1),
    ([A(7.93, 3.68, 53), A(5.98, 5.75, 50.6), A(2.18, 6.21, 49.2)], 1.2, .6, 1), ([A(7.82, 3.22, 51), A(6.55, 4.83, 47.6), A(4.83, 5.63, 44.6)], 1.15, .55, -1),
    ([A(5.06, 5.06, 41.3), A(4.14, 5.63, 44), A(4.48, 5.75, 47)], 1.0, .5, 1), ([A(1.49, 5.63, 41.3), A(.9, 5.1, 43.4), A(1.72, 5.98, 46)], .85, .42, -1),
]


def sleeve(p):
    d = tube(p, [SHOULDER - UP_ARM * .6, SHOULDER + UP_ARM * 5, ELBOW, CUFF], [3.9, 3.5, 3.0, 2.7], 14)
    for line, w, depth, lean in ARM_FOLDS: d = d + fold(p, line, arm_axis, w * 1.0, depth * 1.7, lean)
    return d
def shell(p):
    q = limb(p, None); x, y, z = p.T
    body = torso(p, 0) - .8 - .7 * bump(z - 42.6, 1.6)
    d = smin(body, sleeve(q), 1.7)
    for line, w, depth, lean in BODY_FOLDS: d = d + fold(q, line, core, w * 1.0, depth * 1.6, lean)
    return smin(d, np.minimum(torso(p, 0) - .42, tube(q, [SHOULDER - UP_ARM * .6, ELBOW, CUFF], [2.9, 2.2, 1.9], 8)), .25)
def gap(p):
    x, y, z = p.T; return np.abs(x) - (.3 + 4.4 * np.clip((z - 41) / 16, 0, 1) ** 1.2)
def jacket(p):
    x, y, z = p.T; g = gap(p)
    d = shell(p) - .22 * step(1.25 - g, 0, .16) * step(-y, 0, 1)
    d = smax(d, -(torso(p) - .28), .12); d = smax(d, -smax(g, y + .5, .2), .14); d = smax(d, 40.6 - z, .3)
    d = smax(d, -(ellipsoid(p, (0, .4, 60), (4.6, 4.2, 4.6))), .4)
    return smax(d, (limb(p, None) - CUFF) @ LOW_ARM, .3)
part('Jacket', jacket, (-23.5, -8.5, 39.5), (23.5, 8.5, 62.5), CREAM, ARMS, .15, faces=16000)
quick = lambda p: np.minimum(torso(p, 0) - .8 - .7 * bump(p[:, 2] - 42.6, 1.6), 9)

def band(p):
    rib = .13 * bump(np.sin(np.arctan2(p[:, 1], p[:, 0]) * 24), .45)
    return smax(smax(torso(p) - 1.05 + rib, np.abs(p[:, 2] - 39.9) - 1.15, .25), -smax(gap(p) - .1, p[:, 1], .1), .1)
part('Jacket hem', lambda p: smax(band(p), -(torso(p) - .2), .1), (-9, -7.5, 38), (9, 7.5, 41.6), CREAM, ['spine', 'pelvis'], .13, faces=3000)
def rolled(p):
    c = CUFF - LOW_ARM * .2; t = (p - c) @ LOW_ARM; r = norm(p - c - t[:, None] * LOW_ARM)
    lip = .12 * np.sin(np.arctan2((p - c) @ FRONT, (p - c) @ ARM_UP) * 3 + t * 2)
    return smax(np.hypot(np.maximum(np.abs(t) - .75, 0), np.maximum(r - 2.8 - lip, 0)) - .3, -(r - 1.6), .15) + .18 * bump(t - .15, .12)
part('Sleeve roll', rolled, (15.5, -5, 39.5), (25, 5.5, 50), CREAM, ['forearm'], .12, True, 1800)
part('Shirt', lambda p: smax(torso(p, -.35) + 1.3 * step(np.abs(p[:, 0]), 4.2, 6), 38.6 - p[:, 2], .3), (-9, -5.6, 38), (9, 5.6, 60), INDIGO, ['chest', 'spine'], .2, faces=2200)


SECTION = [A(7.6, 60.7), A(10.6, 60.9), A(13.0, 59.3), A(14.2, 56.9)]
LENGTHS = [float(np.linalg.norm(b - a)) for a, b in zip(SECTION, SECTION[1:])]; SPAN = sum(LENGTHS)
mid = A(SHOULDER[0], SHOULDER[2])
RIM = [a + (b - a) * t for a, b in zip(SECTION, SECTION[1:]) for t in np.linspace(0, 1, 12)]
TURNS = [float(np.degrees(np.arctan2(*(q - mid)))) for q in RIM]; RUNS = [float(np.linalg.norm(a) if False else r) for a, r in zip(RIM, np.concatenate([o + l * np.linspace(0, 1, 12) for o, l in zip([0, LENGTHS[0], LENGTHS[0] + LENGTHS[1]], LENGTHS)]))]
TURNS = [TURNS[0] - 30, *[t + i * 1e-4 for i, t in enumerate(TURNS)], TURNS[-1] + 30]; RUNS = [-3, *RUNS, SPAN + 3]
def dome(p):
    y = p[:, 1] - .3; rel = np.stack([p[:, 0] - SHOULDER[0], p[:, 2] - SHOULDER[2]], -1); r = np.maximum(norm(rel), .3)
    drop = .26 * np.maximum(np.abs(y) - .8, 0) + .052 * y * y
    q = rel * (1 + drop / r)[:, None] + A(SHOULDER[0], SHOULDER[2]); best = np.full(len(p), 1e9, np.float32); inner = best * 0
    for a, b, l in zip(SECTION, SECTION[1:], LENGTHS):
        t, v = seg(q, a, b); d = norm(v); on = d < best; n = unit(A((b - a)[1] * -1, (b - a)[0]))
        best = np.where(on, d, best); inner = np.where(on, v @ n, inner)
    turn = np.degrees(np.arctan2(rel[:, 0], rel[:, 1])); return best, np.interp(turn, TURNS, RUNS), inner, y
border = lambda s, y, inset=0.: box2(s - SPAN / 2, y, SPAN + .8 - inset * 2, 6.2 - .1 * s - inset * 2, max(.3, 1.3 - inset))
SEAMS = (LENGTHS[0] + .1, LENGTHS[0] + LENGTHS[1] + .1)
def guard(p, swell=0.):
    d, s, n, y = dome(p); d = d - .42 - swell
    for at in SEAMS: d = d + .34 * bump(s - at, .13) - .1 * bump(s - at + .55, .4)
    return smax(d, border(s, y), .16) * .8
PAD = ['clavicle']
box_ = ((3.6, -7.2, 49), (19.5, 7.8, 64.5))
part('Shoulder guard', guard, *box_, RED, PAD, .12, True, 4200)
def lipped(p):
    d, s, n, y = dome(p); b = border(s, y); return smax(smax(np.maximum(d, 0) - .56, b - .1, .1), -b - .42, .06) * .8
part('Guard edge', lipped, *box_, GLOVE, PAD, .1, True, 3600)
def under(p):
    d, s, n, y = dome(p); return smax(np.abs(n + .75) - .3, border(s, y, .35), .1) * .8
part('Guard lining', under, *box_, INDIGO, PAD, .17, True, 1200)


def on_guard(s, y):
    run = 0
    for a, b, l in zip(SECTION, SECTION[1:], LENGTHS):
        if s <= run + l or l is LENGTHS[-1]: q = a + (b - a) * (s - run) / l; break
        run += l
    rel = q - A(SHOULDER[0], SHOULDER[2]); y0 = y; drop = .26 * max(abs(y0) - .8, 0) + .052 * y0 * y0; r = float(np.linalg.norm(rel)); q = A(SHOULDER[0], SHOULDER[2]) + rel * (1 - drop / r) * 1.0
    out = rel / r; return A(q[0] + out[0] * 1.1, y0 + .3, q[1] + out[1] * 1.1)
def panel(a, b, inset=.45, wide=2.1):
    ring = [(a + inset, -wide), (b - inset, -wide), (b - inset, wide), (a + inset, wide), (a + inset, -wide)]; out = []
    for (s0, y0), (s1, y1) in zip(ring, ring[1:]): out.append([on_guard(s0 + (s1 - s0) * t, y0 + (y1 - y0) * t) for t in np.linspace(0, 1, 7)])
    return out
aim_in = ('to', (SHOULDER[0], .3, SHOULDER[2]))
edges = [0, *SEAMS, SPAN]
thread('Guard stitching', guard, [l for a, b in zip(edges, edges[1:]) for l in panel(a, b)], aim_in, GLOVE, PAD, .6, .32, .08, .03, True)

thread('Guard seam', guard, [[on_guard(at, y) for y in np.linspace(-2.7, 2.7, 7)] for at in SEAMS], aim_in, INDIGO, PAD, 0, 0, .1, .02, True)
near_chest = shell
strap = Decal(near_chest, (7.9, -10, 54.6), (0, 1, 0), (.1, 0, 1))
part('Guard strap', lambda p: strap(p, lambda x, y: box2(x, y - 1.6, 2.0, 5.2, .2), .5, deep=3), *strap.bounds(4.8), GLOVE, ['chest', 'clavicle'], .11, True, 700)
def buckle(p):
    outer = strap(p, lambda x, y: box2(x, y + .1, 3.3, 3.1, .45), .95, deep=3); hole = strap(p, lambda x, y: box2(x, y + .3, 2.2, 1.7, .2), 3, sink=-.62, deep=4)
    return np.minimum(smax(outer, -hole, .06), strap(p, lambda x, y: box2(x, y + .45, 1.5, .95, .12), 1.02, deep=3))
part('Buckle', buckle, *strap.bounds(3.4), METAL, ['chest', 'clavicle'], .08, True, 1500)

pocket = Decal(near_chest, (5.2, -10, 48.2), (0, 1, 0), (.02, 0, 1))
def pouch(x, y): return np.maximum(box2(x, y + .5, 4.3, 4.8, .5), -9)
def pleated(p):
    x, y, n = pocket.local(p); return pocket(p, pouch, .42) + .3 * bump(np.abs(x) - .62, .09) * (y < .8)
part('Chest pocket', pleated, *pocket.bounds(3.6), CREAM, ARMS, .1, True, 1600)
def flap(x, y): return np.maximum(box2(x, y - 1.35, 4.7, 2.3, .22), -(y - .32 - .42 * np.abs(np.abs(x) - 0) / 2.3 + .0) * .9)
part('Pocket flap', lambda p: pocket(p, flap, .82), *pocket.bounds(3.6), PIPING, ARMS, .09, True, 1100)
part('Pocket stud', lambda p: pocket(p, lambda x, y: np.hypot(x, y - 1.05) - .46, 1.12, soft=.25), *pocket.bounds(2.4), METAL, ARMS, .065, True, 500)
local = lambda deck, x, y, up=2.5: deck.c + deck.s * x + deck.u * y + deck.n * up
thread('Pocket stitching', lambda p: pocket(p, flap, .82, deep=4), [[local(pocket, x, y) for x, y in l] for l in ([(-2.05, 2.2), (-2.05, 1.5), (-2.05, .98)], [(-2.05, .98), (-1, .8), (0, .62)], [(0, .62), (1, .8), (2.05, .98)], [(2.05, .98), (2.05, 1.5), (2.05, 2.2)])], -pocket.n, FUR, ARMS, .42, .26, .065, .02, True)
thread('Pouch stitching', lambda p: pocket(p, pouch, .42, deep=4), [[local(pocket, x, y) for x, y in l] for l in ([(-1.8, .1), (-1.8, -1.2), (-1.75, -2.5)], [(-1.7, -2.55), (0, -2.6), (1.7, -2.55)], [(1.75, -2.5), (1.8, -1.2), (1.8, .1)])], -pocket.n, FUR, ARMS, .42, .26, .065, .02, True)

edge_x = lambda z, off: .3 + 4.4 * np.clip((z - 41) / 16, 0, 1) ** 1.2 + off
thread('Placket stitching', shell, [[A(edge_x(z, off), -10, z) for z in np.linspace(41.8, 55, 9)] for off in (.32, 1.02)], (0, 1, 0), FUR, ARMS, .55, .32, .07, .24, True)
thread('Side seam', shell, [[A(10, -.4, 51), A(10, -.4, 48), A(10, -.4, 45), A(10, -.4, 41.6)]], (-1, 0, 0), FUR, ARMS, 0, 0, .06, 0, True)
thread('Yoke seam', shell, [[A(x, 10, 54.6 - .015 * x * x) for x in np.linspace(-7.6, 7.6, 9)]], (0, -1, 0), FUR, ARMS, 0, 0, .06, 0)
thread('Yoke stitching', shell, [[A(x, 10, 54.0 - .015 * x * x) for x in np.linspace(-7.6, 7.6, 9)]], (0, -1, 0), FUR, ARMS, .55, .32, .07, .02)
teeth = [A(edge_x(z, -.06), -10, z) for z in np.linspace(41.4, 54, 12)]
thread('Zip', lambda p: np.maximum(shell(p) - .1, -9), [teeth], (0, 1, 0), METAL, ARMS, .22, .16, .14, .05, True)
pull = Decal(near_chest, (.55, -10, 43.2), (0, 1, 0), (0, 0, 1))
part('Zip pull', lambda p: pull(p, lambda x, y: np.minimum(box2(x, y - .5, .8, 1.0, .2), np.maximum(box2(x, y + .75, .62, 1.7, .25), -box2(x, y + .95, .26, .7, .1))), .55), *pull.bounds(2.2), METAL, ARMS, .06, faces=700)

badge = Decal(near_chest, (0, 9, 50.8), (0, -1, 0), (0, 0, 1))
def wing(x, y):
    a = np.abs(x); d = np.minimum(np.maximum(np.abs(y - .1 * a * a * .3 - .05) - np.interp(a, [0, 1.4, 4.4], [1.3, .9, .05]), a - 4.4) * .8, np.hypot(x, y) - 1.35)
    return np.maximum(d, .13 - np.abs(np.abs(y - .1 * a * a * .3 + .1) - .0) * (a > 1.5) - 9 * (a <= 1.5))
part('Back wings', lambda p: badge(p, wing, .24, deep=3), *badge.bounds(5), RED, ['chest'], .11, faces=1800)
part('Back star', lambda p: badge(p, lambda x, y: np.hypot(x, y) - .7, .36), *badge.bounds(1.8), GOLD, ['chest'], .07, faces=300)


def collar(p, inner=0., rise=0., thick=.4):
    x, y, z = p.T; y = y - .8; h = z - 56.8 + y * -.1
    a = np.degrees(np.arctan2(np.abs(x), -y)); r = np.hypot(x * .97, y * 1.04)
    top = 7.4 + .7 * step(a, 70, 160) + rise - .5 * step(a, 60, 40)
    R = 5.5 + .2 * np.clip(h, -1, 8) + .7 * step(h, 1, 6) * step(a, 100, 40) - inner
    d = smax(smax(np.abs(r - R) - thick, h - top, .16), -.9 - h, .3)
    return smax(d, (37 + 1.3 * np.clip(h, 0, 8) - a) * r * np.pi / 180, .16) * .9
part('Collar', collar, (-10.5, -9.5, 55), (10.5, 11, 68), CREAM, ['chest'], .12, faces=4200)
def fleece(p):
    x, y, z = p.T; a = np.arctan2(y - .8, x); tuft = np.abs(np.mod(a * 5.3 + z * .16, 1) - .5) + .6 * np.abs(np.mod(a * 9.1 - z * .23 + .3, 1) - .5)
    return collar(p, .72, .55 + tuft * 1.3, .55) - .22 * saw(a * 5.3 + z * .16, .4) * step(z, 58, 61)
part('Collar fleece', fleece, (-10.5, -9.5, 55), (10.5, 11, 70), WINE, ['chest'], .12, faces=4600)
snap = Decal(collar, (10.4, -5.2, 61.6), (-.87, .5, 0), (0, 0, 1))
def slotted(x, y): return np.hypot(x, y) - 1.12
part('Collar snap', lambda p: smax(snap(p, slotted, .5, soft=.3), -snap(p, lambda x, y: box2(x + y * .25, y, .2, 1.7, .05), 2, sink=-.3), .03), *snap.bounds(2.2), METAL, ['chest'], .055, True, 900)
def round_collar(deg, h):
    a = np.radians(deg); return A(np.sin(a) * 12, .8 - np.cos(a) * 12, 56.8 + h)
thread('Collar stitching', collar, [[round_collar(51.5, 6.5), round_collar(47, 3.4), round_collar(43, .3)], [round_collar(a, 6.5 + .7 * float(step(np.float32(a), 70, 160))) for a in np.linspace(52, 180, 12)]], ('to', (0, .8, 60)), FUR, ['chest'], .55, .32, .07, .02, True)
