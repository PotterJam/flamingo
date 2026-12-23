from base import *

LEG = ['pelvis', 'thigh', 'shin']
def leg_axis(c): return tuple(HIP + (KNEE - HIP) * np.clip((HIP[2] - c[2]) / (HIP[2] - KNEE[2]), 0, 1)) if c[2] > KNEE[2] else tuple(KNEE + (ANKLE - KNEE) * np.clip((KNEE[2] - c[2]) / (KNEE[2] - ANKLE[2]), 0, 1))
k, a = KNEE, ANKLE
FOLDS = [
    ([k + A(-2, -3.4, .4), k + A(.6, -4.2, 2.2), k + A(3.6, -2.2, 4.8)], 1.5, 1.0, 1), ([k + A(3.6, 1.4, .2), k + A(2.4, -2.9, -1.6), k + A(-.9, -3.6, -3.6)], 1.5, .95, 1),
    ([k + A(-1.5, 3.9, 0), k + A(2, 3.6, 1.8), k + A(4.1, .6, 3.6)], 1.5, 1.0, -1), ([k + A(-.9, 3.9, -.3), k + A(2, 3.3, -2.2), k + A(3.6, .3, -4.2)], 1.5, .95, 1),
    ([a + A(-2.4, -2.6, 5.4), a + A(.8, -3.5, 6.6), a + A(3.5, -.9, 8.4)], 1.2, .95, 1), ([a + A(3, 2.4, 5.0), a + A(0, 3.8, 6.4), a + A(-2.6, 2, 8.2)], 1.2, .9, -1),
    ([HIP + A(-2, -5.4, -1.6), HIP + A(1.2, -5.8, .4), HIP + A(4.6, -3.8, 2.4)], 1.7, 1.0, 1), ([HIP + A(-2.6, 5, -2.8), HIP + A(.8, 5.6, -1.8), HIP + A(4.4, 3.5, .8)], 1.7, .95, -1),
]
def leg(p):
    d = tube(p, [HIP + A(-.2, 0, 1), (HIP + KNEE) / 2 + A(.3, -.3, 0), KNEE, (KNEE + ANKLE) / 2 + A(.15, .5, 0), ANKLE + A(0, .2, 3.4)], [6.1, 5.6, 4.7, 4.5, 3.7], 18)
    d = smax(d, 9.6 - p[:, 2], .3)
    for line, w, depth, lean in FOLDS: d = d + fold(p, line, leg_axis, w, depth, lean)
    return d
def trousers(p):
    d = smin(smax(torso(p, .15), p[:, 2] - 35.4, .3), leg(limb(p, None)), 1.6)
    return smax(d, -(np.hypot(p[:, 0] / .5, (p[:, 2] - 24) / 4) - 1) * .5, .5)
part('Trousers', trousers, (-15, -11.5, 8.5), (15, 11, 36.5), TWILL, LEG, .2, faces=9000)
knee = Decal(trousers, (7.1, -12, 17.8), (0, 1, 0), (0, 0, 1))
part('Trouser knee patch', lambda p: knee(p, lambda x, y: box2(x, y, 5.2, 5.6, 1.0), .45, deep=3.4), *knee.bounds(4.4), MOSS, ['thigh', 'shin'], .14, True, 1300)
cargo = Decal(trousers, (16, .1, 24.4), (-1, 0, 0), (0, 0, 1))
part('Cargo pocket', lambda p: cargo(p, lambda x, y: box2(x, y, 4.6, 4.8, .5), .55, deep=3), *cargo.bounds(4), TWILL, ['thigh'], .14, True, 900)
part('Cargo flap', lambda p: cargo(p, lambda x, y: box2(x, y - 1.8, 5.0, 1.7, .35), .9, deep=3), *cargo.bounds(4), MOSS, ['thigh'], .12, True, 600)

belt = lambda p: smax(torso(p, .75), np.abs(p[:, 2] - 33.6) - .8, .15)
part('Belt', belt, (-14, -12.5, 32), (14, 11, 35), LEATHER, ['pelvis'], .15, faces=1400)
plate = Decal(belt, (0, -14, 33.6), (0, 1, 0), (0, 0, 1))
part('Belt buckle', lambda p: plate(p, lambda x, y: np.maximum(box2(x, y, 3.0, 2.4, .35), -box2(x, y, 1.7, 1.1, .15)), .4), *plate.bounds(2.4), BRASS, ['pelvis'], .09, faces=600)

FOOT = ['foot', 'toe']
def print_(p, grow=0.):
    q = np.stack([p[:, 0], p[:, 1]], -1); pts = [(7.0, 2.6), (7.2, -.8), (7.8, -4.6), (7.8, -7.4)]; r = [2.6, 2.4, 3.1, 2.7]
    return union(.7, *((lambda h: norm(h[1]) - (ra + (rb - ra) * h[0]))(seg(q, s, t)) for s, t, ra, rb in zip(pts, pts[1:], r, r[1:]))) - grow
up = lambda p: .028 * np.clip(-p[:, 1] - 4, 0, 9) ** 2
def sole(p):
    z = p[:, 2] - up(p); tread = .42 * (np.abs(np.mod(p[:, 1] * .62, 1) - .5) < .17) * (z < .8)
    return smax(print_(p, .3), np.abs(z - .85) - .85, .25) + tread
part('Sole', sole, (2.5, -11.5, -.5), (12, 6.4, 3.4), STRAP, FOOT, .13, True, 2200)
def boot(p):
    vamp = tube(p, [(7.1, 2.0, 3.3), (7.3, -1.4, 3.8), (7.7, -5, 3.0), (7.8, -7.4, 2.5)], [2.6, 2.7, 2.75, 2.2], 12); shaft = tube(p, [(7.1, 1.9, 3.2), (7.1, 1.2, 6.6), (7.0, .7, 10.6)], [2.6, 2.95, 4.1], 8)
    d = smax(smax(smin(vamp, shaft, 1.6), print_(p, .15), .5), 1.0 - p[:, 2], .2)
    return smax(d, p[:, 2] - 10.2, .3) + .14 * bump(p[:, 1] + 5.4, .16) + .14 * bump(p[:, 2] - 6.2 - .3 * p[:, 1], .16) * (p[:, 1] < 1)
part('Boot', boot, (1.5, -11, .5), (13, 6.8, 11.6), LEATHER, ['shin', 'foot', 'toe'], .15, True, 3000)
part('Boot cuff', lambda p: smax(smax(boot(p) - .55, np.abs(p[:, 2] - 9.5) - .85, .2), -(boot(p) + .2), .05), (1.0, -6, 8), (13, 7, 11.6), TAN, ['shin', 'foot'], .13, True, 1000)
part('Boot strap', lambda p: smax(boot(p) - .3, np.abs(p[:, 2] - 5.4 + .55 * p[:, 1]) - .75, .1), (1.5, -7.5, 2), (13, 6.6, 10.4), STRAP, ['foot', 'shin'], .12, True, 1000)
latch = Decal(boot, (14, -1.2, 6.1), (-1, 0, 0), (0, 0, 1))
part('Boot buckle', lambda p: latch(p, lambda x, y: np.maximum(box2(x, y, 2.1, 2.1, .3), -box2(x, y, 1.0, 1.0, .1)), .6), *latch.bounds(1.9), METAL, ['foot', 'shin'], .08, True, 500)
