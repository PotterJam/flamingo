from base import *

ALONG = LOW_ARM; WIDE = A(0, -1, 0); PALM = unit(np.cross(ALONG, WIDE)); PALM = PALM if PALM[0] < 0 else -PALM
WIDE = np.cross(PALM, ALONG) if float(np.cross(PALM, ALONG) @ A(0, -1, 0)) > 0 else -np.cross(PALM, ALONG)
hand_at = lambda a, w, n: WRIST + ALONG * a + WIDE * w + PALM * n
HAND = ['hand', 'fingers1', 'fingers2', 'thumb', 'forearm']
DIGITS = [(.98, 3.0), (-.92, 2.8)]
def digit(p, w, l, r=1.0):
    k = hand_at(3.3, w, 0); return tube(p, [k, k + ALONG * l * .5 + WIDE * w * .08 + PALM * .15, k + ALONG * l * .92 + WIDE * w * .1 + PALM * .75], [1.02 * r, .98 * r, .8 * r], 8)
thumb = lambda p, r=1.0: tube(p, [hand_at(.8, 1.0, .2), hand_at(2.2, 2.2, .6), hand_at(3.6, 2.5, 1.0)], [.95 * r, .9 * r, .7 * r], 8)
def trotter(p):
    q = p - hand_at(2.0, 0, .05); a, w, n = q @ ALONG, q @ WIDE, q @ PALM
    qa, qw, qn = np.abs(a) - 1.0, np.abs(w) - 1.0, np.abs(n) - .2
    palm = np.sqrt(np.maximum(qa, 0)**2 + np.maximum(qw, 0)**2 + np.maximum(qn, 0)**2) + np.minimum(np.maximum(np.maximum(qa, qw), qn), 0) - .98
    d = smin(palm, tube(p, [hand_at(-2.6, 0, 0), hand_at(.2, 0, 0), hand_at(1.4, 0, 0)], [1.6, 1.4, 1.2], 6), .8)
    for w, l in DIGITS: d = smin(d, digit(p, w, l), .22)
    return smax(smin(d, thumb(p), .5), -(p - WRIST) @ ALONG - 2.8, .1)
box = ((20.5, -5.2, 30), (33, 4, 45))
part('Trotter', trotter, *box, SKIN, HAND, .11, True, 3000)
def hoof(p):
    a = (p - WRIST) @ ALONG; tips = np.minimum(digit(p, *DIGITS[0], 1.1), digit(p, *DIGITS[1], 1.1))
    return np.minimum(smax(tips, 5.0 - a, .12), smax(thumb(p, 1.12), 2.7 - a, .12))
part('Hoof', hoof, *box, SNOUT, HAND, .1, True, 1400)


GUN = ['gun']; LOW = unit(A(0, .24, -1))
def pistol(p):
    q = p - A(0, 0, 100); slide = np.maximum(box2(q[:, 0], q[:, 2] - 1.9, 2.5, 2.7, .3), np.abs(q[:, 1] + 6.2) - 8.4)
    frame = np.maximum(box2(q[:, 0], q[:, 2] - .3, 2.1, 1.5, .2), np.abs(q[:, 1] + 5.2) - 6.6)
    t = q @ LOW; back = q - t[:, None] * LOW; grip = np.maximum(box2(back[:, 0], back[:, 1], 1.9, 3.3, .6), np.abs(t - 2.6) - 3.4)
    guard = np.maximum(np.abs(box2(q[:, 1] + 3.4, q[:, 2] + 1.6, 3.6, 2.8, 1)) - .3, np.abs(q[:, 0]) - .5)
    return np.minimum(np.minimum(slide, frame), np.minimum(grip, guard))
part('Pistol', pistol, (-2.5, -16, 92), (2.5, 4.5, 104.5), METAL, GUN, .12, faces=2200)
def shotgun(p):
    q = p - A(0, 0, 100); barrels = np.minimum(np.linalg.norm(q[:, [0, 2]] - A(1.75, 1.6), axis=1), np.linalg.norm(q[:, [0, 2]] - A(-1.75, 1.6), axis=1)) - 1.7
    barrels = np.maximum(barrels, np.abs(q[:, 1] + 14.6) - 9.8); action = np.maximum(box2(q[:, 0], q[:, 2] - .7, 3.7, 2.6, .5), np.abs(q[:, 1] + 3.6) - 2.6)
    fore = np.maximum(box2(q[:, 0], q[:, 2] - .2, 2.6, 1.3, .5), np.abs(q[:, 1] + 9.4) - 4)
    t = np.clip((q[:, 1] + 1.5) / 9.5, 0, 1); stock = np.maximum(box2(q[:, 0], q[:, 2] + .4 + 1.6 * t, 1.7, 1.4 + 1.5 * t, .6), np.abs(q[:, 1] - 3.2) - 4.6)
    return np.minimum(np.minimum(barrels, action), np.minimum(fore, stock))
part('Long gun', shotgun, (-4.5, -25.5, 94), (4.5, 8.8, 104.5), METAL, GUN, .16, faces=2600)
def bat(p):
    q = p - A(0, 0, 100); t = -q[:, 1] + 5.5; r = np.linalg.norm(q[:, [0, 2]], axis=1)
    return smax(r - np.interp(t, [0, 1.2, 1.7, 9, 19, 24, 32], [1.6, 1.6, .95, 1, 2.1, 2.35, 2.3]), np.abs(t - 16.4) - 16.4, .6)
part('Bat', bat, (-3.5, -28.5, 96.5), (3.5, 6.5, 103.5), METAL, GUN, .16, faces=1200)
