from base import *


def leg_axis(c): return tuple(HIP + (KNEE - HIP) * np.clip((HIP[2] - c[2]) / (HIP[2] - KNEE[2]), 0, 1)) if c[2] > KNEE[2] else tuple(KNEE + (ANKLE - KNEE) * np.clip((KNEE[2] - c[2]) / (KNEE[2] - ANKLE[2]), 0, 1))
def leg(p):
    d = tube(p, [HIP + A(0, 0, .6), (HIP + KNEE) / 2 + A(.3, -.4, 0), KNEE, (KNEE + ANKLE) / 2 + A(.1, .7, 1), ANKLE + A(0, .1, 2)], [3.35, 2.95, 2.2, 2.2, 1.6], 18); k = KNEE
    for line, w, depth, lean in (
        ([k + A(-1.3, -1.9, .4), k + A(.4, -2.4, 2.0), k + A(2.1, -1.2, 4.4)], 1.0, .7, 1), ([k + A(2.1, .9, .2), k + A(1.4, -1.7, -1.4), k + A(-.6, -2.0, -3.4)], 1.0, .65, 1),
        ([k + A(-1, 2.2, 0), k + A(1.2, 2.1, 1.6), k + A(2.4, .4, 3.4)], 1.0, .7, -1), ([k + A(-.6, 2.2, -.3), k + A(1.2, 1.9, -2), k + A(2.0, .2, -4)], 1.0, .65, 1),
        ([HIP + A(-1.6, -3.2, -1.4), HIP + A(.8, -3.4, .4), HIP + A(2.9, -2.3, 2.6)], 1.2, .75, 1), ([HIP + A(-1.6, -3.0, -3), HIP + A(.8, -3.2, -3.4), HIP + A(2.7, -2.0, -2.2)], 1.1, .5, 1),
        ([HIP + A(-2, 3.0, -2.6), HIP + A(.6, 3.4, -1.6), HIP + A(2.7, 2.2, .8)], 1.2, .65, -1)): d = d + fold(p, line, leg_axis, w * 1.05, depth, lean)
    return d
def trousers(p):
    hips = smax(torso(p, .22), p[:, 2] - 39.2, .3); d = smin(hips, leg(limb(p, None)), 1.2)
    d = smax(d, -(np.hypot(p[:, 0] / .45, (p[:, 2] - 30.5) / 3) - 1) * .45, .5); return smax(d + .14 * bump(p[:, 0], .16) * step(p[:, 2], 32, 34), 12.4 - p[:, 2], .3)
LEG = ['pelvis', 'thigh', 'shin']
part('Trousers', trousers, (-8, -5.5, 11.5), (8, 6, 40), TWILL, LEG, .17, faces=7000)
def stripe(p):
    q = limb(p, None); yc = np.interp(p[:, 2], [5, 12, 20, 34], [.6, .5, -.4, .3]); return smax(smax(trousers(p) - .1, np.abs(p[:, 1] - yc) - .62, .06), 3.2 - q[:, 0], .1)
part('Trouser stripe', lambda p: smax(smax(stripe(p), p[:, 2] - 36.5, .1), 13 - p[:, 2], .1), (3, -3, 12), (8, 3, 38), GILT, LEG, .12, True, 800)

belt = lambda p: smax(torso(p, .56), np.abs(p[:, 2] - 38.0) - .7, .15)
part('Belt', belt, (-7, -6, 36.8), (7, 6, 39.2), HIDE, ['pelvis'], .13, faces=1300)
clasp = Decal(belt, (0, -8, 38.0), (0, 1, 0), (0, 0, 1))
part('Belt buckle', lambda p: clasp(p, lambda x, y: np.maximum(box2(x, y, 2.4, 1.9, .3), -box2(x, y, 1.4, 1.0, .15)), .3), *clasp.bounds(1.9), GILT, ['pelvis'], .08, faces=600)
pouch = Decal(trousers, (-12, 1.6, 34.6), (1, 0, 0), (0, 0, 1))
part('Belt pouch', lambda p: pouch(p, lambda x, y: box2(x, y, 3.6, 4.4, .6), 1.5, deep=3), *pouch.bounds(3.6), HIDE, ['pelvis'], .13, faces=1000)
part('Belt pouch flap', lambda p: pouch(p, lambda x, y: box2(x, y - 1.3, 3.9, 2.1, .4), 1.8, deep=3), *pouch.bounds(3.6), WELT, ['pelvis'], .12, faces=700)

shank = lambda p: tube(p, [KNEE + A(.05, .5, -5.2), (KNEE + ANKLE) / 2 + A(.1, .7, 0), ANKLE + A(0, .1, 2.4), ANKLE + A(0, 0, -.6)], [2.6, 2.6, 2.0, 1.95], 14)
def gaiter(p):
    x, y, z = p.T; wind = (z + .32 * (p[:, 0] - 4) + .12 * y) / 1.75; d = shank(p) + .24 * saw(wind, .2) * .7
    foot = tube(p, [(4.2, .6, 3.4), (4.4, -1.4, 2.7), (4.6, -3.4, 1.9)], [1.95, 1.9, 1.75], 10) + .2 * saw((y + .3 * z) / 1.6, .2) * .7
    return smax(smax(smin(d, foot, .8), .3 - z, .2), z - 14.6 - .1 * x, .2)
part('Gaiter', gaiter, (.8, -6, -.2), (7.8, 4.8, 16), WRAP, ['shin', 'foot'], .13, True, 3400)
tie = lambda z0, w: lambda p: smax(shank(p) - .34, np.abs(p[:, 2] - z0 - .12 * (p[:, 0] - 4)) - w, .1)
part('Gaiter tie', lambda p: np.minimum(tie(13.4, .5)(p), tie(6.2, .42)(p)), (.6, -4, 4.4), (8, 5, 15.2), WELT, ['shin'], .12, True, 1000)
def toes(p):
    d = tube(p, [(4.2, 1.6, 1.9), (4.4, -1.6, 1.8), (4.6, -4.4, 1.5)], [1.6, 1.75, 1.7], 10)
    for x, y, r in ((2.95, -5.6, .95), (4.1, -6.5, 1.05), (5.35, -6.4, 1.05), (6.4, -5.3, .92)): d = smin(d, tube(p, [(4.5 + (x - 4.5) * .6, -3.6, 1.6), (x, y, 1.05)], [1.0, r], 4), .28)
    return smax(d, -p[:, 2], .15)
FOOT = ['foot', 'toe', 'shin']
part('Foot', toes, (1.4, -8.4, -.3), (8.0, 3.8, 4.4), FUR, FOOT, .12, True, 1900)
for i, (x, y) in enumerate(((2.75, -6.4), (4.05, -7.4), (5.5, -7.3), (6.65, -6.1))):
    ready(f'Toe claw {i}', *blade([(x, y, 1.1), (x, y - .7, .9), (x, y - 1.1, .35)], [.5, .4, .03], [.5, .4, .03], lambda c, u: A(0, 0, 1), 7, 6), IVORY, ['toe'], True)
