from base import *

ARMS = ['chest', 'spine', 'clavicle', 'upperarm', 'forearm']
def arm_axis(c):
    c = A(c); t1 = np.clip((c - SHOULDER) @ (ELBOW - SHOULDER) / float((ELBOW - SHOULDER) @ (ELBOW - SHOULDER)), 0, 1); a = SHOULDER + (ELBOW - SHOULDER) * t1
    t2 = np.clip((c - ELBOW) @ LOW_ARM, 0, 9); b = ELBOW + LOW_ARM * t2
    return a if np.linalg.norm(c - a) < np.linalg.norm(c - b) else b
core = lambda c: (0, 0, c[2])
arm = lambda t, deg, r: on_arm(t, deg, r + 1.05)

ARM_FOLDS = [
    ([arm(.22, -75, 3.47), arm(.42, -25, 3.47), arm(.6, 40, 3.36)], 1.3, .66, 1),
    ([arm(.3, -95, 3.47), arm(.58, -55, 3.36), arm(.86, -30, 3.25)], 1.2, .62, 1),
    ([arm(1.0, -30, 3.02), arm(.88, 25, 3.14), arm(.7, 75, 3.25)], 1.2, .74, -1),
    ([arm(1.02, -20, 3.02), arm(1.03, 40, 3.14), arm(.95, 100, 3.14)], 1.1, .62, 1),
    ([arm(1.08, -40, 2.91), arm(1.2, 15, 3.02), arm(1.4, 65, 2.8)], 1.1, .66, 1),
    ([arm(1.5, 190, 2.8), arm(1.34, 130, 2.95), arm(1.14, 95, 3.02)], 1.0, .5, 1),
    ([arm(1.42, -50, 2.7), arm(1.52, 10, 2.7), arm(1.68, 70, 2.5)], 1.0, .62, 1),
    ([arm(1.72, 150, 2.4), arm(1.6, 90, 2.6), arm(1.5, 30, 2.7)], .9, .5, -1),
    ([arm(.24, 250, 3.47), arm(.46, 205, 3.47), arm(.7, 160, 3.36)], 1.2, .58, -1),
    ([arm(1.0, 235, 3.02), arm(.92, 190, 3.14), arm(.78, 150, 3.25)], 1.05, .5, 1),
    ([arm(.34, 60, 3.6), arm(.52, 90, 3.5), arm(.78, 118, 3.3)], .9, .52, 1),
]
wide = lambda *v: A(v[0] * 1.09, v[1] * 1.12, v[2])
BODY_FOLDS = [
    ([wide(7.93, -3.45, 53), wide(6.55, -5.75, 51.6), wide(2.99, -6.44, 51.4)], 1.0, .5, -1), ([wide(8.05, -2.99, 51.6), wide(7.01, -4.83, 48.2), wide(6.9, -4.94, 44.6)], 1.1, .55, 1),
    ([wide(5.63, -4.83, 41.3), wide(5.4, -5.29, 43.6), wide(6.44, -4.6, 46.4)], .95, .52, 1), ([wide(2.76, -5.52, 41.3), wide(3.1, -5.75, 43.4), wide(3.91, -5.75, 45.4)], .8, .42, 1),
    ([wide(7.93, 3.68, 53), wide(5.98, 5.75, 50.6), wide(2.18, 6.21, 49.2)], 1.2, .6, 1), ([wide(7.82, 3.22, 51), wide(6.55, 4.83, 47.6), wide(4.83, 5.63, 44.6)], 1.15, .55, -1),
    ([wide(5.06, 5.06, 41.3), wide(4.14, 5.63, 44), wide(4.48, 5.75, 47)], 1.0, .5, 1), ([wide(1.49, 5.63, 41.3), wide(.9, 5.1, 43.4), wide(1.72, 5.98, 46)], .85, .42, -1),
]


def sleeve(p):
    d = tube(p, [SHOULDER - UP_ARM * .6, SHOULDER + UP_ARM * 5, ELBOW, CUFF], [4.9, 4.7, 4.15, 3.0], 14)
    for line, w, depth, lean in ARM_FOLDS: d = d + fold(p, line, arm_axis, w, depth * 1.7, lean)
    return d
def shell(p):
    q = limb(p, None)
    body = torso(p, 0) - .9 - 1.0 * bump(p[:, 2] - 42.6, 1.7)
    d = smin(body, sleeve(q), 1.8)
    for line, w, depth, lean in BODY_FOLDS: d = d + fold(q, line, core, w, depth * 1.6, lean)
    return smin(d, np.minimum(torso(p, 0) - .45, tube(q, [SHOULDER - UP_ARM * .6, ELBOW, CUFF], [3.2, 2.6, 2.1], 8)), .25)
