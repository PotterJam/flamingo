from sdf import *

ORANGE, WEBBING, RED, NAVY, SKIN, TAB, GLOSS, INK, AMBER, METAL, GOLD, CREAM, SPOT, TWILL, THROAT = range(1, 16)

SHOULDER, ELBOW, WRIST = A(12.2, .4, 55.4), A(21.0, 1, 46.6), A(28.9, -.6, 38.5)
HIP, KNEE, ANKLE = A(3.8, .3, 34.5), A(4.5, -.5, 19.8), A(4.9, .7, 4.6)
PARTS = []


def part(name, f, lo, hi, mat, bones, res=.18, mirror=False, faces=3000):
    PARTS.append(dict(name=name, f=f, lo=lo, hi=hi, mat=mat, bones=bones, res=res, mirror=mirror, faces=faces))


def ready(name, verts, faces, mat, bones, mirror=False):
    PARTS.append(dict(name=name, verts=verts, polys=faces, mat=mat, bones=bones, mirror=mirror))


Z = [30, 33, 36.5, 39.5, 42.5, 47, 51.5, 55, 57.5, 59.5]
def torso(p, grow=0.):
    x, y, z = p.T
    a = np.interp(z, Z, [5.6, 6.5, 7.2, 7.0, 7.0, 7.9, 9.2, 8.8, 6.6, 3.8]) + grow
    b = np.interp(z, Z, [3.9, 4.6, 5.2, 5.1, 5.1, 5.6, 5.9, 5.3, 4.5, 3.6]) + grow
    q = y - np.interp(z, Z, [.4, .4, .3, .1, 0, -.2, -.2, .3, .6, .6])
    k0, k1 = np.hypot(x / a, q / b), np.hypot(x / a**2, q / b**2)
    d = k0 * (k0 - 1) / np.maximum(k1, 1e-5)
    return smax(smax(d, z - 59 - grow, 1.2), 30 - z - grow, 1.2)


def limb(p, side):
    q = p.copy(); q[:, 0] = np.abs(q[:, 0]) if side is None else q[:, 0] * side
    return q


UP_ARM, LOW_ARM = unit(ELBOW - SHOULDER), unit(WRIST - ELBOW)
CUFF = ELBOW + LOW_ARM * 7.6
ARM_UP = unit(np.cross(UP_ARM, A(0, 1, 0)) * A(-1, -1, -1)); ARM_UP = ARM_UP if ARM_UP[2] > 0 else -ARM_UP
FRONT = A(0, -1, 0)


def on_arm(t, deg, r):
    c = SHOULDER + (ELBOW - SHOULDER) * t if t <= 1 else ELBOW + LOW_ARM * (t - 1) * 10
    a = np.radians(deg)
    return c + (FRONT * np.cos(a) + ARM_UP * np.sin(a)) * r



def grow(v):
    t = step(v[:, 2], 57, 62)[:, None]; c = A(0, .8, 61.5)
    return c + (v - c) * (1 - .06 * t)


def saw(u, turn=.16):
    w = np.mod(u, 1); return np.where(w < 1 - turn, w / (1 - turn), (1 - w) / turn) * 2 - 1


def fold(p, points, axis, width, depth, lean=1, n=9):
    c = spline(points, n); best = np.full(len(p), 1e9, np.float32); side, along = np.zeros(len(p), np.float32), np.zeros(len(p), np.float32)
    for i in range(n - 1):
        t, v = seg(p, c[i], c[i+1]); d = norm(v); on = d < best; T = unit(c[i+1] - c[i]); N = c[i] - A(axis(c[i])); S = unit(np.cross(T, N))
        best = np.where(on, d, best); side = np.where(on, v @ S, side); along = np.where(on, (i + t) / (n - 1), along)
    r = np.hypot(best - np.abs(side), 0); fade = np.clip(1 - along, 0, 1) ** .7 * np.clip(along * 6 + .35, 0, 1); x = side * lean / (width * (.35 + .65 * fade))
    return depth * fade * np.where(x > 0, np.exp(-(x / 1.0) ** 2), np.exp(-(x / .2) ** 2)) * np.exp(-(np.minimum(r, 3) / 1.6) ** 2)


