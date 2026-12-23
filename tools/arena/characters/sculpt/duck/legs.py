from base import *


def leg(p):
    k, a = KNEE, ANKLE
    d = tube(p, [HIP + A(0, 0, .6), (HIP + k) / 2 + A(.3, -.3, 0), k, (k + a) / 2 + A(.15, .5, 0), a + A(0, .2, 4.6)], [4.0, 3.8, 3.15, 3.35, 2.9], 18)
    d = smax(d, 9.2 - p[:, 2], .3)
    for line, w, depth, lean in (
        ([k + A(-1.4, -2.6, .4), k + A(.4, -3.2, 2.0), k + A(2.8, -1.6, 4.4)], 1.1, .85, 1),
        ([k + A(2.8, 1.0, .2), k + A(1.8, -2.3, -1.4), k + A(-.6, -2.9, -3.4)], 1.1, .8, 1),
        ([k + A(-1, 3.0, 0), k + A(1.4, 2.8, 1.6), k + A(3.2, .4, 3.4)], 1.0, .8, -1),
        ([k + A(-.6, 3.0, -.3), k + A(1.4, 2.7, -2), k + A(2.9, .2, -4)], 1.0, .75, 1),
        ([a + A(-1.8, -2.2, 5.8), a + A(.6, -3.0, 6.6), a + A(2.9, -.8, 8.8)], .95, .9, 1),
        ([a + A(2.9, -.6, 5.6), a + A(.8, -3.0, 7.9), a + A(-1.6, -2.2, 10.2)], .95, .75, 1),
        ([a + A(2.4, 1.8, 5.6), a + A(0, 3.1, 7), a + A(-2.2, 1.6, 9.2)], .95, .8, -1),
        ([HIP + A(-1.6, -4.0, -1.4), HIP + A(.8, -4.2, .4), HIP + A(3.4, -2.9, 2.6)], 1.2, .8, 1),
        ([HIP + A(-1.6, -3.8, -3), HIP + A(.8, -4.0, -3.4), HIP + A(3.2, -2.4, -2.2)], 1.1, .55, 1),
        ([HIP + A(-2, 3.8, -2.6), HIP + A(.6, 4.2, -1.6), HIP + A(3.2, 2.7, .8)], 1.2, .7, -1)):
        d = d + fold(p, line, leg_axis, w * 1.1, depth, lean)
    return d
def leg_axis(c): return tuple(HIP + (KNEE - HIP) * np.clip((HIP[2] - c[2]) / (HIP[2] - KNEE[2]), 0, 1)) if c[2] > KNEE[2] else tuple(KNEE + (ANKLE - KNEE) * np.clip((KNEE[2] - c[2]) / (KNEE[2] - ANKLE[2]), 0, 1))
def trousers(p):
    d = smin(smax(torso(p, .3), p[:, 2] - 39.2, .3), leg(limb(p, None)), 1.3)
    d = smax(d, -(np.hypot(p[:, 0] / .45, (p[:, 2] - 30.5) / 3) - 1) * .45, .5)
    return d + .16 * bump(p[:, 0], .16) * step(p[:, 2], 32, 34)
LIMB = ['pelvis', 'thigh', 'shin']
part('Trousers', trousers, (-9, -6.5, 8.5), (9, 7, 40), TROUSER, LIMB, .17, faces=8000)
def rolled(p):
    c = A(4.15, .85, 9.4); t = (p - c)[:, 2] - .1 * (p - c)[:, 0]; r = np.hypot(p[:, 0] - c[0], p[:, 1] - c[1])
    return smax(np.hypot(np.maximum(np.abs(t) - .9, 0), np.maximum(r - 3.05, 0)) - .35, -(r - 1.9), .15) + .16 * bump(t - .3, .12)
part('Trouser cuff', rolled, (.2, -3.4, 7.6), (8.2, 5, 11.4), LEATHER, ['shin'], .12, True, 1500)
cargo = Decal(trousers, (13, .1, 27), (-1, 0, 0), (0, 0, 1))
part('Cargo pocket', lambda p: cargo(p, lambda x, y: box2(x, y, 3.8, 4.8, .4), .5), *cargo.bounds(3.8), TROUSER, ['thigh'], .13, True, 900)
part('Cargo flap', lambda p: cargo(p, lambda x, y: box2(x, y - 1.8, 4.1, 1.6, .3), .8), *cargo.bounds(3.8), LEATHER, ['thigh'], .11, True, 600)

TOES = [A(.7, -8.0), A(4.75, -10.2), A(9.1, -8.2)]; HEEL = A(4.2, .4)
PLAN = [(3.1, 1.5), (4.2, 2.4), (5.3, 1.5), (6.5, -2.0), (8.5, -5.9), (9.5, -8.4), (8.4, -8.3), (7.0, -7.5), (5.7, -9.1), (4.75, -10.7), (3.9, -9.1), (2.6, -7.3), (1.5, -8.1), (.3, -8.2), (1.3, -5.6), (2.9, -2.0)]
def web(p):
    x, y, z = p.T; q = p[:, :2]; ridge = np.zeros(len(p), np.float32)
    for toe in TOES:
        t, v = seg(q, HEEL, toe); ridge = np.maximum(ridge, np.exp(-(norm(v) / .62) ** 2) * (1.05 - .45 * t))
    lift = .02 * np.clip(-y - 4, 0, 9) ** 2 * .5; top = .55 + ridge + lift
    d = smax(outline(x, y, PLAN, 64), np.maximum(z - top, lift * .9 - z) * .85, .3)
    return smin(d, tube(p, [(4.2, 1.0, 9), (4.2, .8, 5), (4.2, .2, 2.0), (4.3, -1.6, 1.1)], [1.35, 1.25, 1.45, .9], 12), .9) + .1 * bump(np.mod(z, 1.5) - .75, .16) * step(z, 2.6, 3.4)
FOOT = ['shin', 'foot', 'toe']
part('Web foot', web, (-.4, -11.4, -.3), (10.2, 3.2, 9.2), BILL, FOOT, .13, True, 3600)
part('Claw', lambda p: np.min([cone(p, (*(t + unit(HEEL - t) * .3), 1.15 + .2 * (i == 1)), (*(t - unit(HEEL - t) * .8), .7), .42, .1) for i, t in enumerate(TOES)], 0), (-.8, -12, -.2), (10.8, -6.8, 2.4), DARK, ['toe'], .09, True, 500)

TAIL = ['tail1', 'tail2']
def plume(name, path, widths): 
    ready(name, *blade([A(q) for q in path], widths + [.03], [w * .4 for w in widths] + [.03], lambda c, u: A(c[0] * .25, -.3, 1), 20, 14, .7, .5), CREST, TAIL)
plume('Tail feather mid', [(0, 4.4, 37), (0, 8.4, 38), (.3, 11.6, 40.4), (.8, 12.6, 44)], [3.2, 3.8, 2.6])
plume('Tail feather left', [(1.4, 4.4, 36.6), (2.8, 8.0, 37), (4.2, 10.8, 38.8), (5.0, 11.6, 41.6)], [2.8, 3.2, 2.1])
plume('Tail feather right', [(-1.4, 4.4, 36.6), (-2.8, 8.0, 37), (-3.9, 11.0, 38.6), (-4.3, 12.2, 41.2)], [2.8, 3.2, 2.1])
