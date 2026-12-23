from base import *


def leg(p):
    d = tube(p, [HIP + A(0, 0, .6), (HIP + KNEE) / 2 + A(.3, -.3, 0), KNEE, (KNEE + ANKLE) / 2 + A(.15, .5, 0), ANKLE + A(0, .2, 1.6)], [3.75, 3.5, 2.8, 2.7, 2.3], 18)
    d = smax(d, 9.6 - p[:, 2] + .25 * p[:, 1], .3)
    k, a = KNEE, ANKLE
    for line, w, depth, lean in (
        ([k + A(-1.4, -2.2, .4), k + A(.4, -2.8, 2.0), k + A(2.4, -1.4, 4.4)], 1.0, .75, 1),
        ([k + A(2.4, 1.0, .2), k + A(1.6, -1.9, -1.4), k + A(-.6, -2.4, -3.4)], 1.0, .7, 1),
        ([k + A(-1, 2.6, 0), k + A(1.4, 2.4, 1.6), k + A(2.8, .4, 3.4)], 1.0, .75, -1),
        ([k + A(-.6, 2.6, -.3), k + A(1.4, 2.2, -2), k + A(2.4, .2, -4)], 1.0, .7, 1),
        ([a + A(-1.6, -1.8, 3.6), a + A(.6, -2.4, 4.6), a + A(2.4, -.6, 6.8)], .8, .75, 1),
        ([a + A(2.4, -.6, 3.4), a + A(.8, -2.4, 5.6), a + A(-1.4, -1.8, 7.8)], .85, .6, 1),
        ([a + A(2.0, 1.6, 3.2), a + A(0, 2.6, 4.6), a + A(-1.8, 1.4, 6.6)], .85, .7, -1),
        ([HIP + A(-1.6, -3.6, -1.4), HIP + A(.8, -3.8, .4), HIP + A(3.2, -2.6, 2.6)], 1.2, .8, 1),
        ([HIP + A(-1.6, -3.4, -3), HIP + A(.8, -3.6, -3.4), HIP + A(3, -2.2, -2.2)], 1.1, .55, 1),
        ([HIP + A(-2, 3.4, -2.6), HIP + A(.6, 3.8, -1.6), HIP + A(3, 2.4, .8)], 1.2, .7, -1)):
        d = d + fold(p, line, leg_axis, w * 1.1, depth, lean)
    return d
def leg_axis(c): return tuple(HIP + (KNEE - HIP) * np.clip((HIP[2] - c[2]) / (HIP[2] - KNEE[2]), 0, 1)) if c[2] > KNEE[2] else tuple(KNEE + (ANKLE - KNEE) * np.clip((KNEE[2] - c[2]) / (KNEE[2] - ANKLE[2]), 0, 1))
def trousers(p):
    q = limb(p, None)
    hips = smax(torso(p, .25), p[:, 2] - 39.2, .3)
    d = smin(hips, leg(q), 1.3)
    d = smax(d, -(np.hypot(p[:, 0] / .45, (p[:, 2] - 30.5) / 3) - 1) * .45, .5)
    return d + .16 * bump(p[:, 0], .16) * step(p[:, 2], 32, 34)
part('Trousers', trousers, (-8, -5.5, 8), (8, 6, 40), TWILL, ['pelvis', 'thigh', 'shin'], .17, faces=8000)
belt = lambda p: smax(torso(p, .62), np.abs(p[:, 2] - 38.1) - .62, .15)
part('Belt', belt, (-7, -6, 37), (7, 6, 39.2), STRAP, ['pelvis'], .13, faces=1400)
clasp = Decal(belt, (0, -8, 38.1), (0, 1, 0), (0, 0, 1))
part('Belt buckle', lambda p: clasp(p, lambda x, y: box2(x, y, 2.3, 1.7, .3), .35), *clasp.bounds(1.8), GOLD, ['pelvis'], .08, faces=500)
kneecap = Decal(trousers, (KNEE[0], -9, KNEE[2] + .2), (0, 1, 0), (0, 0, 1))
part('Knee pad', lambda p: kneecap(p, lambda x, y: (np.hypot(x / 2.2, y / 2.7) - 1) * 2.2, .95, soft=1.1, deep=3.4), *kneecap.bounds(4.4), MINT, ['thigh', 'shin'], .13, True, 1100)
part('Knee strap', lambda p: smax(smax(trousers(p) - .22, np.abs(p[:, 2] - KNEE[2] - .2) - .6, .1), 1.2 - np.abs(p[:, 0]), .1), (1, -5, 17), (8, 5, 23), STRAP, ['thigh', 'shin'], .12, True, 900)