def project(f, starts, direction, steps=60):
    q = np.array(starts, np.float32); d = np.array(direction, np.float32) * np.ones_like(q); d /= norm(d)[:, None]
    for _ in range(steps): q = q + d * (f(q) * .8)[:, None]
    e = .05; g = np.stack([f(q + A(e*(i == 0), e*(i == 1), e*(i == 2))) - f(q - A(e*(i == 0), e*(i == 1), e*(i == 2))) for i in range(3)], -1)
    return q, g / np.maximum(norm(g), 1e-6)[:, None]


def thread(name, f, lines, direction, mat, bones, dash=.62, gap=.34, r=.085, lift=.03, mirror=False):
    verts, faces = [], []
    for line in lines:
        c = spline(line, 90); aim = (A(direction[1]) - c) if isinstance(direction[0], str) else np.ones_like(c) * A(direction)
        q, n = project(f, c, aim); ok = np.abs(f(q)) < .2; q, n = q[ok], n[ok]; s = np.concatenate([[0], np.cumsum(norm(np.diff(q, axis=0)))]); step_ = dash + gap if dash else s[-1]; x = 0
        while x < s[-1] - .05:
            u = np.linspace(x, min(s[-1], x + (dash or s[-1])), 3 if dash else max(4, int(s[-1] / .35))); x += step_
            at = np.stack([np.interp(u, s, q[:, k]) for k in range(3)], -1); nn = np.stack([np.interp(u, s, n[:, k]) for k in range(3)], -1)
            T = np.gradient(at, axis=0); T /= np.maximum(norm(T), 1e-6)[:, None]; S = np.cross(T, nn); first = len(verts)
            for i in range(len(u)):
                k = r * (.55 if i in (0, len(u) - 1) else 1)
                for a in range(6): verts.append(at[i] + S[i] * np.cos(a * np.pi / 3) * k + nn[i] * (np.sin(a * np.pi / 3) * k * .8 + lift))
            for i in range(len(u) - 1):
                for a in range(6): b = (a + 1) % 6; faces.append((first + i*6 + a, first + i*6 + b, first + i*6 + 6 + b, first + i*6 + 6 + a))
            faces.append(tuple(first + a for a in reversed(range(6)))); faces.append(tuple(first + (len(u) - 1) * 6 + a for a in range(6)))
    ready(name, np.array(verts, np.float32), faces, mat, bones, mirror)


def curve2(x, y, pts, r, n=14):
    c = spline([(a, b, 0) for a, b in pts], n)[:, :2]; w = np.interp(np.linspace(0, len(r) - 1, n), range(len(r)), r)
    q = np.stack([x, y], -1); d = np.full(len(q), 1e9, np.float32)
    for i in range(n - 1):
        t, v = seg(q, c[i], c[i+1]); d = np.minimum(d, norm(v) - w[i] - (w[i+1] - w[i]) * t)
    return d
def outline(x, y, pts, n=48):
    c = spline([(a, b, 0) for a, b in list(pts) + [pts[0]]], n)[:, :2]; q = np.stack([x, y], -1)
    d = np.full(len(q), 1e9, np.float32); inside = np.zeros(len(q), bool)
    for a, b in zip(c, c[1:]):
        d = np.minimum(d, norm(seg(q, a, b)[1])); cross = (a[1] > y) != (b[1] > y)
        inside ^= cross & (x < (b[0] - a[0]) * (y - a[1]) / np.where(abs(b[1] - a[1]) < 1e-9, 1e-9, b[1] - a[1]) + a[0])
    return np.where(inside, -d, d)
round_at = lambda x, y, cx, cy, rx, ry: (np.hypot((x - cx) / rx, (y - cy) / ry) - 1) * min(rx, ry)
local = lambda deck, x, y, up=2.5: deck.c + deck.s * x + deck.u * y + deck.n * up
