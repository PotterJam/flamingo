from math import cos, sin

from forms import Part


def palm():
    pot = Part('planter')
    pot.disk(0, 0, [(0, 11, 0x814739), (11, 15, 0xcf9164), (13, 14, 0xffdfab),
                    (13, 12, 0xffc990), (11, 11, 0x503239)], 20)
    pot.disk(0, 0, [(11, 3, 0x7b5437), (22, 2, 0x9b8037)])
    yield pot

    for i, angle in enumerate((.18, 1.02, 2.02, 2.97, 3.76, 4.97, 5.6)):
        leaf = Part(f'frond-{i}')
        length = (21, 21, 21, 20, 23, 21, 18)[i]

        def point(r, s, drop=0):
            x = length * r
            y = s + (4 if i % 2 else -3) * r * r
            z = 21 + (11 + i % 3 * 2) * sin(r * 3.1) - drop
            return x * cos(angle) - y * sin(angle), x * sin(angle) + y * cos(angle), z

        for j in range(6):
            r = j * .14
            a, b = point(r, 0), point(r + .14, 0)
            span = 1.3 + 3.7 * sin(r * 4)
            for side in (-1, 1):
                edge = point(r + .21, side * span, 3)
                tip = point(r + .34, side * span * .96, 6 + j % 2)
                tone = (0x29563e, 0x57842e, 0x9ebb39, 0xc3d842, 0x95ba34, 0x60994a)[j]
                leaf.face(tone if side < 0 else 0x397835, a, b, tip)
                leaf.face(0x678428 if side < 0 else 0x17402f, a, tip, edge)
            leaf.face(0xe1ce5c, a, point(r, .55, -.15), b)
        yield leaf
