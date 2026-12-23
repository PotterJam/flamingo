from sdf import *

COAT, STRAP, WELL, PLUM, SKIN, HAIR, SNOUT, NAVY, IRIS, METAL, BRASS, WHITE, SEAM, TWILL, CUFFS = range(1, 16)

SHOULDER, ELBOW, WRIST = A(10.2, .4, 56), A(18.2, 1, 47.9), A(25.5, -.6, 40.4)
HIP, KNEE, ANKLE = A(4.8, .4, 27), A(5.6, -.5, 16), A(5.9, .7, 4.6)
PARTS = []


def part(name, f, lo, hi, mat, bones, res=.18, mirror=False, faces=3000):
    PARTS.append(dict(name=name, f=f, lo=lo, hi=hi, mat=mat, bones=bones, res=res, mirror=mirror, faces=faces))


def ready(name, verts, faces, mat, bones, mirror=False):
    PARTS.append(dict(name=name, verts=verts, polys=faces, mat=mat, bones=bones, mirror=mirror))


Z = [22, 25, 29.5, 34, 40, 46, 52, 55.5, 58, 60]
WIDE = [6.2, 8.4, 9.7, 10.3, 10.6, 10.3, 9.9, 9.0, 7.0, 4.4]
DEEP = [4.8, 6.8, 7.9, 8.5, 8.8, 8.2, 7.2, 6.0, 4.8, 3.8]
MIDDLE = [.6, .9, .8, -.1, -.9, -.8, -.2, .3, .5, .6]
def torso(p, grow=0.):
    x, y, z = p.T
    a, b = np.interp(z, Z, WIDE) + grow, np.interp(z, Z, DEEP) + grow
    q = y - np.interp(z, Z, MIDDLE)
    k0, k1 = np.hypot(x / a, q / b), np.hypot(x / a**2, q / b**2)
    d = k0 * (k0 - 1) / np.maximum(k1, 1e-5)
    return smax(smax(d, z - 59.5 - grow, 1.4), 23 - z - grow, 1.6)


def on_body(deg, z, grow=.8):
    a = np.radians(deg); return A(np.sin(a) * (np.interp(z, Z, WIDE) + grow), np.interp(z, Z, MIDDLE) - np.cos(a) * (np.interp(z, Z, DEEP) + grow), z)


def limb(p, side):
    q = p.copy(); q[:, 0] = np.abs(q[:, 0]) if side is None else q[:, 0] * side
    return q


UP_ARM, LOW_ARM = unit(ELBOW - SHOULDER), unit(WRIST - ELBOW)
CUFF = ELBOW + LOW_ARM * 7.0
ARM_UP = unit(np.cross(UP_ARM, A(0, 1, 0)) * A(-1, -1, -1)); ARM_UP = ARM_UP if ARM_UP[2] > 0 else -ARM_UP
FRONT = A(0, -1, 0)


def on_arm(t, deg, r):
    c = SHOULDER + (ELBOW - SHOULDER) * t if t <= 1 else ELBOW + LOW_ARM * (t - 1) * 10
    a = np.radians(deg)
    return c + (FRONT * np.cos(a) + ARM_UP * np.sin(a)) * r


def grow(v):
    t = step(v[:, 2], 60, 66); c = A(0, .8, 62)
    return c + (v - c) * (1 + .17 * t)[:, None] + A(0, 0, .6) * t[:, None]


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
