from base import *
from head import tuft

EAR = ['ear1', 'ear2', 'ear3']
ROOT, TIP = A(2.7, 2.6, 78.6), A(12.4, 20.4, 91.4)
PATH = [ROOT, A(5.1, 7.8, 84.2), A(8.6, 14.0, 88.6), TIP]
WIDE = [3.2, 4.8, 6.8, 8.3, 8.9, 8.5, 7.2, 4.7, .4]
OUT = A(.42, -.28, 1)
N = 56
C = spline(PATH, N); U = np.linspace(0, 1, N); W = np.interp(U, np.linspace(0, 1, len(WIDE)), WIDE)
T = np.gradient(C, axis=0); T /= norm(T)[:, None]; O = np.stack([unit(OUT - t * float(OUT @ t)) for t in T]); S = np.cross(T, O)
CUP = np.interp(U, [0, .12, .4, .8, 1], [.62, .5, .3, .2, .05])
at = lambda i, x, n: C[i] + S[i] * x * W[i] / 2 * (1 - .18 * CUP[i] * x * x) + O[i] * (CUP[i] * W[i] * x * x * .8 + n)
CUT = lambda x: .73 + .035 * np.sin(x * 9) + .045 * abs(((x * 1.7 + .2) % 1) - .5)


def sheet(edge, low, high, first, last, across=16):
    verts, faces = [], []; rows = range(first, last); xs = np.linspace(-1, 1, across + 1); m = across + 1
    for i in rows:
        for k, x in enumerate(xs): verts.append(at(i, x * edge(i), high(i, x)))
        for k, x in enumerate(xs): verts.append(at(i, x * edge(i), low(i, x)))
    ring = list(range(m)) + [m + k for k in reversed(range(m))]; L = len(ring)
    for r in range(len(rows) - 1):
        a, b = r * 2 * m, (r + 1) * 2 * m
        for k in range(L): q, w = ring[k], ring[(k + 1) % L]; faces.append((a + q, a + w, b + w, b + q))
    faces.append(tuple(ring[::-1])); faces.append(tuple((len(rows) - 1) * 2 * m + k for k in ring)); return np.array(verts, np.float32), faces
rim = lambda i, x: .34 * abs(x) ** 6 + .05
back = lambda i, x: -(.75 * (1 - x * x) ** .5 * min(1, W[i] / 4) + .12)
TOP = int(N * .74)
ready('Ear', *sheet(lambda i: 1, back, rim, 0, N), FUR, EAR, True)
rag = lambda i: float(np.interp(U[i], [0, .06, .2, .75, .93, 1], [.2, .5, .7, .72, .5, .1])) - .13 * ((i * .37) % 1) * (U[i] < .8)
ready('Ear lining', *sheet(rag, lambda i, x: -.02, lambda i, x: .2, 2, N - 2), PINK, EAR, True)
for k, (u, side, long, wide) in enumerate([(.03, -.62, .3, 1.7), (.03, .5, .26, 1.6), (.12, -.86, .27, 1.3), (.13, .84, .24, 1.3), (.25, -.9, .2, 1.0), (.27, .92, .17, .9)]):
    i, j, l = int(u * N), int((u + long * .55) * N), int((u + long) * N)
    tuft(f'Ear strand {k}', [at(i, side, .2), at(j, side * .62, .75), at(l, side * .3, .3)], [wide, wide * .8], tuple(O[j]), EAR, FUR, .4, 14, True)
