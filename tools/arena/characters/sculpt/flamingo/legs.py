from base import *


def leg(p):
    d = tube(p, [HIP + A(0, 0, .6), (HIP + KNEE) / 2 + A(.3, -.3, 0), KNEE, (KNEE + ANKLE) / 2 + A(.15, .5, 0), ANKLE + A(0, .2, 1.6)], [3.7, 3.35, 2.65, 2.75, 2.5], 18)
    d = smax(d, 7.0 - p[:, 2] + .25 * p[:, 1], .3)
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
def stripe(p):
    q = limb(p, None); yc = np.interp(p[:, 2], [5, 12, 20, 34], [.6, .3, -.4, .3])
    return smax(smax(trousers(p) - .1, np.abs(p[:, 1] - yc) - .32, .06), 3.6 - q[:, 0], .1)
part('Trouser stripe', lambda p: smax(stripe(p), p[:, 2] - 36.5, .1), (3, -3, 6), (8, 3, 38), RED, ['pelvis', 'thigh', 'shin'], .12, True, 900)
part('Trousers', trousers, (-8, -5.5, 5.5), (8, 6, 40), WINE, ['pelvis', 'thigh', 'shin'], .17, faces=8000)
belt = lambda p: smax(torso(p, .62), np.abs(p[:, 2] - 38.1) - .62, .15)
part('Belt', belt, (-7, -6, 37), (7, 6, 39.2), GLOVE, ['pelvis'], .13, faces=1400)
clasp = Decal(belt, (0, -8, 38.1), (0, 1, 0), (0, 0, 1))
part('Belt buckle', lambda p: clasp(p, lambda x, y: np.maximum(box2(x, y, 2.2, 1.7, .3), -box2(x, y, 1.3, .85, .15)), .3), *clasp.bounds(1.8), GOLD, ['pelvis'], .08, faces=600)
cargo = Decal(trousers, (12, .1, 27.5), (-1, 0, 0), (0, 0, 1))
part('Cargo pocket', lambda p: cargo(p, lambda x, y: box2(x, y, 3.3, 4.2, .4), .42), *cargo.bounds(3.4), WINE, ['thigh'], .13, True, 900)
part('Cargo flap', lambda p: cargo(p, lambda x, y: box2(x, y - 1.6, 3.6, 1.4, .3), .7), *cargo.bounds(3.4), GLOVE, ['thigh'], .11, True, 600)


def sole2(p, grow=0.):
    q = np.stack([p[:, 0], p[:, 1]], -1)
    a, b, c, e = (4.15, 2.0), (4.35, -.8), (4.75, -4.0), (4.55, -5.9)
    r = lambda s, t, ra, rb: (lambda h: norm(h[1]) - (ra + (rb - ra) * h[0]))(seg(q, s, t))
    return union(.6, r(a, b, 1.75, 1.6), r(b, c, 1.6, 2.15), r(c, e, 2.15, 1.75)) - grow
FOOT = ['foot', 'toe']
toe_up = lambda p: .035 * np.clip(-p[:, 1] - 3, 0, 9) ** 2
def sole(p):
    z = p[:, 2] - toe_up(p)
    return smax(sole2(p, .22), np.abs(z - .75) - .75, .28) + .16 * bump(z - .95, .13)
part('Sole', sole, (1.5, -9, -.4), (7.6, 4.7, 3), PORCELAIN, FOOT, .13, True, 1600)
def shoe(p):
    vamp = tube(p, [(4.2, 1.6, 2.6), (4.35, -1, 2.9), (4.65, -4, 2.1), (4.6, -6, 1.7)], [1.75, 1.85, 1.75, 1.3], 12)
    shaft = tube(p, [(4.2, 1.4, 2.4), (4.2, .9, 5), (4.2, .7, 7.4)], [1.75, 1.6, 1.62], 8)
    d = smax(smin(vamp, shaft, 1.3), sole2(p, .1), .4)
    return smax(smax(d, .8 - p[:, 2], .2), (p[:, 2] - 7.6 - .25 * p[:, 1]), .3)
part('Trainer', shoe, (1.5, -8.5, .4), (7.5, 4.5, 9.2), RED, ['shin', 'foot', 'toe'], .14, True, 2400)
part('Toe cap', lambda p: smax(shoe(p) - .14, p[:, 1] + 5.0 - .1 * (p[:, 0] - 4.6) ** 2, .12), (1.5, -9, .4), (7.5, -3.4, 5), PORCELAIN, ['toe'], .12, True, 700)
def tongue(p): return smax(shoe(p) - .1, np.abs(p[:, 0] - 4.35) - .62, .1)
part('Tongue', lambda p: smax(smax(tongue(p), p[:, 1] - .2, .1), -(p[:, 1] + 4.6), .1), (2.5, -6, 1.5), (6.5, 1, 9.5), GLOVE, ['shin', 'foot'], .12, True, 500)
def laces(p):
    d = np.full(len(p), 1e9, np.float32)
    for z in (3.5, 4.3, 5.2, 6.1, 7.0):
        pts = [surface(shoe, (4.35 + s * 1.15, -9 if z > 4.4 else -1.6 - (4.4 - z) * 2.2, z if z > 4.4 else 9), (0, 1, 0) if z > 4.4 else (0, 0, -1))[0] for s in (-1, -.4, .4, 1)]
        d = np.minimum(d, tube(p, pts, [.2, .22, .22, .2], 8))
    return d
part('Laces', laces, (2.4, -6.5, 2), (6.4, 1, 9), PIPING, ['shin', 'foot'], .09, True, 900)
ankle = Decal(shoe, (9, .9, 5.3), (-1, 0, 0), (0, 0, 1))
part('Ankle patch', lambda p: ankle(p, lambda x, y: np.hypot(x, y) - .85, .16), *ankle.bounds(1.6), PORCELAIN, ['foot', 'shin'], .08, True, 350)
