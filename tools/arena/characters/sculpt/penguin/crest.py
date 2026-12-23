from base import *
from head import HC, HEAD, head

R = A(6.3, 6.5, 6.1)
def at(phi, el, out):
    f, e = np.radians(phi), np.radians(el); return HC + R * A(np.sin(f) * np.cos(e), np.cos(f) * np.cos(e), np.sin(e)) * out
def spike(name, phi, top, low, tip, wide, reach, drift=0):
    pts = [at(phi * .55, top, .93), at(phi * .8, top * .62 + low * .38, 1.03), at(phi, low, 1.13), at(phi + drift * .5, (low + tip) / 2, (1.13 + reach) / 2 + .06), at(phi + drift, tip, reach)]
    def out(c, u): return unit((c - HC) / R)
    ready('Feather ' + name, *blade(pts, [wide * .5, wide * 1.05, wide, wide * .62, .04], [.7, 1.5, 1.5, .95, .04], out, 24, 14, .7, .6), CREST, ['crest', 'head'])


ROWS = {
    'top': ((5, 86, 56, 40, 3.5, 1.6, 8), (-24, 84, 52, 37, 3.3, 1.46, -7), (32, 84, 52, 34, 3.3, 1.5, 9), (-54, 80, 46, 32, 2.9, 1.32, -8), (62, 80, 44, 30, 2.8, 1.33, 8)),
    'back': ((-9, 54, 22, 8, 3.5, 1.62, -6), (17, 54, 20, 6, 3.4, 1.54, 7), (-35, 52, 18, 6, 3.1, 1.42, -8), (42, 50, 18, 4, 3.0, 1.4, 8)),
    'nape': ((4, 22, -10, -26, 3.2, 1.3, 5), (-26, 22, -12, -28, 3.0, 1.26, -6), (34, 22, -12, -28, 2.9, 1.26, 7)),
}
for row, spikes in ROWS.items():
    for i, (phi, *shape) in enumerate(spikes): spike(f'{row} {i}', phi, *shape)
