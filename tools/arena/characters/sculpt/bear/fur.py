import random
from base import *
from head import head, CORE, EAR, EAR_U, EAR_N, EAR_S

rng = random.Random(11)


def on(f, core, az, el, r=22):
    a, e = np.radians(az), np.radians(el); d = A(np.sin(a) * np.cos(e), -np.cos(a) * np.cos(e), np.sin(e)); q, n = surface(f, A(core) + d * r, -d); return q, n


def lock(at, n, flow, length, width, lift=.9, flat=.42, curl=0., sink=1.7):
    n = unit(n); f = A(flow); f = unit(f - n * float(f @ n) * .85); s = np.cross(n, f)
    pts = [at - f * length * .3 - n * sink, at + f * length * .12 - n * sink * .1, at + f * length * .55 + n * lift * .75 + s * curl * .35, at + f * length + n * lift + s * curl]
    return blade(pts, [width * .9, width, width * .7, .03], [width * flat, width * flat, width * flat * .62, .03], lambda c, u: n, 12, 10, .7, .3)
def spray(at, n, flow, length, width, lift, curl, **k):
    n = unit(n); f = A(flow); f = unit(f - n * float(f @ n) * .85); s = np.cross(n, f); out = [lock(at, n, f, length, width, lift, curl=curl, **k)]
    for side, size, open_ in ((1, .74, .42), (-1, .6, .5)):
        out.append(lock(at + s * side * width * .42 - f * length * .05, n, f + s * side * open_, length * size * (1 + wob(.12)), width * .72, lift * .8, curl=side * .5, **k))
    return out
def clump(name, items, bones=('head',), mat=FUR):
    verts, faces, first = [], [], 0
    for v, f in items: verts.append(v); faces += [tuple(first + i for i in q) for q in f]; first += len(v)
    ready(name, np.concatenate(verts), faces, mat, list(bones))
wob = lambda k: rng.uniform(-k, k)


def row(name, f, core, spots, flow, length, width, bones=('head',), lift=.9, sizes=(1, .72, 1.12, .84), **k):
    items = []
    for i, (az, el) in enumerate(spots):
        at, n = on(f, core, az + wob(3), el + wob(2)); s = sizes[i % len(sizes)] * (1 + wob(.1)); fl = A(flow(az, el)) + A(wob(.12), wob(.12), wob(.1))
        items += spray(at, n, fl, length * s, width * (.7 + .3 * s), lift * s, wob(.9), **k)
    clump(name, items, bones)


RUFF = ('ruff', 'head')
for name, side in (('left', 1), ('right', -1)):
    turn = lambda x, y, z: (lambda az, el: (side * x, y, z))
    row(f'Fur cheek {name}', head, CORE, [(side * a, e) for a, e in ((58, -24), (76, -10), (92, -20), (108, -6), (122, -16))], turn(1, .55, -.32), 7.2, 3.8, RUFF, 1.9)
    row(f'Fur jaw {name}', head, CORE, [(side * a, e) for a, e in ((42, -44), (62, -42), (84, -40), (106, -36))], turn(.55, .35, -.8), 6.2, 3.4, RUFF, 1.2)
    row(f'Fur temple {name}', head, CORE, [(side * a, e) for a, e in ((84, 14), (104, 20), (124, 12))], turn(.95, .7, -.05), 6.6, 3.8, RUFF, 1.2)
    row(f'Fur nape {name}', head, CORE, [(side * a, e) for a, e in ((168, 30), (146, 22), (156, 2), (134, -4))], turn(.42, .95, -.35), 8.4, 4.8, RUFF, .9)
    row(f'Fur ear {name}', head, CORE, [(side * a, e) for a, e in ((66, 46), (98, 42))], turn(.45, .7, .45), 4.6, 2.8, ('head',), .4)
row('Fur crown', head, CORE, [(4, 64), (-46, 78), (120, 80), (178, 62)], lambda az, el: (.25 * np.sin(np.radians(az)), .95, .3), 5.8, 3.6, ('head',), .5)
row('Fur bib', head, (0, 0, 60), [(-32, -6), (-4, 0), (26, -5)], lambda az, el: (.25 * np.sin(np.radians(az)), -.25, -.95), 6.0, 3.6, ('neck1',), .9)
