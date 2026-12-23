from base import *


def leg_axis(c): return tuple(HIP + (KNEE - HIP) * np.clip((HIP[2] - c[2]) / (HIP[2] - KNEE[2]), 0, 1)) if c[2] > KNEE[2] else tuple(KNEE + (ANKLE - KNEE) * np.clip((KNEE[2] - c[2]) / (KNEE[2] - ANKLE[2]), 0, 1))
k, a, h = KNEE, ANKLE, HIP
FOLDS = [([o + A(x * 1.2, y * 1.25, z) for x, y, z in line], w * 1.2, depth, lean) for o, line, w, depth, lean in [
    (k, [(-1.4, -2.2, .4), (.4, -2.8, 2.0), (2.4, -1.4, 4.4)], 1.0, .8, 1), (k, [(2.4, 1.0, .2), (1.6, -1.9, -1.4), (-.6, -2.4, -3.4)], 1.0, .75, 1),
    (k, [(-1, 2.6, 0), (1.4, 2.4, 1.6), (2.8, .4, 3.4)], 1.0, .8, -1), (k, [(-.6, 2.6, -.3), (1.4, 2.2, -2), (2.4, .2, -4)], 1.0, .75, 1),
    (a, [(-1.6, -1.8, 5.6), (.6, -2.4, 6.6), (2.4, -.6, 8.8)], .9, .8, 1), (a, [(2.0, 1.6, 5.2), (0, 2.6, 6.6), (-1.8, 1.4, 8.6)], .9, .75, -1),
    (h, [(-1.6, -3.6, -1.4), (.8, -3.8, .4), (3.2, -2.6, 2.6)], 1.2, .8, 1), (h, [(-1.6, -3.4, -3), (.8, -3.6, -3.4), (3, -2.2, -2.2)], 1.1, .55, 1),
    (h, [(-2, 3.4, -2.6), (.6, 3.8, -1.6), (3, 2.4, .8)], 1.2, .7, -1)]]
def leg(p):
    d = tube(p, [h + A(.2, 0, .6), (h + k) / 2 + A(.6, -.2, 0), k, (k + a) / 2 + A(.2, .6, 0), a + A(0, .2, 3.6)], [4.5, 4.3, 3.4, 3.3, 2.5], 18)
    d = smax(d, 8.6 - p[:, 2], .3)
    for line, w, depth, lean in FOLDS: d = d + fold(p, line, leg_axis, w, depth, lean)
    return d
def trousers(p):
    d = smin(smax(torso(p, .25), p[:, 2] - 39.2, .3), leg(limb(p, None)), 1.3)
    return smax(d, -(np.hypot(p[:, 0] / .45, (p[:, 2] - 30.5) / 3) - 1) * .45, .5) + .16 * bump(p[:, 0], .16) * step(p[:, 2], 32, 34)
PANTS = ['pelvis', 'thigh', 'shin']
part('Trousers', trousers, (-11, -7, 7.5), (11, 7.5, 40), TWILL, PANTS, .18, faces=8000)
def stripe(p):
    yc = np.interp(p[:, 2], [8, 14, 20, 34], [.7, .5, -.4, .3])
    return smax(smax(smax(trousers(p) - .1, np.abs(p[:, 1] - yc) - .45, .06), 4.6 - np.abs(p[:, 0]), .1), p[:, 2] - 37.5, .1)
part('Trouser stripe', stripe, (4, -3, 8.6), (12, 3.4, 39), ORANGE, PANTS, .12, True, 1000)
pad = Decal(trousers, (4.7, -16, 20.4), (0, 1, 0), (0, 0, 1))
part('Knee pad', lambda p: pad(p, lambda x, y: box2(x, y, 4.6, 5.4, 1.4), .75, deep=3), *pad.bounds(4), NAVY, ['thigh', 'shin'], .14, True, 900)
cargo = Decal(trousers, (16, .1, 27), (-1, 0, 0), (0, 0, 1))
part('Cargo pocket', lambda p: cargo(p, lambda x, y: box2(x, y, 4.0, 4.6, .4), .5), *cargo.bounds(3.8), TWILL, ['thigh'], .14, True, 900)
part('Cargo flap', lambda p: cargo(p, lambda x, y: box2(x, y - 1.8, 4.3, 1.5, .3), .8), *cargo.bounds(3.8), NAVY, ['thigh'], .12, True, 600)
def band(p):
    r = np.hypot(p[:, 0] - a[0], p[:, 1] - a[1] - .2); rib = .12 * bump(np.sin(np.arctan2(p[:, 1] - a[1], p[:, 0] - a[0]) * 9), .5)
    return smax(smax(r - 2.5 + rib, np.abs(p[:, 2] - 7.9) - 1.15, .3), -(r - 1.4), .1)
part('Trouser cuff', band, (1.8, -2.8, 6), (8.2, 4.4, 9.8), WEBBING, ['shin'], .13, True, 1100)

HEEL = A(4.9, 1.6, 1.7); BALL = A(5.3, -4.0, 1.25)
TOES = [A(2.0, -9.6, .85), A(5.5, -11.4, .85), A(9.1, -9.2, .85)]
def foot(p):
    d = tube(p, [a + A(0, .1, 4), a, (HEEL + BALL) / 2 + A(0, 0, 1.0), BALL], [1.6, 1.5, 1.55, 1.3], 12)
    d = smin(d, ellipsoid(p, HEEL, (1.7, 1.8, 1.5)), .7)
    for t in TOES:
        d = smin(d, tube(p, [BALL + (t - BALL) * .12, (BALL + t) / 2 + A(0, 0, .3), t], [1.15, .86, .74], 8), .5)
        d = smin(d, ellipsoid(p, t, (1.2, 1.2, .85)), .35)
    q = p - BALL; far = np.full(len(p), 1e9, np.float32)
    for u, v in zip(TOES, TOES[1:]):
        m = (u + v) / 2 + A(0, 1.7, 0); tri = np.full(len(p), -1e9, np.float32); ring = [BALL + A(0, .6, 0), u, m, v]; mid = sum(ring) / 4
        e = np.maximum
        for i in (0, 3): 
            s, t_ = ring[i], ring[(i + 1) % 4]; n = unit(np.cross(t_ - s, A(0, 0, 1))); n = -n if n @ (mid - s) > 0 else n; tri = e(tri, (p - s) @ n)
        edge = np.minimum(norm(p[:, :2] - m[:2]), 9); chord = unit(np.cross(v - u, A(0, 0, 1))); chord = chord if chord[1] < 0 else -chord
        sag = (p - (u + v) / 2) @ chord + .4 - .12 * ((p - m) @ unit(v - u)) ** 2
        far = np.minimum(far, smax(smax(tri, sag, .3), np.abs(p[:, 2] - .95) - .42, .1))
    d = smin(d, far, .35)
    return smax(d, -p[:, 2], .2)
FOOT = ['shin', 'foot', 'toe']
part('Foot', foot, (.2, -13.2, -.3), (11, 4, 9.2), SKIN, FOOT, .13, True, 3600)
shoe = Decal(foot, (4.9, -1.6, 12), (0, 0, -1), (0, -1, 0))
part('Foot spot', lambda p: shoe(p, lambda x, y: np.minimum(round_at(x, y, .2, .2, .7, .5), round_at(x, y, -.7, 1.6, .4, .45)), .08, soft=.03), *shoe.bounds(2.4), SPOT, FOOT, .09, True, 350)