def gap(p):
    return np.abs(p[:, 0]) - (.2 + 3.6 * np.clip((p[:, 2] - 53) / 6, 0, 1) ** 1.2)
def jacket(p):
    x, y, z = p.T; g = gap(p)
    d = shell(p) - .2 * step(1.1 - g, 0, .16) * step(-y, 0, 1)
    d = smax(d, -(torso(p) - .28), .12); d = smax(d, -smax(g, y + .5, .2), .14); d = smax(d, 40.6 - z, .3)
    d = smax(d, -(ellipsoid(p, (0, .4, 60.4), (5.0, 4.8, 4.2))), .4)
    return smax(d, (limb(p, None) - CUFF) @ LOW_ARM, .3)
part('Jacket', jacket, (-26, -9.4, 39), (26, 9.4, 63), TEAL, ARMS, .15, faces=16000)
part('Shirt', lambda p: smax(torso(p, -.35) + 1.3 * step(np.abs(p[:, 0]), 4.2, 6), 38.6 - p[:, 2], .3), (-9.5, -6.4, 38), (9.5, 6.4, 60), DARK, ['chest', 'spine'], .2, faces=2000)

def band(p):
    rib = .16 * bump(np.sin(np.arctan2(p[:, 1], p[:, 0]) * 22), .45)
    return smax(smax(torso(p) - 1.05 + rib, np.abs(p[:, 2] - 39.7) - 1.35, .3), -(torso(p) - .2), .1)
part('Jacket hem', band, (-10, -8, 37.6), (10, 8, 41.8), RIB, ['spine', 'pelvis'], .13, faces=3000)

def ring(p, at, half, radius, ribs=0.):
    t = (p - at) @ LOW_ARM; r = norm(p - at - t[:, None] * LOW_ARM); turn = np.arctan2((p - at) @ FRONT, (p - at) @ ARM_UP)
    return smax(np.hypot(np.maximum(np.abs(t) - half, 0), np.maximum(r - radius, 0)) - .3 + ribs * bump(np.sin(turn * 9), .45), -(r - 1.3), .15)
part('Cuff', lambda p: ring(p, CUFF + LOW_ARM * .5, .75, 2.5), (17, -5.5, 36), (28, 5.5, 47.5), ORANGE, ['forearm'], .12, True, 1500)


def strap_x(z, y):
    return np.where(y < 0, np.interp(z, [40, 48, 55, 60], [4.9, 6.2, 7.4, 7.9]), np.interp(z, [40, 46, 53, 60], [2.0, 3.4, 5.8, 7.9]))
def strap(p):
    x, y, z = p.T; s = shell(p)
    return smax(smax(smax(s - .55, np.abs(np.abs(x) - strap_x(z, y)) - 1.15, .14), -(s + .35), .05), 41 - z, .1) * .85
part('Harness', lambda p: smax(strap(p), .2 - p[:, 0], .1), (0, -9.5, 40.5), (12.5, 9.5, 63.5), LEATHER, ARMS, .13, True, 3400)
clip = Decal(lambda p: shell(p) - .3, (7.2, -12, 60), (0, 1, -.7), (.14, .7, 1))
def buckle(p):
    outer = clip(p, lambda x, y: box2(x, y, 4.1, 3.3, .5), .95, deep=3); hole = clip(p, lambda x, y: box2(x, y, 2.5, 1.7, .25), 3, sink=-.5, deep=4)
    return np.minimum(smax(outer, -hole, .06), clip(p, lambda x, y: box2(x, y, .6, 2.2, .12), 1.0, deep=3))
part('Buckle', buckle, *clip.bounds(4), METAL, ['chest', 'clavicle', 'upperarm'], .085, True, 1700)
spine_at = Decal(shell, (0, 14, 46), (0, -1, 0), (0, 0, 1))
part('Harness ring', lambda p: smax(spine_at(p, lambda x, y: np.hypot(x, y) - 1.9, 1.05), -spine_at(p, lambda x, y: np.hypot(x, y) - 1.0, 3, sink=-.5), .06), (-3, 2, 43), (3, 9.5, 49), METAL, ['chest', 'spine'], .09, faces=900)
part('Harness tab', lambda p: spine_at(p, lambda x, y: box2(x, y + 2.8, 2.6, 5.4, .3), .6), (-2.4, 2, 39.5), (2.4, 9.5, 48), LEATHER, ['chest', 'spine'], .12, faces=700)


