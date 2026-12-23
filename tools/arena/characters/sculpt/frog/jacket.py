from base import *

ARMS = ['chest', 'spine', 'clavicle', 'upperarm', 'forearm']
def arm_axis(c):
    c = A(c); t1 = np.clip((c - SHOULDER) @ (ELBOW - SHOULDER) / float((ELBOW - SHOULDER) @ (ELBOW - SHOULDER)), 0, 1); a = SHOULDER + (ELBOW - SHOULDER) * t1
    t2 = np.clip((c - ELBOW) @ LOW_ARM, 0, 9); b = ELBOW + LOW_ARM * t2
    return a if np.linalg.norm(c - a) < np.linalg.norm(c - b) else b
core = lambda c: (0, 0, c[2])
W = 1.24
ARM_FOLDS = [([on_arm(t, a, r * W) for t, a, r in line], w, depth, lean) for line, w, depth, lean in [
    ([(.18, -75, 3.47), (.42, -25, 3.47), (.62, 40, 3.36)], 1.35, .62, 1),
    ([(.3, -95, 3.47), (.58, -55, 3.36), (.86, -30, 3.25)], 1.2, .58, 1),
    ([(1.0, -30, 3.02), (.88, 25, 3.14), (.66, 78, 3.25)], 1.3, .7, -1),
    ([(1.02, -20, 3.02), (1.04, 40, 3.14), (.95, 105, 3.14)], 1.1, .62, 1),
    ([(1.12, -40, 2.95), (1.28, 15, 3.02), (1.5, 70, 2.95)], 1.1, .62, 1),
    ([(1.62, 190, 2.91), (1.45, 130, 3.02), (1.2, 95, 3.02)], 1.1, .5, 1),
    ([(.24, 250, 3.47), (.46, 205, 3.47), (.7, 160, 3.36)], 1.3, .58, -1),
    ([(1.0, 235, 3.02), (.92, 190, 3.14), (.78, 150, 3.25)], 1.15, .5, 1),
    ([(.7, 95, 3.2), (.56, 45, 3.3), (.32, 5, 3.4)], .9, .55, -1),
    ([(1.7, -30, 2.7), (1.62, 40, 2.8), (1.42, 100, 2.9)], .8, .5, -1)]]
BODY_FOLDS = [([A(x * 1.14, y * 1.24, z) for x, y, z in line], w * 1.15, depth, lean) for line, w, depth, lean in [
    ([(7.9, -3.4, 53), (6.5, -5.7, 51.6), (3.2, -6.4, 51.2)], 1.0, .5, -1), ([(8.0, -3.0, 51.6), (7.0, -4.8, 48.2), (6.7, -4.9, 44.6)], 1.1, .55, 1),
    ([(5.6, -4.8, 41.6), (5.0, -5.3, 44), (5.6, -4.8, 47)], .95, .5, 1), ([(7.9, 3.7, 53.4), (5.9, 5.7, 50.8), (2.0, 6.2, 49.2)], 1.3, .62, 1),
    ([(7.8, 3.2, 51), (6.5, 4.8, 47.6), (4.6, 5.6, 44.4)], 1.2, .55, -1), ([(5.0, 5.0, 41.5), (4.1, 5.6, 44), (4.6, 5.7, 47)], 1.0, .5, 1), ([(-1.0, 5.6, 41.5), (-.4, 5.3, 44), (-1.6, 5.9, 47)], .95, .45, -1)]]


def sleeve(p):
    d = tube(p, [SHOULDER - UP_ARM * .6, SHOULDER + UP_ARM * 5, ELBOW, ELBOW + LOW_ARM * 4, CUFF], [4.9, 4.75, 4.1, 3.8, 2.9], 18)
    for line, w, depth, lean in ARM_FOLDS: d = d + fold(p, line, arm_axis, w, depth * 1.8, lean)
    return d
