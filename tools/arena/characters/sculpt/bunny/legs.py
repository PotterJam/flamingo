from base import *


def leg(p):
    d = tube(p, [HIP + A(0, 0, .6), (HIP + KNEE) / 2 + A(.3, -.3, 0), KNEE, (KNEE + ANKLE) / 2 + A(.15, .5, 0), ANKLE + A(0, .2, 1.6)], [4.15, 3.75, 2.7, 2.75, 2.2], 18)
    d = smax(d, 8.4 - p[:, 2] + .12 * p[:, 1], .3)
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
    q = limb(p, None); yc = np.interp(p[:, 2], [5, 12, 20, 34], [.6, .3, -.4, .3]); f = trousers(p)
    return smax(smax(smax(f - .1, -(f + .35), .05), (np.abs(np.abs(p[:, 1] - yc) - .85) - .46) * .8, .06), 3.6 - q[:, 0], .1)
part('Trouser stripe', lambda p: smax(stripe(p), p[:, 2] - 37.2, .1), (3, -3, 8), (9, 3.4, 38.2), WHITE, ['pelvis', 'thigh', 'shin'], .12, True, 2200)
part('Trousers', trousers, (-8.6, -6, 6.5), (8.6, 6.4, 40), TROUSER, ['pelvis', 'thigh', 'shin'], .17, faces=8000)
def gaiter(p, at=8.2, tall=1.5, r=2.75, ribs=9):
    c = ANKLE + (KNEE - ANKLE) * ((at - ANKLE[2]) / (KNEE[2] - ANKLE[2])); x, y, z = (p - c).T; a = np.arctan2(y, x)
    d = np.hypot(np.maximum(np.abs(z) - tall + .35, 0), np.maximum(np.hypot(x, y) - r + .35, 0)) - .35
    return d + (.1 * bump(np.sin(a * ribs), .5) if ribs else 0)
part('Trouser cuff', gaiter, (.6, -4, 5.5), (7.6, 4.6, 11), RED, ['shin'], .11, True, 1500)
part('Trouser band', lambda p: gaiter(p, 10.2, .6, 2.95, 0), (.4, -4, 8.5), (7.8, 4.6, 12), INK, ['shin'], .11, True, 700)

FOOT = ['foot', 'toe']
def paw(p):
    heel = tube(p, [ANKLE + A(0, .3, 3), ANKLE + A(0, .7, 0), A(4.2, 2.4, 1.9)], [1.75, 1.75, 1.8], 10)
    arch = oval(p, [(4.2, 2.0, 1.9), (4.35, -1.5, 2.2), (4.6, -5.0, 1.9), (4.7, -7.6, 1.6)], [1.7, 1.9, 2.4, 2.3], [1.7, 1.75, 1.5, 1.2], 16)
    d = smin(heel, arch, 1.4)
    for x, y, r, long in ((3.0, -7.6, 1.05, 2.5), (4.75, -8.0, 1.12, 3.2), (6.45, -7.4, 1.0, 2.4)):
        d = smin(d, cone(p, (x, y, 1.45), (x + (x - 4.7) * .1, y - long, 1.1), r, r * .82), .35)
    return smax(d, .1 - p[:, 2], .3)
part('Foot', paw, (1.2, -13, -.4), (8.4, 5, 9), FACE, ['shin', 'foot', 'toe'], .12, True, 3000)
def claws(p):
    d = np.full(len(p), 1e9, np.float32)
    for x, y in ((2.85, -10.6), (4.75, -11.7), (6.6, -10.3)): d = np.minimum(d, cone(p, (x, y + .3, 1.35), (x, y - 1.0, .7), .5, .12))
    return d
part('Claws', claws, (1.8, -13.4, .1), (7.8, -9.4, 2.4), INK, ['toe'], .07, True, 500)
from head import tuft
for i, (x, y, z, dx, dy, dz) in enumerate([(4.2, 2.9, 5.6, 0, 1.8, -2.6), (5.6, 1.6, 5.4, 1.0, .8, -2.6), (2.9, 1.7, 5.4, -.9, .9, -2.6), (4.3, -1.2, 5.8, .1, -1.6, -2.2)]):
    at, way = A(x, y, z), A(dx, dy, dz); tuft(f'Foot fur {i}', [at - way * .3, at + way * .4 + A(dx, dy, 0) * .15, at + way], [1.8, 1.9, 1.0], (dx, dy, .4), ['shin', 'foot'], FACE, .5, 12, True)

BOB = A(0, 6.3, 37.2)
def bob(p): return ellipsoid(p, BOB, (2.7, 2.6, 2.7))
part('Cotton tail', bob, BOB - 3.4, BOB + 3.4, FUR, ['bob'], .16, faces=900)
gold_ = np.pi * (3 - 5 ** .5)
for i in range(44):
    h = 1 - (i + .5) / 44 * 1.8; r = (1 - h * h) ** .5; way = A(np.cos(i * gold_) * r, h * .95, np.sin(i * gold_) * r); way = unit(way + A(0, .1, .22)); out = unit(way + A(0, 0, .9))
    long = 3.75 + .45 * ((i * 5) % 3 - 1); tuft(f'Bob tuft {i}', [BOB + way * 1.3, BOB + way * (long * .72) + A(0, 0, .3), BOB + way * long + A(0, .5, .25)], [2.6, 2.9, 2.2], tuple(out), ['bob'], FUR, .5, 10)
