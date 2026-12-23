from base import *


def leg(p):
    d = tube(p, [HIP + A(0, 0, .6), (HIP + KNEE) / 2 + A(.4, -.3, 0), KNEE, (KNEE + ANKLE) / 2 + A(.2, .4, 0), ANKLE + A(0, .2, 3.4)], [5.6, 5.1, 4.3, 4.1, 3.8], 18)
    d = smax(d, 8.4 - p[:, 2] + .15 * p[:, 1], .3); k, a = KNEE, ANKLE
    for line, w, depth, lean in (
        ([k + A(-1.8, -2.9, .4), k + A(.4, -3.7, 2.0), k + A(3.0, -1.8, 4.2)], 1.1, .75, 1), ([k + A(3.1, 1.2, .2), k + A(2.0, -2.6, -1.4), k + A(-.8, -3.2, -3.2)], 1.1, .7, 1),
        ([k + A(-1.4, 3.4, 0), k + A(1.6, 3.2, 1.6), k + A(3.6, .5, 3.4)], 1.1, .75, -1), ([k + A(-.8, 3.4, -.3), k + A(1.6, 2.9, -2), k + A(3.2, .3, -4)], 1.1, .7, 1),
        ([a + A(-2.0, -2.4, 5.2), a + A(.8, -3.2, 6.0), a + A(3.2, -.8, 7.8)], .9, .75, 1), ([a + A(2.8, 2.2, 5.0), a + A(0, 3.5, 6.2), a + A(-2.4, 2.0, 7.8)], .95, .7, -1),
        ([HIP + A(-1.8, -4.6, -1.4), HIP + A(1.0, -4.8, .4), HIP + A(4.0, -3.2, 2.4)], 1.3, .8, 1), ([HIP + A(-2.4, 4.4, -2.6), HIP + A(.8, 4.8, -1.6), HIP + A(3.8, 3.0, .8)], 1.3, .7, -1)): d = d + fold(p, line, leg_axis, w * 1.1, depth, lean)
    return d
def leg_axis(c): return tuple(HIP + (KNEE - HIP) * np.clip((HIP[2] - c[2]) / (HIP[2] - KNEE[2]), 0, 1)) if c[2] > KNEE[2] else tuple(KNEE + (ANKLE - KNEE) * np.clip((KNEE[2] - c[2]) / (KNEE[2] - ANKLE[2]), 0, 1))
def trousers(p):
    q = limb(p, None); hips = smax(torso(p, .3), p[:, 2] - 32, .3); d = smin(hips, leg(q), 1.4)
    return smax(d, -(np.hypot(p[:, 0] / .5, (p[:, 2] - 20) / 3.4) - 1) * .5, .5) + .16 * bump(p[:, 0], .16) * step(p[:, 2], 22, 25)
PANTS = ['pelvis', 'thigh', 'shin']
part('Trousers', trousers, (-12.5, -10, 7.5), (12.5, 11, 33), TWILL, PANTS, .18, faces=8000)
guard = Decal(trousers, tuple(KNEE + A(.4, -10, .6)), (0, 1, 0), (0, 0, 1))
part('Knee pad', lambda p: guard(p, lambda x, y: box2(x, y, 4.6, 5.4, 1.4), .62, soft=.4, deep=3.4), *guard.bounds(4.2), STRAP, ['thigh', 'shin'], .13, True, 1100)
cargo = Decal(trousers, (16, .2, 22), (-1, 0, 0), (0, 0, 1))
part('Cargo pocket', lambda p: cargo(p, lambda x, y: box2(x, y, 3.8, 4.4, .4), .5), *cargo.bounds(3.6), TWILL, ['thigh'], .13, True, 900)
part('Cargo flap', lambda p: cargo(p, lambda x, y: box2(x, y - 1.7, 4.1, 1.5, .3), .8), *cargo.bounds(3.6), STRAP, ['thigh'], .11, True, 600)


FOOT = ['foot', 'toe']
toe_up = lambda p: .035 * np.clip(-p[:, 1] - 3, 0, 9) ** 2
def print_(p, grow=0.):
    q = np.stack([p[:, 0], p[:, 1]], -1); r = lambda s, t, ra, rb: (lambda h: norm(h[1]) - (ra + (rb - ra) * h[0]))(seg(q, s, t))
    return union(.7, r((5.85, 2.2), (6.0, -.8), 2.5, 2.35), r((6.0, -.8), (6.3, -3.6), 2.35, 3.0), r((6.3, -3.6), (6.1, -5.0), 3.0, 2.6)) - grow
def sole(p): return smax(print_(p, .25), np.abs(p[:, 2] - toe_up(p) - .8) - .8, .28) + .16 * bump(p[:, 2] - toe_up(p) - 1.0, .13)
part('Sole', sole, (1.6, -9.6, -.4), (10.6, 6.2, 3), WHITE, FOOT, .14, True, 1500)
def boot(p):
    vamp = tube(p, [(5.9, 1.7, 3.1), (6.05, -1, 3.4), (6.3, -3.6, 2.8), (6.15, -5.0, 2.3)], [2.5, 2.7, 2.7, 2.1], 12); shaft = tube(p, [(5.9, 1.4, 2.8), (5.9, .9, 6), (5.9, .7, 9)], [2.6, 2.8, 3.2], 8)
    d = smax(smin(vamp, shaft, 1.4), print_(p, .1), .4); return smax(smax(d, .9 - p[:, 2], .2), p[:, 2] - 8.8, .3)
part('Boot', boot, (1.6, -8.6, .4), (10.8, 5.4, 10.2), STRAP, ['shin', 'foot', 'toe'], .15, True, 2400)
part('Boot cuff', lambda p: smax(smax(boot(p) - .55, np.abs(p[:, 2] - 8.4) - .95, .3), -(boot(p) + .5), .1), (1, -5, 6.8), (11, 5.8, 10), CUFFS, ['shin'], .13, True, 900)
part('Toe cap', lambda p: smax(boot(p) - .16, p[:, 1] + 3.9 - .1 * (p[:, 0] - 6.2) ** 2, .12), (1.5, -9, .4), (10.8, -2.4, 6.4), PLUM, ['toe'], .12, True, 800)
part('Boot strap', lambda p: smax(boot(p) - .3, np.abs(p[:, 1] * .5 + p[:, 2] - 4.9) - .62, .1), (1.5, -5, 2), (10.8, 5.6, 8), PLUM, ['shin', 'foot'], .12, True, 900)
eyelet = Decal(boot, (12, -.6, 5.2), (-1, 0, 0), (0, 0, 1))
part('Boot stud', lambda p: eyelet(p, lambda x, y: np.hypot(x, y) - .8, .5, soft=.2), *eyelet.bounds(1.8), BRASS, ['foot', 'shin'], .08, True, 350)


coil = [(0, 7.4, 28.6), (0, 9.6, 30.2)] + [(1.75 * np.sin(a) * (1 - .05 * a), 10.6 + .62 * a, 31.2 + 1.75 * np.cos(a) - .12 * a) for a in np.linspace(-.6, 9.2, 13)]
part('Curly tail', lambda p: tube(p, coil, [1.15, 1.0, .95, .9, .85, .75, .6, .3], 46), (-3.6, 6, 26), (3.6, 19, 35.4), SKIN, ['tail1', 'tail2'], .13, faces=1800)
