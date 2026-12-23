from base import *

SCARF = ['neck1', 'chest']
def loop(tilt, rx, ry, z, dip, yc=.9):
    return [A(rx * np.sin(a), yc - ry * np.cos(a), z - dip * np.cos(a) + tilt * np.sin(a)) for a in np.linspace(0, 2 * np.pi, 13)]
def wrap(path, thick, tall, phase, folds=3, spin=.05):
    c = spline(path, 40)
    def f(p):
        d = np.full(len(p), 1e9, np.float32)
        for i in range(39):
            T = unit(c[i+1] - c[i]); O = c[i] - A(0, .9, c[i][2]); O = unit(O - T * float(O @ T)); U = np.cross(T, O)
            t, v = seg(p, c[i], c[i+1]); o, u = v @ O, v @ U; x = u / tall
            pleat = saw(x * folds * .5 + phase + (i + t) * spin, .14) * .4 * np.clip(1.15 - np.abs(x), 0, 1)
            d = np.minimum(d, (np.sqrt((o / thick - pleat)**2 + x**2 + (v @ T / thick)**2) - 1) * min(thick, tall) * .7)
        return d
    return f
lower, higher = wrap(loop(1.5, 3.9, 4.6, 58.7, 2.9, -.3), 1.15, 2.8, 0, 2.2, .05), wrap(loop(-1.4, 3.3, 3.7, 60.6, 1.9, -.2), 1.0, 2.2, .4, 1.8, -.06)
part('Scarf', lambda p: np.minimum(lower(p), higher(p)), (-8.5, -8.5, 51), (8.5, 7.5, 67), SILK, SCARF, .12, faces=9000)
def bib(p):
    x, y, z = p.T; t = np.clip((58.5 - z) / 8.2, 0, 1); w = 5.4 * (1 - t) ** .85 + .05; xc = -.5 + .5 * t
    yc = np.interp(z, [50, 53, 56, 58.5], [-6.3, -6.8, -6.8, -5.6]) + .09 * (x - xc) ** 2; u = (x - xc) / w
    return smax(np.abs(y - yc - .42 * saw(u * 1.05 + t * 1.5 + .2, .13) * (1 - t * .6)) - .3, (np.abs(x - xc) - w) * .8, .2) * .75
part('Scarf drape', lambda p: smax(smax(bib(p), p[:, 2] - 58.8, .3), 50.1 - p[:, 2], .2), (-6.5, -10, 49.6), (6, -2, 59.4), SILK, ['chest'], .1, faces=5000)
part('Scarf knot', lambda p: ellipsoid(p, (-2.0, 5.2, 59.6), (1.7, 1.35, 1.6)) + .3 * saw(p[:, 0] * .5 + p[:, 2] * .35, .16), (-4.6, 3, 56.5), (.8, 7.4, 62.5), SILK, SCARF, .11, faces=1400)
TAILS = ['tail1', 'tail2', 'tail3', 'tail4']
def silk(name, pts, widths, turn, phase, pleats, swirl):
    out = lambda c, u: A(np.sin(turn + u * swirl) * .9, 1, .35); amp = lambda u: .3 + 1.25 * min(1, u * 2.2)
    ready(name, *blade(pts, widths, [.8, .5, .4, .36, .34, .3], out, 64, 56, 1, 0, lambda u, x: amp(u) * float(saw(np.array(x * pleats * .5 + phase + u * .9), .22)) + .9 * np.sin(u * 8 + x * 1.3) * u), SILK, TAILS)
silk('Scarf tail long', [(-1.9, 5.2, 59), (-2.6, 8.6, 55), (-3.4, 11.4, 49.5), (-4.4, 14, 43.5), (-5.6, 17.5, 37.5), (-6.4, 20.5, 33.6)], [2.4, 4.2, 5.6, 7.4, 9.4, 10.6], .1, 0, 2.1, 1.0)
silk('Scarf tail short', [(-1.5, 5.4, 58.8), (-1.0, 7.6, 55.4), (-.4, 9.4, 50.8), (.2, 11, 46.4)], [2.2, 3.4, 4.8, 5.8], -.4, .4, 1.7, -.6)
