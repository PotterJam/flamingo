from base import *

NECK = ['neck1', 'neck2', 'neck3', 'head']; HEAD = ['head']; EYE = ['eye']
DOME, ROUND = A(10.5, -2.8, 70.7), 5.2
GAZE = unit((.4, -.58, .74))


def head(p):
    q = limb(p, None); x, y, z = p.T
    d = smin(ellipsoid(p, (0, 0, 66.4), (14.2, 7.0, 5.6)), ellipsoid(p, (0, -4.0, 65.6), (11.2, 8.0, 4.5)), 3)
    d = smin(d, ellipsoid(q, (10.0, .4, 63.7), (4.8, 5.6, 4.2)), 2)
    d = smax(d, (z - 70.6 - .2 * y) * .98, 2.4)
    d = smin(d, ellipsoid(q, (9.8, -2.2, 69.2), (4.9, 4.9, 3.9)), 1.6)
    d = smin(d, tube(p, [(0, .6, 55), (0, .2, 59.5), (0, -.6, 63)], [5.6, 6.0, 7.2], 10), 2.6)
    return smin(d, ellipsoid(p, (0, -4.0, 61.4), (8.8, 6.0, 4.4)), 2.6)


mouth_at = lambda y: np.interp(y, [-13, -9.5, -6, -1.5, 1.2, 2.4], [64.9, 64.6, 64.7, 65.4, 66.7, 67.8])
def under(p):
    x, y, z = p.T
    return smax(z - mouth_at(y), (y - np.interp(z, [55, 58, 60.5, 63, 66], [-2.4, -1.8, .2, 1.4, .8])) * .8, .5)
part('Head', lambda p: smax(head(p), -under(p), .04), (-17, -15, 54), (17, 10, 76), GLOSS, NECK, .17, faces=6500)
part('Throat', lambda p: smax(head(p) + .02, under(p), .04), (-17, -15, 53.5), (17, 9, 69), THROAT, NECK, .17, faces=4200)
def line(p):
    x, y, z = p.T; w = np.interp(y, [-13, -6, .4, 1.8, 2.3], [.16, .15, .24, .2, .02])
    return smax(smax(head(p) - .13, -(head(p) + .4), .03), np.maximum(np.abs(z - mouth_at(y)) - w, y - 2.3), .03)
part('Mouth line', line, (-16.5, -15, 62.5), (16.5, 4.2, 68.5), INK, HEAD, .1, faces=2600)
for s in (1, -1):
    nose = Decal(head, (2.0 * s, -10.5, 90), (0, 0, -1), (0, -1, 0))
    part('Nostril ' + 'RL'[s > 0], lambda p, n=nose, s=s: n(p, lambda x, y: curve2(x, y, [(-.62 * s, -.3), (0, .05), (.62 * s, .12)] if n.s[0] > 0 else [(.62 * s, -.3), (0, .05), (-.62 * s, .12)], [.1, .22, .08], 6), .1, soft=.03), *nose.bounds(1.4), INK, HEAD, .06, faces=260)


ball = lambda p: norm(p - DOME) - ROUND
def dome(p):
    d = smin(ball(p), ellipsoid(p, DOME + A(-.6, 1.5, -2.2), (4.6, 4.9, 3.9)), 1.4)
    return smax(d, 66.8 - p[:, 2], .3)
eye = Decal(ball, DOME + GAZE * 14, -GAZE, (0, 0, 1))
if eye.s[0] < 0: eye.s = -eye.s
LID = [(-3.8, .2), (-2.5, 1.75), (-.4, 2.75), (1.9, 3.1), (3.7, 2.1)]
OPEN = [(-3.7, .15), (-2.5, 1.65), (-.3, 2.65), (1.9, 3.0), (3.6, 2.0), (4.1, .1), (3.3, -2.3), (1.2, -3.7), (-1.4, -3.5), (-3.2, -2.0)]
opening = lambda x, y: outline(x, y, OPEN)
SEES = (-.6, -.2)
part('Eye dome', dome, (3.6, -9.5, 66), (17.5, 6.5, 77.5), GLOSS, EYE, .13, True, 2600)
part('Eye white', lambda p: eye(p, opening, .16, soft=.04, deep=4), *eye.bounds(5.6), CREAM, EYE, .09, True, 1200)
part('Iris', lambda p: eye(p, lambda x, y: np.maximum(round_at(x, y, *SEES, 2.25, 2.8), opening(x, y) + .02), .26, soft=.03, deep=4), *eye.bounds(4.4), AMBER, EYE, .08, True, 700)
def dark(x, y):
    cx, cy = SEES; top = np.maximum(round_at(x, y, cx, cy, 2.3, 2.85), .95 - y); ring = np.abs(round_at(x, y, cx, cy, 2.25, 2.8)) - .1
    return np.maximum(np.min([round_at(x, y, cx, cy + .1, 1.15, 1.8), top, ring], 0), opening(x, y) + .02)
