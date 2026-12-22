from math import cos, pi, sin

from forms import Part
from seats import foam


def stitches(part, color, points):
    for a, b in zip(points, points[1:]):
        x, y, z = (b[i] - a[i] for i in range(3))
        size = (x * x + y * y) ** .5 or 1
        u, v = -y / size * .3, x / size * .3
        end = a[0] + x * .6, a[1] + y * .6, a[2] + z * .6
        part.face(color, (a[0] - u, a[1] - v, a[2]), (end[0] - u, end[1] - v, end[2]), (end[0] + u, end[1] + v, end[2]), (a[0] + u, a[1] + v, a[2]))


def pouf():
    for i, (x, y) in enumerate(((-11, -7), (9, -10), (12, 8), (-6, 11))):
        yield foam(f'foam-{i}', x, y, 2, 9)

    hide = Part('hide')
    hide.disk(0, 0, [
        (0, 23, 0x5b2430), (9, 26, 0x9c3f2c), (16, 25.4, 0xcf5a30), (19, 23, 0xee7638), (20.6, 19, 0xf98b45), (21, 0.5, 0xf78040),
    ], 28)
    stitches(hide, 0xffce8c, [(22.4 * cos(a * pi / 24), 22.4 * sin(a * pi / 24), 19.7) for a in range(49)])
    buttons = [(0, -15), (0, 0), (0, 15), (-15, 0), (15, 0), (-7.5, -7.5), (7.5, -7.5), (-7.5, 7.5), (7.5, 7.5)]
    for x, y in buttons:
        for u, v in ((7.5, 7.5), (7.5, -7.5)):
            for end in (-1, 1):
                a, b = x + u * .5 * end, y + v * .5 * end
                if a * a + b * b > 340:
                    continue
                w = .7 if v > 0 else -.7
                hide.face(0xb9482c, (x - w, y + .7, 21.2), (a, b, 21.2), (x + w, y - .7, 21.2))
        hide.face(0xffb067, (x - 3.6, y - 1.4, 21.15), (x - .8, y - 4.8, 21.15), (x - .3, y - 3.4, 21.15), (x - 2.2, y - 1, 21.15))
        hide.disk(x, y, [(21, 1.4, 0x8a3428), (21.8, .9, 0xffc27a)], 8)
    yield hide


def beanbag():
    for i, (x, y) in enumerate(((-10, 2), (8, 4), (0, 14), (3, -9))):
        yield foam(f'foam-{i}', x, y, 2, 9)

    shell = Part('hide')
    shell.pad(0, 0, 50, 50, 17, [(0, 2, 0x143b4b), (8, 0, 0x1f5d68), (11, 1, 0x2a7078), (12, 4, 0x2a7078)])
    yield shell

    seat = Part('seat')
    seat.disk(0, 6, [(10, 19, 0x1f5d68), (15, 19, 0x2f8087), (17, 17.4, 0x429a99), (17.8, 14, 0x55aba4), (17.9, .5, 0x4da39e)], 24)
    seat.face(0x7cc8b9, (-12, 13, 18), (-9, 1, 18), (-5, -4, 18), (-7, 3, 18), (-9, 14, 18))
    seat.face(0x368a8d, (2, 15, 18), (11, 9, 18), (13, 11, 18), (5, 17.5, 18))
    stitches(seat, 0xb6e3cb, [(17 * cos(a * pi / 16), 6 + 17 * sin(a * pi / 16), 17.6) for a in range(17)])
    yield seat

    rings = [(8, 0, 0x1f5d68), (24, 0, 0x34868b), (27, .9, 0x55aba4), (28, 2.8, 0x74c3b4), (28.4, 4.6, 0x67b9ad)]
    back = Part('back')
    back.pad(0, -19, 48, 13, 4, rings, lambda x, y, z: (x, y + x * x * .004, z))
    back.face(0x9ad9c4, (-17, -21, 28.6), (4, -23, 28.6), (3, -21.8, 28.6), (-16, -19.6, 28.6))
    yield back
    for side, name in ((-1, 'l'), (1, 'r')):
        arm = Part(f'arm-{name}')
        arm.pad(side * 20, -3, 11, 33, 4, [(z - 2, inset, tone) for z, inset, tone in rings])
        arm.face(0x9ad9c4, (side * 20 - 2.4, -13, 26.6), (side * 20 - 1, -13, 26.6), (side * 20 - .6, 5, 26.6), (side * 20 - 2, 6, 26.6))
        stitches(arm, 0xb6e3cb, [(side * 20 + 3.6, -14 + j * 2, 26.2) for j in range(12)])
        yield arm
