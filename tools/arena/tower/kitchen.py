from math import cos, pi, sin

from desks import oak, table
from forms import Part

white = 0x9a8790, 0xdccbc4, 0xfff6e6
coffee = 0x7a4128, 0xd9a066


def cup(name, x, y, z, glaze=white, drink=coffee, saucer=True, side=1):
    part = Part(name)
    shade, light, rim = glaze
    if saucer:
        part.disk(x, y, [(z, 5, shade), (z + .9, 6.8, light), (z + 1, 5.6, rim), (z + .9, 4.6, light)], 14)
    part.disk(x, y, [(z + .9, 2.6, shade), (z + 5, 4.5, light), (z + 5.4, 4.4, rim), (z + 5.4, 3.7, rim), (z + 4.6, 3.6, drink[0])], 14)
    for i in range(5):
        a = i * 1.256 + .5
        part.face(drink[1], (x, y, z + 4.8), (x + 2.6 * cos(a), y + 2.6 * sin(a), z + 4.8), (x + 1.6 * cos(a + .7), y + 1.6 * sin(a + .7), z + 4.8))
    part.pad(x + side * 5.4, y, 3, 2.2, .5, [(z + 2, 0, shade), (z + 4.4, .2, light)])
    return part


def espresso():
    body = Part('frame')
    body.pad(0, -8, 34, 26, 3, [(0, .5, 0x30283c), (3, 0, 0x8d7468), (28, 0, 0xc9ab8d), (30.4, .9, 0xf0d9b8), (31, 3, 0xffefd2)])
    for i in range(3):
        body.pad(8, -17 + i * 2.2, 12, 1, .3, [(31, 0, 0x5b4a4e), (31.2, 0, 0x5b4a4e)])
    for x, tone in ((5, 0xc7d4e0), (11, 0xe85c43)):
        body.disk(x, -1, [(30.4, 2.4, 0x55586c), (32.4, 2.1, tone), (32.6, 1, 0xfff6e6)], 10)
    body.face(0xfffaf0, (-15.6, 2.2, 31.1), (14, 2.2, 31.1), (13, 1.4, 31.1), (-15, 1.4, 31.1))
    yield body

    tray = Part('tray')
    tray.pad(0, 12, 31, 18, 2, [(0, .5, 0x30283c), (8, 0, 0x8b98ae), (9, .7, 0xd5e0e9), (9, 2, 0x343a52)])
    for i in range(8):
        tray.pad(-11 + i * 3.15, 13, 1.5, 12, .3, [(9, 0, 0x8b98ae), (9.8, .2, 0xc7d4e0)])
    yield tray

    hopper = Part('hopper')
    hopper.disk(-8, -11, [(30, 6.4, 0x55586c), (38, 8, 0x8b98ae), (39, 7.8, 0xe9f2f6), (39, 6.8, 0xc7d4e0), (35, 6.2, 0x3a2028)], 16)
    for i in range(13):
        a, r = i * 2.4, 1.55 * i ** .5
        x, y = -8 + r * cos(a), -11 + r * sin(a)
        hopper.disk(x, y, [(35, 1.1, 0x54302b), (36, .7, 0x9b6240 if i % 3 else 0xc08455)], 6)
    yield hopper

    head = Part('head')
    head.disk(0, 6, [(17, 3.4, 0x25283d), (22, 4, 0x55586c), (25, 4, 0xc7d4e0), (25.4, 2.6, 0xe9f2f6)], 12)
    head.pad(0, 11, 2.6, 9, .8, [(20, 0, 0x25283d), (22, .3, 0x4d3035), (22.6, .8, 0x8d5a45)])
    yield head

    wand = Part('wand')
    wand.pad(16.4, 6, 1.8, 15, .6, [(18, 0, 0x55586c), (20, .1, 0xc7d4e0), (20.4, .5, 0xe9f2f6)])
    wand.disk(16.4, 13, [(16, 1.2, 0x25283d), (20.6, 1.6, 0x3a4055)], 8)
    yield wand

    yield cup('cup', -8.5, 14, 9.8, (0x8a2f2f, 0xe04f3b, 0xff8a63), saucer=False, side=-1)


def coffee_station():
    yield from table(60, 34, oak)
    tray = Part('tray')
    tray.pad(0, 0, 47, 27, 1.4, [(20.1, 0, 0x5a3130), (24, 0, 0x8d5038), (24.4, .4, 0xc9824d), (24.4, 1.6, 0xc9824d), (21, 1.8, 0x3d2630)])
    tray.pad(3.4, 0, 1, 23.6, .2, [(21, 0, 0x8d5038), (23.4, 0, 0xb87345)])
    yield tray

    for i, (x, y) in enumerate(((-16, -6), (-4.5, -6), (-16, 6), (-4.5, 6))):
        yield cup(f'cup-{i}', x, y, 21, saucer=False, drink=(0xcfc0bd, 0xefe4da))
    for name, x, tones in (('tea', 8.6, (0x255c50, 0x3f8f77, 0x78bf9c)), ('cocoa', 16.6, (0x8a2f2f, 0xd84e3a, 0xff8a63))):
        dark, tone, light = tones
        tin = Part(name)
        tin.pad(x, -6, 7, 10, .8, [(21, 0, dark), (29, 0, tone), (29.6, .4, light), (29.6, 1.1, tone)])
        tin.pad(x, -6, 4.6, 1.8, .4, [(29.6, 0, 0xb5803e), (30, .2, 0xffd486)])
        yield tin
        box = Part(f'{name}-sticks')
        box.pad(x, 6, 7, 10, .8, [(21, 0, dark), (26, 0, tone), (26, .6, light), (23, .8, dark)])
        for j in range(5):
            box.pad(x - 2.2 + j * 1.1, 6, .8, 8, .2, [(23, 0, 0xb98a5c), (27 + j % 2, .1, 0xffe3b0 if j % 2 else 0xe8c491)])
        yield box
