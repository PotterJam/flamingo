from math import cos, pi, sin

from forms import Part
from kitchen import cup

timber = 0x4d2a33, 0x8a4c35, 0xe39a58, 0xc67a45, 0xdd9557
cream = 0x5d4a58, 0xa88f8d, 0xfff3dc, 0xe2cfbf, 0xf1e1cf


def pedestal(paint, streaks=True):
    under, side, rim, face, light = paint
    stand = Part('frame')
    stand.disk(0, 0, [(0, 15, 0x25233a), (2, 14, 0x4b4660), (3, 4.5, 0x5a3a45), (17, 3.6, 0x5a3a45)], 16)
    yield stand

    top = Part('worktop')
    top.disk(0, 0, [(16, 28.4, under), (17, 30, side), (19, 30, side), (19.8, 29.2, rim), (20, 27.8, face)], 32)
    for y, a, b in ((-22, -9, 7), (-16, -20, -6), (-9, 5, 23), (15, -21, -9), (21, -8, 13), (24, -3, 8)) if streaks else ():
        top.face(light, (a, y, 20.1), (a + 4, y - .9, 20.1), (b, y - .4, 20.1), (b - 3, y + .8, 20.1))
    yield top


def crack():
    split = Part('crack')
    path = (29, 9), (21, 5), (17, 9), (9, 5), (5, 9)
    for (x, y), (u, v) in zip(path, path[1:]):
        split.face(0x33202e, (x, y + .7, 20.3), (x, y - .7, 20.3), (u, v - .4, 20.3), (u, v + .4, 20.3))
    split.face(0x33202e, (21, 5.4, 20.3), (22, 4.8, 20.3), (17, -3, 20.3))
    return split


def coffee_table():
    yield from pedestal(timber)
    yield crack()

    book = Part('book')

    def turn(x, y, z):
        return -13 + .97 * x - .24 * y, -7 + .24 * x + .97 * y, z

    book.pad(0, 0, 17, 25, .6, [(20.1, 0, 0x7c2430), (20.7, 0, 0xb23a35)], turn)
    book.pad(.5, 0, 15.4, 23.6, .3, [(20.7, 0, 0xcbb49a), (23.6, 0, 0xfff0cf)], turn)
    book.pad(0, 0, 17, 25, .6, [(23.6, 0, 0x8f2c33), (24.4, .2, 0xe8503a)], turn)
    book.disk(*turn(1.4, -4.4, 0)[:2], [(24.4, 4.6, 0xffc45c), (24.6, 4.4, 0xffc45c)], 14)
    book.face(0x7c2430, turn(-8.3, -12.3, 24.6), turn(-6.6, -12.3, 24.6), turn(-6.6, 12.3, 24.6), turn(-8.3, 12.3, 24.6))
    for y, a, b, tone in ((3, -5, 4, 0xffe3b8), (5, -1, 8, 0xffb67a), (7.4, -6, 6, 0xffe3b8), (9.6, -3, 8, 0x35507c), (11, -6, 4, 0x35507c)):
        book.face(tone, turn(a, y, 24.7), turn(a + 2, y - .9, 24.7), turn(b - 2, y - .7, 24.7), turn(b, y + .3, 24.7), turn(b - 3, y + .8, 24.7))
    yield book

    yield cup('latte', 18, 8, 20.1)


def lunch_table():
    yield from pedestal(cream)
    yield crack()

    salad = Part('salad')
    salad.disk(-7, 3, [
        (20.1, 9, 0x8c97ad), (24, 15.6, 0xd5dbe4), (25, 16, 0xfffaf0), (25, 14.4, 0xfffaf0), (22.6, 13, 0x355c33),
    ], 24)
    for i in range(16):
        a, r = i * 2.4, 2.9 * i ** .5
        x, y = -7 + r * cos(a), 3 + r * sin(a)
        size = 4.2 - i % 3 * .5
        salad.face((0x5c9a3c, 0x7fbd45, 0x3f7f39)[i % 3], *[
            (x + size * (1.1 if j % 2 else .7) * cos(b), y + size * (1.1 if j % 2 else .7) * sin(b), 24.2 + i % 4 * .3)
            for j, b in enumerate(a + k * pi / 4 for k in range(8))
        ])
    for i, tone in enumerate((0xf4623f, 0xffc04d, 0xffe9e0, 0xf4623f, 0xffe9e0, 0xffa53f, 0xf4623f, 0xffc04d, 0xffe9e0)):
        a, r = i * 2.4 + .9, 2.8 * i ** .5
        x, y = -7 + r * cos(a), 3 + r * sin(a)
        salad.disk(x, y, [(24.6, 2.1, 0xc94a55 if tone == 0xffe9e0 else 0xc4502f), (26, 1.7, tone)], 9)
    yield salad

    juice = Part('juice')
    juice.disk(14.5, -13, [(20.1, 4.4, 0xc46a22), (30, 5.6, 0xef8f2e), (30.6, 5.5, 0xffe6b0), (30.6, 4.8, 0xffb53c), (29.6, 4.7, 0xff9d2d)], 16)
    for u, v in ((-1.4, -1), (1.2, .8)):
        juice.pad(14.5 + u, -13 + v, 2.6, 2.6, .4, [(29.6, 0, 0xffc45c), (30.4, .3, 0xffe9a8)])
    yield juice

    sticks = Part('chopsticks')
    for x in (17, 20):
        sticks.pad(x, 9, 1.3, 21, .3, [(21, 0, 0x25233a), (22, .2, 0x4b4660)])
        sticks.pad(x, 17, 1.4, 5, .3, [(21.1, 0, 0x8a4c35), (22.2, .2, 0xd98c53)])
    sticks.pad(18.5, 1, 7, 2.4, .6, [(20.1, 0, 0x5d4a58), (21.2, .2, 0xa88f8d)])
    yield sticks


def chess_table():
    yield from pedestal(timber)
    yield crack()

    board = Part('board')
    board.pad(0, 0, 38, 38, .8, [(20.1, 0, 0x452432), (22, 0, 0x7d4338), (22.4, .5, 0xa9603f), (22.4, 2, 0x2f6157)])
    for i in range(64):
        x, y = i % 8 * 4.2 - 16.8, i // 8 * 4.2 - 16.8
        if (i + i // 8) % 2 == 0:
            board.face(0xf5d9a4, (x, y, 22.5), (x + 4.2, y, 22.5), (x + 4.2, y + 4.2, 22.5), (x, y + 4.2, 22.5))
    yield board

    for side, tones in (('dark', (0x15172a, 0x2c2f49, 0x6b7397)), ('light', (0x9b7a68, 0xead2ae, 0xfffaf0))):
        flip = -1 if side == 'dark' else 1
        for i, (column, row, tall) in enumerate((
            (0, 3, 1), (1, 3, 1), (3, 3, 2), (4, 3, 2), (5, 3, 1), (7, 3, 1), (0, 2, 0), (2, 1, 0), (3, 2, 0), (6, 2, 0), (7, 1, 0),
        )):
            piece = Part(f'{side}-{i}')
            x, y = column * 4.2 - 14.7, flip * (row * 4.2 + 2.1)
            size = 1.5 + tall * .12
            piece.disk(x, y, [(22.5, size, tones[0]), (23.6, size, tones[1]), (24, .8, tones[0]),
                              (25.4 + tall * 1.8, .7 + tall * .2, tones[1]), (26.4 + tall * 1.8, .4, tones[2])], 8)
            yield piece