def shell(p):
    q = limb(p, None); x, y, z = p.T
    d = smin(torso(p, 0) - 1.0 - .8 * bump(z - 42.8, 1.8) - 2.0 * bump(z - 51.5, 5) * step(y, -1, 3.5), sleeve(q), 1.9)
    for line, w, depth, lean in BODY_FOLDS: d = d + fold(p if line[0][0] < 0 else q, line, core, w, depth * 1.7, lean)
    return smin(d, np.minimum(torso(p, 0) - .42, tube(q, [SHOULDER - UP_ARM * .6, ELBOW, CUFF], [3.3, 2.6, 2.1], 8)), .25)
def jacket(p):
    x, y, z = p.T
    d = shell(p) - .3 * step(1.35 - np.abs(x - .15), 0, .18) * step(-y, 0, 1)
    d = smax(smax(d, -(torso(p) - .28), .12), 40.6 - z, .3)
    d = smax(d, -(ellipsoid(p, (0, .6, 60.4), (6.4, 6.0, 5.4))), .4)
    return smax(d, (limb(p, None) - CUFF) @ LOW_ARM, .3)
part('Jacket', jacket, (-29.5, -10, 38), (29.5, 12, 63), ORANGE, ARMS, .16, faces=15000)
def hem(p):
    rib = .14 * bump(np.sin(np.arctan2(p[:, 1], p[:, 0]) * 26), .45)
    return smax(smax(torso(p) - 1.15 + rib, np.abs(p[:, 2] - 39.9) - 1.3, .3), -(torso(p) - .2), .1)
part('Jacket hem', hem, (-10.5, -8.5, 37.8), (10.5, 8.5, 42), NAVY, ['spine', 'pelvis'], .14, faces=3000)
def knit(p):
    t = (p - CUFF) @ LOW_ARM; v = p - CUFF - t[:, None] * LOW_ARM; r = norm(v)
    rib = .12 * bump(np.sin(np.arctan2(v @ FRONT, v @ ARM_UP) * 9), .5)
    return smax(np.hypot(np.maximum(np.abs(t - .9) - .95, 0), np.maximum(r - 2.25 + .12 * t + rib, 0)) - .35, -(r - 1.3), .15)
part('Knit cuff', knit, (22, -4.5, 35), (32, 4.5, 46), NAVY, ['forearm'], .12, True, 1800)

placket = lambda p: shell(p) - .3
thread('Zip', placket, [[A(.15, -14, z) for z in np.linspace(42, 54.4, 12)]], (0, 1, 0), METAL, ARMS, .26, .2, .2, .06)
thread('Placket stitching', placket, [[A(.15 + s, -14, z) for z in np.linspace(41.8, 54.6, 9)] for s in (-1.05, 1.05)], (0, 1, 0), NAVY, ARMS, .55, .32, .07, .03)


run_x = lambda z, y: np.interp(z, [43, 50, 56.5], [5.6, 6.4, 8.3]) - .9 * step(y, 0, 5) * step(-z, -54, -46)
def webbing(p, wide=1.35, lift=.62):
    q = limb(p, None); x, y, z = q.T
    d = smax(shell(p) - lift, np.abs(x - run_x(z, y)) - wide, .12)
    return smax(smax(d, -(shell(p) + .35), .1), 43.2 - z, .12)
STRAPS = ['chest', 'spine', 'clavicle']
part('Harness', lambda p: smax(webbing(p), -p[:, 0], .05), (2.5, -10.5, 42), (13, 12.5, 63), WEBBING, STRAPS, .13, True, 2600)
part('Harness ridge', lambda p: smax(smax(webbing(p, .42, .8), -p[:, 0], .05), 45 - p[:, 2], .1), (2.5, -10.5, 42), (13, 12.5, 63), INK, STRAPS, .12, True, 1000)
cross = Decal(shell, (0, 16, 49.8), (0, -1, 0), (0, 0, 1))
part('Harness yoke', lambda p: smax(smax(shell(p) - .8, np.abs(p[:, 2] - 50.6) - 1.2, .12), smax(np.abs(p[:, 0]) - 6.2, smax(-(shell(p) + .35), 1 - p[:, 1], .1), .1), .1), (-7.5, 0, 48.5), (7.5, 12.8, 53), WEBBING, STRAPS, .13, faces=1500)
part('Harness ring', lambda p: cross(p, lambda x, y: np.abs(np.hypot(x, y - .8) - 1.35) - .38, 1.35, sink=-.5), *cross.bounds(3.2), GOLD, ['chest'], .09, faces=900)
grip_ = Decal(lambda p: shell(p) - .55, (6.35, -18, 50.6), (0, 1, 0), (.16, 0, 1))
def buckle(p):
    outer = grip_(p, lambda x, y: box2(x, y, 4.3, 3.4, .5), .75, deep=3); hole = grip_(p, lambda x, y: box2(x, y, 2.7, 1.9, .2), 3, sink=-.35, deep=4)
    return np.minimum(smax(outer, -hole, .06), grip_(p, lambda x, y: box2(x, y, 2.9, .62, .12), .85, deep=3))
