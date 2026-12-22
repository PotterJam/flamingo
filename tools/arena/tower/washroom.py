from math import cos, pi, sin

from forms import Part


def ring(x, y, w, h, z, square=2, steps=24):
    def reach(t):
        return (1 if t > 0 else -1) * abs(t) ** (2 / square)
    angles = [2 * pi * (i + .5) / steps for i in range(steps)]
    return [(x + w / 2 * reach(cos(a)), y + h / 2 * reach(sin(a)), z) for a in angles]


def basin():
    vanity = Part('frame')
    vanity.pad(0, -2, 56, 29, 1, [(0, 0, 0x27304a), (16, 0, 0x4a6480), (16.2, 1, 0x33435f)])
    yield vanity

    sink = Part('basin')
    sink.loft([
        (0x9c8791, ring(0, 0, 62, 36, 16, 9)), (0x9c8791, ring(0, 0, 62, 36, 21.4, 9)), (0xffeed6, ring(0, 0, 61, 35, 22, 9)),
        (0xe9d5c5, ring(0, 2, 47, 26, 22, 3)), (0xc9c5cf, ring(0, 2, 46, 25, 23.4, 3)), (0xfffaf0, ring(0, 2, 43, 22, 23.6, 3)),
        (0xc3cedd, ring(0, 2.5, 37, 17, 21, 2.6)), (0xe4edf4, ring(0, 3, 27, 11, 20.4, 2.4)),
    ])
    sink.face(0xf4f8fb, (-13, 8.6, 21.2), (0, 10.4, 21.2), (11, 9.4, 21.2), (0, 9, 21))
    sink.face(0xfffaf0, (-29, 16.4, 22.1), (-10, 16.4, 22.1), (-12, 15.4, 22.1), (-29, 15, 22.1))
    sink.disk(0, 4, [(20.4, 2.4, 0x7d8ba2), (20.8, 1.6, 0x25283d)], 10)
    yield sink

    tap = Part('tap')
    tap.disk(0, -12.5, [(22, 4, 0x4c5870), (24, 3.6, 0x8d9db4), (31, 2.6, 0xc7d4e0), (32, 1.4, 0xf0f7fa)], 10)
    tap.pad(0, -6, 3.6, 13, 1.2, [(29, .3, 0x5e6c85), (31.5, 0, 0xa9b8ca), (32.4, .9, 0xe9f2f6)])
    tap.pad(0, -13.5, 9, 2, .6, [(31, 0, 0x5e6c85), (32.8, .2, 0xc7d4e0)])
    yield tap

    soap = Part('soap')
    soap.disk(24, -10, [(22, 4, 0x1f5a4c), (29, 4, 0x3f9473), (30, 3, 0x78c79a), (32, 1.2, 0xc7d4e0)], 10)
    soap.pad(22, -9, 6, 1.8, .4, [(32, 0, 0x8d9db4), (33, .2, 0xe9f2f6)])
    yield soap


def toilet():
    bowl = Part('basin')
    bowl.loft([
        (0x75758f, ring(0, 6, 17, 24, 0)), (0x8f8ea5, ring(0, 6, 20, 28, 6)), (0xc9bfc8, ring(0, 5.5, 28, 32, 14)),
        (0xe9d9ce, ring(0, 5.5, 28, 32, 15)), (0x9fb0c4, ring(0, 6, 19, 22, 15)), (0x7fc0d2, ring(0, 6.5, 17, 19, 14.4)),
        (0x9adfe6, ring(0, 6.5, 16, 18, 14.2)),
    ])
    bowl.face(0xdcf8f4, (-5, 2, 14.4), (-1, 0, 14.4), (-3, 6, 14.4), (-6, 8, 14.4))
    yield bowl

    seat = Part('seat')
    outer, inner = [[ring(0, 5.5 + dy, w, h, z) for w, h, z, dy in rims] for rims in (
        ((29.5, 33.5, 15, 0), (30, 34, 17, 0), (28, 32, 18, 0)), ((20, 23, 18, .5), (18, 21, 15.2, .5)),
    )]
    for color, lower, upper in ((0xb6a6b2, outer[0], outer[1]), (0xfff3df, outer[1], outer[2]),
                                (0xf3e2d2, outer[2], inner[0]), (0x8f9bb4, inner[0], inner[1])):
        for i, p in enumerate(upper):
            seat.face(color, lower[i - 1], lower[i], p, upper[i - 1])
    seat.face(0xffffff, (-13, 2, 18.1), (-11.6, 2, 18.1), (-10, 12, 18.1), (-11.2, 13, 18.1))
    yield seat

    tank = Part('frame')
    tank.pad(0, -16, 28, 11, 2, [(4, 1, 0x8f8ea5), (24, 0, 0xcfc3cb), (24, 1.4, 0xe9d9ce), (17, 1.6, 0x4f5f78), (16.8, 1.8, 0x3a7288)])
    tank.disk(6, -16, [(17, 3, 0xb5493f), (19.5, 3, 0xf07a3f)], 10)
    tank.pad(-4, -16, 13, 1.2, .3, [(19, 0, 0x5e6c85), (20, .1, 0xc7d4e0)])
    yield tank

    lid = Part('lid')
    lid.pad(0, -16, 31, 13, 2.6, [(24.2, .6, 0xb6a6b2), (27, 0, 0xe0d0cb), (28, .8, 0xfff3df), (28.2, 2.2, 0xf6e6d6)])
    lid.pad(0, -16, 11, 4.6, 2, [(28.2, 0, 0x8b98ae), (28.8, .5, 0xd5e0e9)])
    lid.face(0x6d7a92, (-.2, -18, 28.9), (.2, -18, 28.9), (.2, -14, 28.9), (-.2, -14, 28.9))
    yield lid
