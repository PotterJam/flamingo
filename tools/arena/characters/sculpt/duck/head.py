from base import *

NECKS = ['neck1', 'neck2', 'neck3', 'head']; HEAD = ['head']
def head(p):
    q = limb(p, None)
    neck = tube(p, [(0, .2, 54.5), (0, 0, 59), (0, .5, 63.5), (0, .4, 68)], [4.6, 3.9, 3.5, 3.9], 18)
    skull = ellipsoid(p, (0, -.6, 71.3), (4.75, 5.7, 4.9))
    cheek = ellipsoid(q, (2.6, -2.6, 69.2), (2.9, 3.5, 2.9))
    d = smin(skull, neck, 2.0); return smin(d, cheek, 1.6)
part('Head and neck', head, (-7, -8.5, 53), (7, 7, 78), YELLOW, NECKS, .16, faces=6500)
throat = Decal(head, (0, -12, 62), (0, 1, 0), (0, 0, 1))
part('Face throat', lambda p: throat(p, lambda x, y: np.abs(x) - np.interp(y, [-8, -2, 3, 5.2], [4.0, 3.2, 2.5, .8]) - .35 * saw(y * .55, .3), .14, deep=5), (-4.6, -7, 54.5), (4.6, 0, 67.4), PORCELAIN, NECKS, .13, faces=1600)

face = Decal(head, (10.2, -9.8, 78.6), (-.9, .78, -.64), (0, 0, 1))
if face.s[1] > 0: face.s = -face.s
LID = [(2.2, .25), (1.4, .95), (.1, 1.4), (-1.2, 1.55), (-2.3, 1.35)]
OPEN = [(2.05, .05), (1.35, .85), (.1, 1.32), (-1.2, 1.46), (-2.1, 1.2), (-2.15, .1), (-1.6, -1.35), (-.3, -2.15), (1.0, -2.05), (1.8, -1.2)]
COVER = [(2.4, .25), (1.4, 1.0), (.1, 1.45), (-1.2, 1.6), (-2.5, 1.4), (-2.5, 2.2), (-1.5, 3.0), (0, 3.1), (1.4, 2.4), (2.2, 1.3)]
eye = lambda x, y: outline(x, y, OPEN)
part('Eye white', lambda p: face(p, eye, .3, soft=.05), *face.bounds(3.2), PORCELAIN, HEAD, .07, True, 900)
IRIS = (.5, -.35)
round_at = lambda x, y, cx, cy, rx, ry: (np.hypot((x - cx) / rx, (y - cy) / ry) - 1) * min(rx, ry)
part('Iris', lambda p: face(p, lambda x, y: np.maximum(round_at(x, y, *IRIS, 1.0, 1.65), eye(x, y) + .03), .38, soft=.03), *face.bounds(2.6), THREAD, HEAD, .055, True, 600)
def dark(x, y):
    ringed = np.abs(round_at(x, y, *IRIS, 1.0, 1.65)) - .07; top = np.maximum(round_at(x, y, *IRIS, 1.02, 1.68), .3 - y)
    return np.maximum(np.minimum(np.minimum(round_at(x, y, IRIS[0], IRIS[1] - .1, 0.55, 1.1), top), ringed), eye(x, y) + .03)
part('Pupil', lambda p: face(p, dark, .46, soft=.03), *face.bounds(2.6), DARK, HEAD, .05, True, 700)
part('Eye glint', lambda p: face(p, lambda x, y: np.minimum(round_at(x, y, .1, .2, .36, .46), round_at(x, y, 1.05, -1.05, .16, .2)), .58, soft=.03), *face.bounds(2.2), PORCELAIN, HEAD, .05, True, 300)
part('Eyelid', lambda p: smax(face(p, lambda x, y: outline(x, y, COVER), .72, soft=.35), -(head(p) + .3), .1), *face.bounds(4), YELLOW, HEAD, .085, True, 1300)
def shut_line(x, y): return curve2(x, y, [(2.3, -.75), (1.1, -1.3), (-.3, -1.35), (-1.7, -.7), (-3.1, .2)], [.1, .26, .28, .24, .02], 14)
SHUT = [(2.75, -.3), (2.5, .9), (1.3, 2.2), (-.3, 2.7), (-1.9, 2.3), (-2.8, 1.0), (-2.4, -.3), (-1.6, -1.2), (-.2, -1.75), (1.2, -1.65), (2.3, -1.1)]
part('Shut lid', lambda p: smax(face(p, lambda x, y: outline(x, y, SHUT), .66, soft=.4), -(head(p) + .3), .1), *face.bounds(4), YELLOW, HEAD, .085, True, 1300)
part('Shut lash', lambda p: face(p, shut_line, .84, soft=.05), *face.bounds(4.3), DARK, HEAD, .065, True, 700)
def lash(x, y):
    d = curve2(x, y, LID, [.08, .17, .24, .27, .18])
    for pts, r in (([(-2.0, 1.4), (-2.8, 1.35), (-3.4, 1.7)], [.2, .13, .01]), ([(-1.5, -1.45), (-.4, -2.2), (.8, -2.2), (1.7, -1.5)], [.01, .05, .07, .01])): d = np.minimum(d, curve2(x, y, pts, r, 10))
    return d
