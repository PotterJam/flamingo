from base import *


def leg(p):
    d = tube(p, [HIP + A(.7, 0, .6), (HIP + KNEE) / 2 + A(.3, -.3, 0), KNEE, (KNEE + ANKLE) / 2 + A(.15, .5, 0), ANKLE + A(0, .2, 1.6)], [5.0, 4.8, 4.0, 3.5, 2.7], 18)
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
        d = d + fold(p, line, leg_axis, w * 1.1, depth * 1.15, lean)
    return d
def leg_axis(c): return tuple(HIP + (KNEE - HIP) * np.clip((HIP[2] - c[2]) / (HIP[2] - KNEE[2]), 0, 1)) if c[2] > KNEE[2] else tuple(KNEE + (ANKLE - KNEE) * np.clip((KNEE[2] - c[2]) / (KNEE[2] - ANKLE[2]), 0, 1))
def trousers(p):
    q = limb(p, None)
    hips = smax(torso(p, .25), p[:, 2] - 32, .3)
    d = smin(hips, leg(q), 1.3)
    d = smax(d, -(np.hypot(p[:, 0] / .45, (p[:, 2] - 30.5) / 3) - 1) * .45, .5)
    return d + .16 * bump(p[:, 0], .16) * step(p[:, 2], 32, 34)
part('Trousers', trousers, (-12, -11, 5.5), (12, 10.5, 33), WINE, ['pelvis', 'thigh', 'shin'], .17, faces=8000)
pad = Decal(trousers, (4, -10, 20.4), (0, 1, 0), (0, 0, 1))
part('Trouser knee patch', lambda p: pad(p, lambda x, y: box2(x, y, 3.8, 5.0, 1.1), .5, deep=3), *pad.bounds(3.6), GLOVE, ['thigh', 'shin'], .13, True, 900)
def anklet(p):
    t = p[:, 2] - 6.6; r = np.hypot(p[:, 0] - 4.15, p[:, 1] - .8); rib = .1 * bump(np.sin(np.arctan2(p[:, 1] - .8, p[:, 0] - 4.15) * 9), .5)
    return smax(np.hypot(np.maximum(np.abs(t) - .7, 0), np.maximum(r - 2.3 + rib, 0)) - .35, -(r - 1.2), .1)
part('Ankle cuff', anklet, (1, -2.5, 5), (7.4, 4.2, 8.2), GLOVE, ['shin'], .13, True, 1100)


FOOT = ['foot', 'toe']
TOES = [((4.2, .4, 1.5), (3.6, -3.6, 1.35), (2.2, -7.6, .75)), ((4.3, .4, 1.6), (4.8, -4.2, 1.5), (5.0, -9.4, .8)), ((4.4, .4, 1.5), (6.0, -3.4, 1.35), (8.0, -7.0, .75))]
def paddle(p):
    d = tube(p, [(4.2, .9, 7.4), (4.2, .8, 4), (4.25, .2, 1.7)], [1.5, 1.35, 1.5], 8); d = smin(d, tube(p, [(4.2, .8, 1.5), (4.2, 3.4, 1.0)], [1.1, .5], 4), .7)
    for toe in TOES: d = smin(d, tube(p, toe, [1.35, 1.15, .75], 8), .5)
    q = np.stack([p[:, 0], p[:, 1]], -1); hub, a, m, b = A(4.2, .2), A(2.5, -6.6), A(5.0, -8.2), A(7.6, -6.2)
    def tri(u, v, w):
        s = [((b_ - a_)[0] * (q[:, 1] - a_[1]) - (b_ - a_)[1] * (q[:, 0] - a_[0])) / np.linalg.norm(b_ - a_) for a_, b_ in ((u, v), (v, w), (w, u))]; return np.max(s, 0)
    flat = smax(np.minimum(tri(hub, a, m), tri(hub, m, b)), np.abs(p[:, 2] - .85) - .45, .3)
    return smax(smin(d, flat, .5), .12 - p[:, 2], .15)
part('Webbed foot', paddle, (.2, -11, -.2), (9.8, 5, 8.6), APRICOT, ['shin'] + FOOT, .13, True, 3400)
claws = lambda p: np.min([tube(p, [A(*t[2]) + (A(*t[2]) - A(*t[1])) * .06, A(*t[2]) + (A(*t[2]) - A(*t[1])) * .32 + A(0, 0, -.35)], [.58, .08], 4) for t in TOES], 0)
part('Claws', claws, (.2, -12, -.2), (10, -5.5, 2.2), INDIGO, ['toe'], .09, True, 600)