def lapel(p, puff=0.):
    x, y, z = p.T; y = y - .7
    a = np.degrees(np.arctan2(np.abs(x), -y)); r = np.hypot(x * .97, y * 1.12); behind = step(a, 70, 150); front = step(a, 85, 35)
    q = np.stack([r, z], -1); top = 63.0 + 1.5 * behind - 1.3 * front; turn = np.arctan2(y, x); tuft = .3 * np.abs(np.sin(turn * 11 + .7 * np.sin(turn * 4))) + .16 * np.sin(turn * 7 + 1); out = 10.7 + .5 * behind + .1 * front + tuft; low = 59.8 + 1.4 * behind - 2.4 * front - tuft * .5
    def leg(ax, ay, bx, by, ra, rb):
        dx, dy = bx - ax, by - ay; t = np.clip(((r - ax) * dx + (z - ay) * dy) / (dx * dx + dy * dy), 0, 1); return np.hypot(r - ax - t * dx, z - ay - t * dy) - ra - (rb - ra) * t
    d = smin(leg(5.7, 56.6, 6.3, top, .7, .85), leg(6.3, top, out, low, .85, 1.0), .8)
    return smax(d, (np.interp(z, [56, 59, 64], [21, 24, 40]) - a) * r * np.pi / 180, .9)
def wool(p):
    x, y, z = p.T; turn = np.arctan2(y - .7, x)
    curl = np.sin(turn * 9 + z * .9 + np.sin(z * 1.3)) * np.sin(z * 1.5 + np.sin(turn * 6) * 1.6) + .5 * np.sin(turn * 21 - z * 1.7) * np.sin(z * 2.6 + turn * 3)
    return lapel(p) - .13 * curl
part('Collar', wool, (-14.4, -13.4, 54), (14.4, 13.8, 67), FLEECE, ['chest'], .13, faces=9000)
snap = Decal(lapel, (10.9, -14.1, 69.4), (-.52, .62, -.62), (0, .4, 1))
part('Collar snap', lambda p: smax(snap(p, lambda x, y: np.hypot(x, y) - 1.2, .55, soft=.3), -snap(p, lambda x, y: np.abs(np.hypot(x, y) - .78) - .08, 2, sink=-.42), .03), *snap.bounds(2.4), METAL, ['chest'], .06, True, 900)

teeth = [A(0, -11, z) for z in np.linspace(41.4, 54, 9)]
thread('Zip', lambda p: smax(shell(p) - .1, -9 + 0 * p[:, 0], .1), [teeth], (0, 1, 0), BRASS, ARMS, .26, .2, .34, .1)
pull = Decal(shell, (0, -12, 54.2), (0, 1, 0), (0, 0, 1))
part('Zip pull', lambda p: np.minimum(pull(p, lambda x, y: box2(x, y - 1.0, 2.9, 1.5, .25), 1.25, deep=4), pull(p, lambda x, y: box2(x, y + .7, 2.1 + 0 * y, 3.0, .25), .85, deep=4)), *pull.bounds(3.2), ORANGE, ['chest'], .08, faces=1200)
thread('Placket stitching', shell, [[A(s, -11, z) for z in np.linspace(41.8, 53, 9)] for s in (-1.1, 1.1)], (0, 1, 0), THREAD, ARMS, .55, .32, .07, .22)
thread('Yoke seam', shell, [[A(x, 11, 54.6 - .015 * x * x) for x in np.linspace(-7.8, 7.8, 9)]], (0, -1, 0), THREAD, ARMS, 0, 0, .06, 0)

sleeve_pocket = Decal(shell, (15.6, -4, 63), (-.1, .3, -1), tuple(UP_ARM))
part('Sleeve pocket', lambda p: sleeve_pocket(p, lambda x, y: box2(x, y, 3.0, 4.6, .4), .34), *sleeve_pocket.bounds(3.6), TEAL, ARMS, .1, faces=1100)
part('Sleeve zip', lambda p: sleeve_pocket(p, lambda x, y: box2(x + .5, y, .34, 3.7, .1), .5), *sleeve_pocket.bounds(3.4), METAL, ARMS, .08, faces=500)
part('Sleeve ribbon', lambda p: sleeve_pocket(p, lambda x, y: box2(x + .5, y - 2.7, .95, 2.2, .1), .66), *sleeve_pocket.bounds(4.6), ORANGE, ARMS, .08, faces=500)
