from math import cos, sin

from forms import Part


def bend(x, y, z):
    a = x / 128
    return (128 + y) * sin(a), (128 + y) * cos(a) - 125, z


def pillow():
    cushion = Part('pillow')

    def place(x, y, z):
        return 24 + .95 * x - .32 * y, 2 + .32 * x + .95 * y, z - .12 * y

    rim = [(-11, -8), (-4, -7), (6, -7), (10, -8), (9, 1), (11, 8),
           (4, 7), (-2, 7), (-10, 8), (-9, 2)]
    folds = [0xef9339, 0xffbb56, 0xffcf75, 0xdc6b29, 0xea872e,
             0xffbf4b, 0xcb5b26, 0xf29439, 0xffbe51, 0xea8228]
    center = place(-1, -1, 25.6)
    for i, (x, y) in enumerate(rim):
        u, v = rim[i - 1]
        a, b = place(u, v, 23.5), place(x, y, 23.5)
        c, d = place(.84 * u, .82 * v, 25), place(.84 * x, .82 * y, 25)
        cushion.face(0x823c2d, place(u, v, 18), place(x, y, 18), b, a)
        cushion.face(folds[i], a, b, d, c)
        cushion.face(0xff9219 if i % 3 else 0xff9c20, c, d, center)
    cushion.face(0xc65b18, place(-8, -6, 25.2), place(-3, -2, 25.65), place(-7, -4, 25.4))
    cushion.face(0xffd15b, place(8, 5, 25.2), place(2, 2, 25.6), place(6, 5, 25.4))
    return cushion


def terrace():
    frame = Part('plinth')
    for i in range(4):
        x = (i - 1.5) * 19
        frame.pad(x, 0, 19, 32, .8, [(1, 1, 0x492d38), (13, 0, 0x694453)], bend)

        seat = Part(f'seat-{i}')
        seat.pad(x, 5, 19, 21.8, 1.2, [
            (12, .5, 0x654357), (17, 0, 0xaa786d), (18.6, .6, 0xcd8970),
            (19, 2.6, 0xefaa7d), (19.3, 5, 0xffc68e),
        ], bend)
        if i in (0, 1):
            seat.face(0xffcd94, bend(x - 5, 11, 19.4), bend(x + 1, i * 5, 19.4),
                      bend(x + 4, i * 5, 19.4), bend(x - 3, 9, 19.4))
        seat.face(0xefa678, bend(x - 7, -3, 19.2), bend(x - 4, -2, 19.35), bend(x - 5, 2, 19.4))
        yield seat

        back = Part(f'back-{i}')
        back.pad(x * 1.12, -10.5, 21.28, 11, 1, [
            (12, 0, 0x654158), (26, 0, 0xac7667), (28, .7, 0xd59161),
            (28.7, 2.2, 0xf8bc8a), (29, 3.6, 0xffdc99),
        ], bend)
        yield back

    for side in (-1, 1):
        bolster = Part('wing-l' if side < 0 else 'wing-r')
        bolster.pad(38 * side, 4, 3.5, 22, 1, [(11, 0, 0x693c46), (20, 0, 0xaa6e57), (22, .8, 0xffc286)],
                    lambda x, y, z: (x + side * y * .15, y - 3, z - y * .25))
        yield bolster

    yield frame
    yield pillow()


def chair():
    base = Part('swivel')
    base.disk(0, 0, [(0, 6, 0x262339), (12, 4, 0x494158)])
    base.pad(0, -3, 18, 20, 3.3, [
        (10, 1, 0x1f2034), (14, 0, 0x191429), (16, 1, 0x283048), (16.7, 3, 0x3a4558),
    ])
    yield base

    back = Part('headrest')
    back.pad(0, 10, 18, 7, 2, [
        (12, 0, 0x232139), (26, 0, 0x202233), (28, 1, 0x414964), (28.4, 2, 0x56617b),
    ], lambda x, y, z: (x, y - .016 * x * x, z))
    back.face(0xb6ced7, (-7, 11.2, 28.5), (6, 11.6, 28.5), (5, 12, 28.5), (-6, 12, 28.5))
    yield back

    for side in (-1, 1):
        arm = Part('left' if side < 0 else 'right')
        arm.pad(side * 10, 0, 4, 10, 1, [(11, 0, 0x212033), (20, 0, 0x24273e), (21, .9, 0x51536b)])
        yield arm


def foam(name, x, y, z, size):
    lump = Part(name)
    lump.disk(x, y, [(z, size * .8, 0xc98e5c), (z + size * .45, size, 0xf0c078), (z + size * .7, size * .66, 0xffe3a6)], 7)
    return lump
