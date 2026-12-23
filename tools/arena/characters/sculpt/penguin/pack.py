from base import *
from jacket import shell

BACK = ['chest', 'spine']
def pack(p):
    x, y, z = p.T; y = y - 8.8 + .02 * x * x; sag = .5 * bump(z - 44, 3)
    d = np.sqrt(np.maximum(np.abs(x) - 3.7 - sag, 0) ** 2 + np.maximum(np.abs(y) - .9, 0) ** 2 + np.maximum(np.abs(z - 47.6) - 3.9, 0) ** 2) - 1.7
    d = d + .5 * bump(z - 51.0 + .1 * x, .22) * step(y, -.4, .4)
    for line in ([A(-5, 10.4, 50), A(-3, 11.8, 48.6), A(0, 12.0, 48.4)], [A(5, 10.4, 44), A(3, 11.8, 45.6), A(0, 12.0, 46.4)], [A(5.2, 10.4, 49.4), A(3.2, 11.8, 47.8), A(.8, 11.8, 47.2)]): d = d + fold(p, line, lambda c: (0, 5, c[2]), 1.2, .7, 1)
    return d
part('Pack', pack, (-7, 5, 41), (7, 13.4, 54.5), WINE, BACK, .16, faces=3600)
part('Pack strap', lambda p: smax(pack(p) - .3, np.abs(np.abs(p[:, 0]) - 2.9) - .6, .12), (-4, 6, 41), (4, 13.6, 54.8), GLOVE, BACK, .12, faces=2200)
clasp = Decal(pack, (2.9, 16, 49.2), (0, -1, 0), (0, 0, 1))
part('Pack buckle', lambda p: clasp(p, lambda x, y: np.maximum(box2(x, y, 2.0, 1.7, .3), -box2(x, y, 1.0, .7, .1)), .62), *clasp.bounds(1.8), METAL, BACK, .08, True, 600)

RIBBON = ['tail1', 'tail2', 'tail3', 'tail4']
def tag(name, pts, widths, mat, thick):
    out = lambda c, u: A(.1, .55, 1)
    ready(name, *blade(pts, widths, [thick] * len(widths), out, 40, 12, 1, 0, lambda u, x: .3 * np.sin(u * 7 + x) * u), mat, RIBBON)
T = [A(-4.6, 9.4, 53.0), A(-5.06, 11.38, 51.94), A(-5.51, 13.35, 50.42), A(-5.97, 15.18, 48.59), A(-6.42, 17.0, 46.62)]
c = spline(T, 41)
tag('Ribbon', T, [2.3, 2.6, 2.7, 2.8, 3.0], VERMILION, .5)
for i, (a, b) in enumerate(((13, 17), (25, 29))): tag(f'Ribbon band {i}', [c[a], c[(a + b) // 2], c[b]], [2.85, 2.9, 2.95], PIPING, .74)

def tail(p):
    x, y, z = p.T; t = np.clip((33 - z) / 9, 0, 1); q = y - 7.4 - 6 * t ** 1.1
    rag = .5 * np.abs(np.mod(x * .8 + .5, 1) - .5)
    return smax(np.hypot(np.maximum(np.abs(x) - 3.3 * (1 - t) - .7, 0), np.maximum(np.abs(q) - .5 * (1 - t * .6), 0)) - .5 + rag * t, np.abs(z - 28) - 5.2, .4) * .7
part('Tail feathers', tail, (-5.4, 4.5, 22), (5.4, 16, 34), CREST, ['pelvis'], .15, faces=1800)