part('Lashes', lambda p: face(p, lash, .82, soft=.05), *face.bounds(4.3), DARK, HEAD, .065, True, 1400)
cheek_at = Decal(head, (12, -5.0, 69.6), (-1, .25, 0), (0, 0, 1))
if cheek_at.s[1] > 0: cheek_at.s = -cheek_at.s
part('Blush', lambda p: cheek_at(p, lambda x, y: np.min([curve2(x, y, [(-1.6 + i * .72, 1.0), (-1.95 + i * .72, -.1)], [.1, .03], 3) for i in range(4)], 0), .13, soft=.03), *cheek_at.bounds(2.8), DARK, HEAD, .06, True, 400)

"""the bill in plan: a waist behind the nostrils, then a broad flat spoon"""
Y_, WIDE_ = [-15.6, -15.2, -14.2, -12.8, -11.2, -9.6, -8.0, -6.4, -4.4, -2], [.2, 3.2, 5.7, 6.9, 6.8, 5.8, 4.8, 4.5, 4.8, 4.8]
ease = lambda y, xs, ys, r=1.1: np.mean([np.interp(y + o * r, xs, ys) for o in (-1, -.6, -.2, .2, .6, 1)], 0)
RISE = lambda y: ease(y, [-15.9, -14.9, -12.9, -10.8, -8.6, -6.5, -4, -2], [68.7, 68.3, 67.9, 68.0, 68.8, 70.0, 71.2, 71.8])
def spoon(p, inset=0.):
    x, y = p[:, 0], p[:, 1]; w = ease(y, Y_, WIDE_, .7) - inset; e = .3; slope = (ease(y + e, Y_, WIDE_, .7) - ease(y - e, Y_, WIDE_, .7)) / (2 * e)
    return np.maximum((np.abs(x) - w) / np.sqrt(1 + np.minimum(slope, 6) ** 2), -15.5 + inset - y)
def smile(p): return 66.85 - .03 * p[:, 0] ** 2 + ease(p[:, 1], [-17, -15, -11.5, -8, -5.5, -4], [.45, .05, 0, .6, 1.5, 2.6])
def upper(p):
    x, y, z = p.T; crown = RISE(y) + .55 * np.exp(-(x / 1.7) ** 2) * np.interp(y, [-13, -8], [0, 1]) - .03 * x * x + .3 * bump(np.abs(x) - np.interp(y, Y_, WIDE_) + .7, .5) * step(-y, 8, 12)
    return smax(smax(spoon(p), (z - crown) * .85, .6), smile(p) - z, .25)
def lower(p):
    x, y, z = p.T; under = smile(p) - np.interp(y, [-17, -13, -8, -4], [.7, 1.4, 2.4, 3.6]) * (1 - .018 * x * x)
    return smax(smax(spoon(p, .6), z - smile(p) + .05, .1), under - z, .8)
part('Bill', lambda p: smax(upper(p), -(head(p) + .8), .1), (-7.6, -18.4, 64.3), (7.6, -2.5, 73.6), BILL, HEAD, .11, faces=5000)
part('Bill lower', lambda p: smax(lower(p), -(head(p) + .8), .1), (-7.2, -17.8, 64), (7.2, -2.5, 71), ORANGE, HEAD, .12, faces=2600)
part('Bill nail', lambda p: smax(upper(p) - .16, np.hypot(p[:, 0] / 1.15, (p[:, 1] + 14.8) / 1.3) - 1, .15), (-2, -17.4, 65), (2, -12.8, 71), ORANGE, HEAD, .08, faces=500)
nose = Decal(upper, (1.9, -7.8, 80), (0, 0, -1), (0, -1, 0))
part('Nostril', lambda p: nose(p, lambda x, y: curve2(x, y, [(-.25, -1.0), (0, 0), (-.1, 1.0)], [.05, .3, .08], 6), .14, soft=.03), *nose.bounds(1.7), DARK, HEAD, .055, True, 300)
