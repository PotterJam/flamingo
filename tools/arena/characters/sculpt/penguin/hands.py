from base import *

ALONG = LOW_ARM; WIDE = A(0, -1, 0); PALM = unit(np.cross(ALONG, WIDE)); PALM = PALM if PALM[0] < 0 else -PALM
WIDE = np.cross(PALM, ALONG) if float(np.cross(PALM, ALONG) @ A(0, -1, 0)) > 0 else -np.cross(PALM, ALONG)
hand_at = lambda a, w, n: WRIST + ALONG * a + WIDE * w + PALM * n
def glove(p):
    q = p - hand_at(2.2, 0, .05); a, w, n = q @ ALONG, q @ WIDE, q @ PALM
    spread = 1.5 - .12 * np.clip(1.4 - a, 0, 3)
    qa, qw, qn = np.abs(a) - 1.1, np.abs(w) - spread + .7, np.abs(n) - .1
    palm = np.sqrt(np.maximum(qa, 0)**2 + np.maximum(qw, 0)**2 + np.maximum(qn, 0)**2) + np.minimum(np.maximum(np.maximum(qa, qw), qn), 0) - .72
    d = smin(palm, tube(p, [hand_at(-1.4, 0, 0), hand_at(.2, 0, 0), hand_at(1.4, 0, 0)], [1.45, 1.15, .95], 6), .8)
    for w, l in ((1.2, 2.9), (.42, 3.2), (-.38, 3.0), (-1.12, 2.4)):
        k = hand_at(3.6, w, 0)
        finger = tube(p, [k, k + ALONG * l * .48 + WIDE * w * .06 + PALM * .15, k + ALONG * l * .85 + WIDE * w * .08 + PALM * .75], [.6, .55, .45], 7)
        d = smin(d, finger, .3) + .1 * bump(norm(p - k + PALM * .55), .4) * -1
    thumb = tube(p, [hand_at(.9, .9, .2), hand_at(2.2, 1.9, .55), hand_at(3.7, 2.15, .95)], [.74, .66, .5], 8)
    d = smin(d, thumb, .5)
    return smax(d, -(p - WRIST) @ ALONG - 1.2, .1)
HAND = ['hand', 'fingers1', 'fingers2', 'thumb', 'forearm']
part('Glove', glove, (22.8, -4.6, 30), (32.8, 3.4, 42.8), GLOVE, HAND, .105, True, 3200)
def gauntlet(p):
    t = (p - WRIST) @ ALONG; r = norm(p - WRIST - t[:, None] * ALONG)
    R = 1.42 + .13 * np.clip(-t, 0, 5) + .07 * np.sin(t * 3.2)
    d = smax(smax(r - R, t - .5, .3), -t - 3.9, .25)
    return d - .16 * bump(t + 3.7, .35)
part('Gauntlet', gauntlet, (18.8, -4, 37), (28.2, 3.4, 46.8), GLOVE, ['forearm', 'hand'], .12, True, 1500)
def cinch(p):
    t = (p - WRIST) @ ALONG; return smax(gauntlet(p) - .18, np.abs(t + .55) - .42, .1)
part('Glove strap', cinch, (22.3, -3.5, 36.6), (28.6, 3, 42.8), VERMILION, ['forearm', 'hand'], .1, True, 700)
part('Forearm', lambda p: tube(p, [ELBOW + LOW_ARM * 4.2, ELBOW + LOW_ARM * 7, WRIST], [1.45, 1.4, 1.2], 6), (16.5, -3, 37), (28.2, 3.5, 50), INDIGO, ['forearm'], .16, True, 700)




GUN = ['gun']; BORE = A(0, -1, 0); LOW = unit(A(0, .24, -1))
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
