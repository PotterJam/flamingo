import numpy as np
from skimage import measure

A = lambda *v: np.array(v[0] if len(v) == 1 else v, np.float32)
norm = lambda v: np.sqrt((v * v).sum(-1))
unit = lambda v: A(v) / max(1e-9, float(np.linalg.norm(v)))
step = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
bump = lambda x, w: np.exp(-(x / w) ** 2)


def smin(a, b, k):
    h = np.clip(.5 + .5 * (b - a) / k, 0, 1)
    return b + (a - b) * h - k * h * (1 - h)


def smax(a, b, k):
    return -smin(-a, -b, k)


def union(k, *ds):
    out = ds[0]
    for d in ds[1:]: out = smin(out, d, k)
    return out


def spline(points, n):
    P = [A(p) for p in points]; m = len(P) - 1; out = []
    for u in np.linspace(0, m, n):
        i = min(int(u), m - 1); f = u - i
        p1, p2 = P[i], P[i + 1]
        p0 = P[i - 1] if i else 2 * p1 - p2
        p3 = P[i + 2] if i + 2 <= m else 2 * p2 - p1
        out.append(.5 * (2*p1 + (p2-p0)*f + (2*p0-5*p1+4*p2-p3)*f*f + (3*p1-p0-3*p2+p3)*f**3))
    return np.array(out, np.float32)


def seg(p, a, b):
    a, b = A(a), A(b); d = b - a
    t = np.clip(((p - a) @ d) / max(1e-9, float(d @ d)), 0, 1)
    return t, p - a - t[:, None] * d


def cone(p, a, b, ra, rb):
    t, v = seg(p, a, b)
    return norm(v) - (ra + (rb - ra) * t)


def tube(p, points, radii, n=18):
    c = spline(points, n); r = np.interp(np.linspace(0, len(radii) - 1, n), range(len(radii)), radii)
    d = np.full(len(p), 1e9, np.float32)
    for i in range(n - 1): d = np.minimum(d, cone(p, c[i], c[i+1], r[i], r[i+1]))
    return d


def oval(p, points, sides, ups, n=22, up=(0, 0, 1)):
    c = spline(points, n); u = np.linspace(0, len(sides) - 1, n)
    rs, ru = np.interp(u, range(len(sides)), sides), np.interp(u, range(len(ups)), ups)
    d = np.full(len(p), 1e9, np.float32)
    for i in range(n - 1):
        T = unit(c[i+1] - c[i]); S = unit(np.cross(T, A(up))); U = np.cross(S, T)
        t, v = seg(p, c[i], c[i+1])
        a, b = rs[i] + (rs[i+1] - rs[i]) * t, ru[i] + (ru[i+1] - ru[i]) * t
        k = np.sqrt((v @ S / a) ** 2 + (v @ U / b) ** 2 + (v @ T / np.minimum(a, b)) ** 2)
        d = np.minimum(d, (k - 1) * np.minimum(a, b))
    return d


def near(p, points, n=14):
    c = spline(points, n); d = np.full(len(p), 1e9, np.float32)
    for i in range(n - 1): d = np.minimum(d, norm(seg(p, c[i], c[i+1])[1]))
    return d


def ellipsoid(p, c, r):
    q = p - A(c); r = A(r)
    k0, k1 = norm(q / r), norm(q / (r * r))
    return k0 * (k0 - 1) / np.maximum(k1, 1e-6)


def box2(x, y, w, h, r):
    qx, qy = np.abs(x) - w / 2 + r, np.abs(y) - h / 2 + r
    return np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - r


def surface(f, start, direction, steps=70):
    q = A(start).copy(); d = unit(direction)
    for _ in range(steps): q = q + d * float(f(q[None])[0]) * .8
    e = .05; g = [float((f((q + A(e*(i == 0), e*(i == 1), e*(i == 2)))[None]) - f((q - A(e*(i == 0), e*(i == 1), e*(i == 2)))[None]))[0]) for i in range(3)]
    return q, unit(g)


class Decal:
    def __init__(self, base, start, direction, up):
        self.base = base; self.c, self.n = surface(base, start, direction)
        self.u = unit(A(up) - self.n * float(A(up) @ self.n)); self.s = np.cross(self.u, self.n)

    def local(self, p):
        q = p - self.c
        return q @ self.s, q @ self.u, q @ self.n

    def __call__(self, p, shape, lift, sink=.35, soft=.12, deep=2.2):
        x, y, n = self.local(p); b = self.base(p)
        return smax(smax(smax(b - lift, shape(x, y), soft), -(b + sink), .05), np.abs(n) - deep, .05)

    def bounds(self, r):
        return self.c - r, self.c + r


def mesh(f, lo, hi, res, relax=2):
    lo, hi = A(lo), A(hi); n = np.maximum(4, np.ceil((hi - lo) / res).astype(int))
    axes = [np.arange(k, dtype=np.float32) * res + l for k, l in zip(n, lo)]
    out = np.empty(n, np.float32); chunk = 24
    for i in range(0, n[0], chunk):
        g = np.stack(np.meshgrid(axes[0][i:i+chunk], axes[1], axes[2], indexing='ij'), -1)
        out[i:i+chunk] = f(g.reshape(-1, 3)).reshape(g.shape[:3])
    out[[0, -1]] = np.maximum(out[[0, -1]], .01); out[:, [0, -1]] = np.maximum(out[:, [0, -1]], .01); out[:, :, [0, -1]] = np.maximum(out[:, :, [0, -1]], .01)
    v, faces, *_ = measure.marching_cubes(out, 0)
    return v * res + lo, faces[:, ::-1]


def blade(points, widths, thick, outward, n=18, sides=10, under=.55, ridge=.25, ripple=None):
    c = spline(points, n); u = np.linspace(0, 1, n)
    w = np.interp(u, np.linspace(0, 1, len(widths)), widths); h = np.interp(u, np.linspace(0, 1, len(thick)), thick)
    verts, faces = [], []
    for i in range(n):
        T = unit(c[min(i+1, n-1)] - c[max(i-1, 0)])
        O = A(outward(c[i], u[i])); O = unit(O - T * float(O @ T)); S = np.cross(T, O)
        for j in range(sides):
            a = 2 * np.pi * j / sides; x, y = np.cos(a), np.sin(a)
            y = np.sign(y) * abs(y) ** 1.25 * (1 if y > 0 else under)
            lift = ripple(u[i], x) if ripple else 0
            verts.append(c[i] + S * x * w[i] / 2 + O * (y * h[i] / 2 * (1 + ridge * (1 - abs(x))) + lift))
    for i in range(n - 1):
        for j in range(sides):
            k = (j + 1) % sides
            faces.append((i*sides+j, i*sides+k, (i+1)*sides+k, (i+1)*sides+j))
    for ring, tip, flip in ((0, c[0], False), (n - 1, c[-1], True)):
        verts.append(tip); t = len(verts) - 1
        for j in range(sides):
            a, b = ring * sides + j, ring * sides + (j + 1) % sides
            faces.append((a, b, t) if flip else (b, a, t))
    return np.array(verts, np.float32), faces