part('Pupil', lambda p: eye(p, dark, .36, soft=.03, deep=4), *eye.bounds(4.4), INK, EYE, .075, True, 800)
part('Eye glint', lambda p: eye(p, lambda x, y: np.minimum(round_at(x, y, -1.3, 1.15, .8, .98), round_at(x, y, .35, -1.75, .34, .42)), .47, soft=.03, deep=4), *eye.bounds(3.2), CREAM, EYE, .07, True, 300)
def lash(x, y):
    d = curve2(x, y, LID, [.16, .34, .46, .46, .3])
    return np.minimum(d, curve2(x, y, [(3.7, 2.1), (4.2, .1), (3.4, -2.4), (1.2, -3.8), (-1.4, -3.6), (-3.3, -2.05), (-3.8, .2)], [.26, .2, .14, .12, .12, .13, .16], 26))
part('Lashes', lambda p: eye(p, lash, .5, soft=.05, deep=4), *eye.bounds(5.6), INK, EYE, .08, True, 1600)
def lid(p):
    x, y, n = eye.local(p); s = curve2(x, y, [(a, b + .55) for a, b in LID], [.3, .6, .7, .65, .3], 18)
    return smax(smax(ball(p) - .62, s, .5), -(ball(p) + .4), .1)
part('Eyelid', lid, *eye.bounds(6), GLOSS, EYE, .1, True, 1600)

def shut(p):
    x, y, n = eye.local(p); return smax(ball(p) - .32 - .4 * bump(y - curve_y(x) - .9, .8), opening(x, y) - .35, .2)
curve_y = lambda x: -.5 - .1 * x * x * .5 + .12 * x
part('Shut lid', lambda p: np.maximum(shut(p), np.abs(eye.local(p)[2]) - 4), *eye.bounds(5.6), GLOSS, EYE, .1, True, 1200)
part('Shut line', lambda p: eye(p, lambda x, y: curve2(x, y, [(-3.6, curve_y(-3.6)), (-1.4, curve_y(-1.4) - .1), (.6, curve_y(.6) - .1), (3.9, curve_y(3.9))], [.14, .3, .32, .14]), .62, sink=.1, soft=.04, deep=4), *eye.bounds(5.6), INK, EYE, .08, True, 700)


def blot(name, f, start, way, rx, ry, turn, bones):
    d = Decal(f, start, way, (0, -1, 0) if abs(way[2]) > .5 else (0, 0, 1)); a = np.radians(turn); c, s = np.cos(a), np.sin(a)
    part('Spot ' + name, lambda p: d(p, lambda x, y: round_at(c * x + s * y, c * y - s * x, 0, 0, rx, ry), .07, soft=.03), *d.bounds(max(rx, ry) + .5), SPOT, bones, .1, faces=320)
DOWN = (0, 0, -1)
for i, (x, y, rx, ry, turn) in enumerate([(-5.4, 5.0, 1.5, 1.1, 20), (-2.6, 6.3, .9, .7, 0), (-8.2, 4.0, .85, 1.0, 30), (-3.1, 3.5, .7, .6, 0), (5.0, 5.7, 1.1, .85, -15), (8.3, 4.3, 1.3, 1.0, -40), (2.4, 4.4, .65, .55, 0), (1.0, 6.9, .6, .5, 0), (.9, -7.8, .55, .7, 20), (-1.6, -5.8, .75, .6, 10), (3.0, -4.6, .5, .45, 0)]):
    blot(f'crown {i}', head, (x * 1.14, y * .8, 90), DOWN, rx, ry, turn, HEAD)
for s in (1, -1):
    for i, (y, z, rx, ry, turn) in enumerate([(4.2, 67.4, .95, 1.25, 15), (6.0, 65.6, .8, 1.05, 10), (3.9, 64.7, .7, .9, 20), (6.2, 68.0, .55, .7, 0)]):
        blot(f'cheek {i}' + 'RL'[s > 0], head, (26 * s, y * .75, z), (-s, 0, 0), rx, ry, turn * s, HEAD)
    blot('dome ' + 'RL'[s > 0], lambda p, s=s: dome(limb(p, s)), (10.7 * s, .6 - .3 * s, 90), DOWN, .8, .65, 25 * s, EYE)
    blush = Decal(head, (24 * s, -4.2, 66.9), (-s, .55, 0), (0, 0, 1))
    part('Blush ' + 'RL'[s > 0], lambda p, b=blush: b(p, lambda x, y: np.min([curve2(x, y, [(-1.3 + i * .62, .5), (-1.7 + i * .62, -.55)], [.085, .03], 3) for i in range(5)], 0), .09, soft=.03), *blush.bounds(2.4), INK, HEAD, .06, faces=400)
