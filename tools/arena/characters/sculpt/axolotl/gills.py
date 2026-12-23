from base import *

SOAKED, FRESH = 16, 17
LOBES, RINGS, ACROSS = 4, 22, 9

GILLS = {
    'up': ([(4.6, 3.4, 74.8), (6.8, 7.2, 76.4), (9.0, 11.2, 77.8), (12.0, 14.6, 80.2)], 6.4, (.0, -.35, 1)),
    'mid': ([(7.0, 2.4, 72.2), (11.2, 4.4, 72.8), (15.4, 6.2, 73.8), (19.8, 6.8, 76.2)], 6.4, (-.1, -.35, 1)),
    'low': ([(7.4, .2, 69.6), (11.0, -.9, 69.2), (14.8, -1.9, 69.5), (18.8, -1.8, 71.2)], 5.8, (-.05, -.3, 1)),
}


def tooth(t):
    return np.where(t < .84, .3 + .7 * (t / .84) ** .75, 1 - .7 * (t - .84) / .16)


def frond(path, width, face, start=0., stop=1., puff=1.):
    n = LOBES * RINGS; u = np.linspace(start, stop, n + 1); line = spline(path, 200)
    at = lambda v: np.stack([np.interp(v, np.linspace(0, 1, 200), line[:, k]) for k in range(3)], -1)
    c = at(u); T = np.gradient(at(np.clip(u, 0, 1)), axis=0); T /= norm(T)[:, None]
    O = A(face) - T * (T @ A(face))[:, None]; O /= norm(O)[:, None]; S = np.cross(T, O); length = norm(np.diff(line, axis=0)).sum()
    body = np.interp(u, [0, .1, .28, .55, .8, .94, 1], [.2, .42, .85, 1, .8, .45, .05]) * width / 2
    verts, faces, loop = [], [], 2 * ACROSS * 2
    for i in range(n + 1):
        ring = []
        for top in (1, -1):
            row = np.linspace(-1, 1, 2 * ACROSS + 1); row = row[:-1] if top > 0 else row[::-1][:-1]
            for x in row:
                a = abs(x); t = (u[i] * LOBES + (.0 if x > 0 else .42)) % 1; reach = body[i] * (.34 + .66 * tooth(t)) if u[i] > .06 else body[i]
                ahead = (.35 + .65 * tooth(t)) * body[i] * .75 * a ** 1.3 * min(1, (1.02 - u[i]) * 6)
                swell = (1 - a ** 2.2) * .55 * (.35 + .65 * min(1, body[i] / (width / 2)))
                groove = .12 * a * (1 - a) * 4 * np.exp(-((t - .97) / .12) ** 2) + .12 * a * (1 - a) * 4 * np.exp(-((t + .03) / .12) ** 2)
                ring.append(c[i] + S[i] * x * reach * puff + T[i] * ahead + O[i] * (top * max(.05, swell - groove) * (1 if top > 0 else .6) * puff - .1 * reach * a * a))
        verts += ring
    for i in range(n):
        for j in range(loop): k = (j + 1) % loop; faces.append((i*loop+j, i*loop+k, (i+1)*loop+k, (i+1)*loop+j))
    for r, flip in ((0, False), (n, True)):
        verts.append(np.mean(verts[r*loop:(r+1)*loop], 0)); t = len(verts) - 1
        faces += [((r*loop+j, r*loop+(j+1) % loop, t) if flip else (r*loop+(j+1) % loop, r*loop+j, t)) for j in range(loop)]
    return np.array(verts, np.float32), faces


def rib(path, face, start=.02, stop=.93):
    line = spline(path, 60); n = len(line); lo, hi = int(start * n), int(stop * n); c = line[lo:hi]; T = np.gradient(c, axis=0); T /= norm(T)[:, None]
    O = A(face) - T * (T @ A(face))[:, None]; O /= norm(O)[:, None]; S = np.cross(T, O); verts, faces = [], []
    for i in range(len(c)):
        u = i / (len(c) - 1); r = np.interp(u, [0, .15, 1], [.34, .36, .1])
        for a in range(8): verts.append(c[i] + O[i] * (.5 + .34 * np.sin(a * np.pi / 4)) + S[i] * r * np.cos(a * np.pi / 4))
    for i in range(len(c) - 1):
        for a in range(8): b = (a + 1) % 8; faces.append((i*8+a, i*8+b, i*8+8+b, i*8+8+a))
    faces.append(tuple(reversed(range(8)))); faces.append(tuple((len(c) - 1) * 8 + a for a in range(8)))
    return np.array(verts, np.float32), faces


for name, (path, width, face) in GILLS.items():
    bones = ['head', f'gill{name}1', f'gill{name}2']
    ready(f'Gill {name}', *frond(path, width, face), GILL, bones, True)
    ready(f'Rib {name}', *rib(path, face), RIB, bones, True)

path, width, face = GILLS['mid']; bones = ['gillmid1', 'gillmid2', 'head']
ready('Grave gill stump', *frond(path, width, face, 0, .4), GILL, bones)
ready('Grave gill torn', *frond(path, width * .9, face, .3, .47, 1.1), SOAKED, bones)
path, width, face = GILLS['up']; bones = ['gillup1', 'gillup2', 'head']
ready('Wound gill soaked', *frond(path, width, face, .58, 1, 1.06), SOAKED, bones)
