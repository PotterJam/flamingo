from base import *
from head import tuft

BASE, BEND, FALLS, END = A(4.0, 1.2, 72.0), A(8.2, 1.8, 71.6), A(11.0, 2.6, 67.6), A(12.0, 3.2, 61.4)
FACE = unit((.8, 0, .6)); EARS = ['ear1', 'ear2', 'ear3']
ROOT = A(3.4, 1.0, 71.6)
LINE, WIDTH = [ROOT, BEND, FALLS, END], [1.8, 2.5, 3.3, 4.2, 5.0, 5.3, 4.9, 3.0]
def ear(p):
    d = oval(p, LINE, WIDTH, [1.2, 1.35, 1.35, 1.4, 1.55, 1.65, 1.6, 1.0], 40, up=(1, 0, .55))
    for line, w, depth, lean in (
        ([(8.4, .8, 72.9), (11.6, .7, 68.6), (13.3, .9, 63.4)], 1.7, .42, 1),
        ([(13.2, 3.4, 60.8), (12.8, 3.6, 64.6), (11.4, 3.2, 68.8)], 1.3, .34, -1)):
        d = d + fold(p, line, lambda c: tuple(A(c) - FACE), w, depth, lean)
    return d
part('Ear', ear, (1, -4, 57), (15, 9, 76), EAR, EARS, .16, True, 3600)

def on_ear(u, v, up=0.):
    c = spline(LINE, 41); i = min(39, int(u * 40)); T = unit(c[i+1] - c[i]); S = A(0, 1, 0); S = unit(S - T * float(S @ T)); out = np.cross(S, T); out = out if out[0] > 0 else -out
    return tuple(c[i] + S * v * float(np.interp(u, np.linspace(0, 1, 8), WIDTH)) + out * up)
FRINGE = {'back': (.34, 1, 2.3), 'middle': (.5, 1, 2.6), 'low': (.66, 1, 2.6), 'front': (.62, -1, 2.3)}
for name, (u, side, wide) in FRINGE.items():
    tuft('Fringe ' + name, [on_ear(u, .62 * side, .3), on_ear(u + .12, .9 * side, .1), on_ear(u + .23, 1.08 * side), on_ear(u + .3, 1.2 * side, -.2)], [wide, wide * .95, wide * .6], FACE, EAR, True, EARS, .5)


TAIL = ['tail1', 'tail2', 'tail3', 'tail4']
SPINE = [(0, 3.6, 39.2), (0, 9.0, 40.4), (0, 14.2, 43.2), (0, 18.6, 47.4), (0, 21.6, 52.4)]
def tail(p):
    x, y, z = p.T
    return tube(p, SPINE, [1.7, 2.2, 2.8, 3.0, 2.3, .4], 26) + .12 * saw(y * .22 + np.abs(x) * .35 - z * .1, .25)
tip = lambda p: 15.2 + .8 * np.abs(np.mod(p[:, 0] * .55, 1) - .5) * 2 - p[:, 1] * .8 - (p[:, 2] - 43) * .35
part('Tail', tail, (-4, 1, 36), (4, 25, 57), TAN, TAIL, .18, faces=2600)
part('Tail tip', lambda p: smax(tail(p) - .14, tip(p), .1), (-4, 8, 38), (4, 25, 57), WHITE, TAIL, .16, faces=1600)