part('Buckle', buckle, *grip_.bounds(4), METAL, STRAPS, .1, True, 1500)
throat = Decal(lambda p: shell(p) - .3, (.15, -18, 54.2), (0, 1, 0), (0, 0, 1))
part('Zip pull', lambda p: throat(p, lambda x, y: box2(x, y, 2.7, 3.0, .4), .7, deep=3), *throat.bounds(3.2), TAB, ['chest'], .1, faces=900)
part('Zip clasp', lambda p: throat(p, lambda x, y: box2(x, y - .7, 3.1, 1.3, .3), 1.15, deep=3), *throat.bounds(3.2), GOLD, ['chest'], .09, faces=800)


def collar(p, inner=0., rise=0., thick=.5):
    x, y, z = p.T; y = y - .7; h = z - 55.6
    a = np.degrees(np.arctan2(np.abs(x), -y)); r = np.hypot(x * .95, y * 1.02)
    top = 5.6 - .3 * step(a, 60, 165) + rise - .6 * step(a, 45, 28)
    R = 7.0 + .24 * np.clip(h, -1, 8) + .75 * step(h, 1, 6) + .3 * step(h, .5, 7) * step(a, 70, 150) - inner
    d = smax(smax(np.abs(r - R) - thick, h - top, .3), -.9 - h, .3)
    return smax(d, (24 + 1.1 * np.clip(h, 0, 8) - a) * r * np.pi / 180, .3) * .9
part('Collar', collar, (-14, -12, 53.5), (14, 15, 64), NAVY, ['chest', 'collar'], .13, faces=4200)
for s in (1, -1):
    for i, turn in enumerate((38, 128, 162)):
        a = np.radians(turn); w = A(np.sin(a) * s, -np.cos(a), 0)
        stud = Decal(collar, w * 20 + A(0, .7, 58.7), -w, (0, 0, 1))
        part(f'Collar snap {i}' + 'RL'[s > 0], lambda p, d=stud: d(p, lambda x, y: np.hypot(x, y) - 1.0, .5, soft=.3), *stud.bounds(1.7), GOLD if i else METAL, ['chest', 'collar'], .08, faces=450)

TAILS = ['tail1', 'tail2', 'tail3']
HANG = [(-4.6, 8.2, 51.4), (-5.2, 10.4, 50.0), (-5.8, 12.4, 47.8), (-6.3, 14.0, 45.0)]
out = lambda c, u: A(0, 1, .35)
ready('Loose strap', *blade(HANG, [2.1, 2.2, 2.2, 2.2], [.7, .6, .6, .7], out, 30, 14, 1, 0), WEBBING, TAILS)
end = A(HANG[-1]); way = unit(A(HANG[-1]) - A(HANG[-2]))
ready('Loose tab', *blade([end - way * .9, end + way * .7, end + way * 2.6, end + way * 4.2], [2.9, 3.0, 3.1, 2.6], [1.1, 1.1, 1.0, .9], out, 16, 14, 1, .1), TAB, ['tail3'])
ready('Loose clasp', *blade([end - way * 1.2, end - way * .5, end + way * .2], [3.6, 3.7, 3.6], [1.6, 1.7, 1.6], out, 8, 14, 1, .1), METAL, ['tail3'])