def sole2(p, grow=0.):
    q = np.stack([p[:, 0], p[:, 1]], -1)
    a, b, c, e = (4.15, 2.1), (4.35, -.8), (4.85, -4.0), (4.8, -5.7)
    r = lambda s, t, ra, rb: (lambda h: norm(h[1]) - (ra + (rb - ra) * h[0]))(seg(q, s, t))
    return union(.6, r(a, b, 2.0, 1.85), r(b, c, 1.85, 2.6), r(c, e, 2.6, 2.4)) - grow


FOOT = ['foot', 'toe']
toe_up = lambda p: .035 * np.clip(-p[:, 1] - 3, 0, 9) ** 2


def sole(p):
    z = p[:, 2] - toe_up(p); tread = .3 * (np.sin(p[:, 1] * 3.2) > .55) * step(-z, -.5, -.2)
    return smax(sole2(p, .25) + tread, np.abs(z - .75) - .75, .28)


part('Sole', sole, (1, -9.4, -.4), (8.4, 4.9, 3), STRAP, FOOT, .13, True, 1600)


def boot(p):
    vamp = tube(p, [(4.2, 1.6, 2.8), (4.4, -1, 3.1), (4.8, -4, 2.7), (4.8, -5.7, 2.4)], [2.0, 2.15, 2.35, 2.1], 12)
    shaft = tube(p, [(4.2, 1.2, 2.4), (4.2, .8, 6), (4.15, .55, 11.4)], [2.0, 2.15, 2.95], 10)
    d = smax(smin(vamp, shaft, 1.3), sole2(p, .1), .5)
    d = smax(smax(d, .8 - p[:, 2], .2), p[:, 2] - 11.2 - .22 * p[:, 1], .3)
    return smax(d, -smax(tube(p, [(4.2, .8, 8), (4.15, .55, 12.6)], [1.9, 2.4], 5), 8.6 - p[:, 2], .2), .1)


part('Boot', boot, (.6, -9.4, .4), (8.4, 5, 13), JACKET, ['shin', 'foot', 'toe'], .14, True, 2600)
part('Boot cuff', lambda p: smax(smax(boot(p) - .28, 9.6 - p[:, 2] + .22 * p[:, 1], .1), p[:, 2] - 11.5 - .22 * p[:, 1], .1), (.6, -5, 8), (8.4, 5, 13.4), MINT, ['shin'], .12, True, 1200)
part('Toe cap', lambda p: smax(smax(boot(p) - .2, p[:, 1] + 4.1 - .1 * (p[:, 0] - 4.8) ** 2, .12), .9 - p[:, 2], .1), (1, -9.4, .4), (8.4, -2.4, 6), MINT, ['toe'], .12, True, 900)
part('Boot strap', lambda p: smax(boot(p) - .24, np.abs((p - A(4.2, .8, 5.0)) @ unit(A(0, .35, 1))) - .62, .1), (.8, -4, 2.6), (8, 4.6, 7.8), STRAP, ['shin', 'foot'], .12, True, 900)
buckle = Decal(boot, (12, .6, 5.0), (-1, 0, 0), (0, 0, 1))
part('Boot buckle', lambda p: buckle(p, lambda x, y: box2(x, y, 1.5, 1.5, .25), .5), *buckle.bounds(1.7), METAL, ['foot', 'shin'], .09, True, 350)
