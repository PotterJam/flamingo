from base import *

ALONG = LOW_ARM; WIDE_ = A(0, -1, 0); PALM = unit(np.cross(ALONG, WIDE_)); PALM = PALM if PALM[0] < 0 else -PALM
WIDE_ = np.cross(PALM, ALONG) if float(np.cross(PALM, ALONG) @ A(0, -1, 0)) > 0 else -np.cross(PALM, ALONG)
hand_at = lambda a, w, n: WRIST + ALONG * a + WIDE_ * w + PALM * n
KNUCKLES = ((1.95, 2.5), (.68, 2.8), (-.62, 2.7), (-1.9, 2.2))
def tips(w, l): k = hand_at(3.9, w, 0); return k, k + ALONG * l * .48 + WIDE_ * w * .05 + PALM * .2, k + ALONG * l * .88 + WIDE_ * w * .08 + PALM * .85
def paw(p):
    q = p - hand_at(2.1, 0, .05); a, w, n = q @ ALONG, q @ WIDE_, q @ PALM
    qa, qw, qn = np.abs(a) - 1.2, np.abs(w) - 1.2, np.abs(n) - .3
    palm = np.sqrt(np.maximum(qa, 0)**2 + np.maximum(qw, 0)**2 + np.maximum(qn, 0)**2) + np.minimum(np.maximum(np.maximum(qa, qw), qn), 0) - 1.05
    d = smin(palm, tube(p, [hand_at(-3.6, 0, 0), hand_at(-1, 0, 0), hand_at(1.4, 0, 0)], [2.1, 1.95, 1.4], 6), .9)
    for w, l in KNUCKLES: d = smin(d, tube(p, tips(w, l), [.8, .8, .68], 7), .1)
    return smin(d, tube(p, [hand_at(.9, 1.3, .3), hand_at(2.3, 2.7, .8), hand_at(3.8, 3.0, 1.3)], [1.05, .95, .72], 8), .5)
HAND = ['hand', 'fingers1', 'fingers2', 'thumb', 'forearm']
lo, hi = np.minimum(hand_at(-4, 0, 0), hand_at(7.6, 0, 0)) - 4.4, np.maximum(hand_at(-4, 0, 0), hand_at(7.6, 0, 0)) + 4.4
part('Paw', paw, lo, hi, FUR, HAND, .125, True, 3000)
def claws(p):
    d = np.full(len(p), 1e9, np.float32)
    for w, l in KNUCKLES: k, m, e = tips(w, l); o = unit(e - m); d = np.minimum(d, tube(p, [e + o * .2 - PALM * .25, e + o * 1.0 - PALM * .15, e + o * 1.7 + PALM * .25], [.42, .33, .04], 5))
    e, o = hand_at(3.8, 3.0, 1.3), unit(hand_at(3.8, 3.0, 1.3) - hand_at(2.3, 2.7, .8)); return np.minimum(d, tube(p, [e + o * .2, e + o * 1.0, e + o * 1.6 + PALM * .2], [.4, .3, .04], 5))
part('Paw claws', claws, lo, hi, DARK, HAND, .085, True, 900)

from fur import lock
def wrist():
    items = []
    for i, deg in enumerate((-30, 20, 65, 110, 155, 205, 265)):
        a = np.radians(deg); n = WIDE_ * np.cos(a) - PALM * np.sin(a); items.append(lock(WRIST - ALONG * 1.6 + n * 1.95, n, ALONG + n * .18, (3.3, 2.5, 3.6)[i % 3], 2.1, .55, .5, (.3, -.4)[i % 2], .5))
    verts, faces, first = [], [], 0
    for v, f in items: verts.append(v); faces += [tuple(first + k for k in q) for q in f]; first += len(v)
    ready('Paw fur', np.concatenate(verts), faces, FUR, ['forearm', 'hand'], True)
wrist()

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
