from math import cos, pi, sin

from desks import notes, oak, table
from forms import Part
from screens import LIT


def drafting():
    yield from table(60, 34, oak)
    plan = Part('blueprint')
    plan.pad(-6, 0, 38, 25, .2, [(20.1, 0, 0x1d3f74), (20.5, 0, 0x2f66ad)])

    def line(color, x, y, u, v):
        w = .3
        plan.face(color, (x - (w if x == u else 0), y - (w if y == v else 0), 20.6), (u + (w if x == u else 0), y - (w if y == v else 0), 20.6),
                  (u + (w if x == u else 0), v + (w if y == v else 0), 20.6), (x - (w if x == u else 0), v + (w if y == v else 0), 20.6))

    for x, y, u, v in ((-22, -9, -5, -9), (-22, 9, -5, 9), (-22, -9, -22, 9), (-5, -9, -5, 9), (-22, 1, -12, 1), (-12, -9, -12, 1),
                       (-1, -9, 9, -9), (-1, -1, 9, -1), (-1, -9, -1, -1), (9, -9, 9, -1), (4, -9, 4, -5)):
        line(0xa8d3f2, x, y, u, v)
    for x, y in ((-24, -11.4), (12, -11.4), (-24, 11.4)):
        plan.face(0xffe3a6, (x - 2, y - 1, 20.7), (x + 2, y - 1.6, 20.7), (x + 2, y + 1, 20.7), (x - 2, y + 1.6, 20.7))
    yield plan

    square = Part('square')
    a, b, c = (4, 11), (15, 11), (15, -2)
    p, q, r = (9.4, 9), (13, 9), (13, 4.7)
    for u, v, s, t in ((a, b, q, p), (b, c, r, q), (c, a, p, r)):
        square.face(0xffb93f, *[(*k, 21.6) for k in (u, v, s, t)])
        square.face(0xb5742c, (*u, 20.6), (*v, 20.6), (*v, 21.6), (*u, 21.6))
    yield square

    ruler = Part('ruler')
    ruler.pad(-6, 14.4, 38, 3, .3, [(20.1, 0, 0x5e6c85), (21, .1, 0xc7d4e0)])
    for i in range(17):
        ruler.face(0x46536b, (-23 + i * 2.1, 13.2, 21.1), (-22.6 + i * 2.1, 13.2, 21.1), (-22.6 + i * 2.1, 14.6 if i % 4 else 15.4, 21.1), (-23 + i * 2.1, 14.6 if i % 4 else 15.4, 21.1))
    yield ruler

    compass = Part('compass')
    for x, y in ((-25, 2), (-14, 1)):
        u, v = -18, -13
        compass.face(0xc7d4e0, (u - .8, v, 23.5), (u + .8, v, 23.5), (x + .3, y, 21), (x - .3, y, 21))
        compass.face(0x5e6c85, (u - 1.1, v, 23), (u - .8, v, 23.5), (x - .3, y, 21), (x - .6, y, 20.8))
    compass.disk(-18, -13.4, [(21, 1.8, 0x5e6c85), (24, 1.6, 0xe9f2f6)], 9)
    yield compass

    pencils = Part('pencils')
    pencils.disk(21, -8, [(20.1, 5.2, 0x452432), (28, 5.8, 0x7d4338), (28.4, 5.6, 0xc9824d), (28.4, 4.6, 0xa9603f), (23, 4.4, 0x2c1b27)], 14)
    for i, tone in enumerate((0xe8503a, 0xffc45c, 0x3f8fb8, 0x5fb36a, 0xf08a4a, 0xf4f0e2)):
        a = i * 1.05
        x, y = 21 + 2.4 * cos(a), -8 + 2.4 * sin(a)
        u, v = 21 + 5.2 * cos(a + .3), -8 + 5.2 * sin(a + .3)
        for o, color in ((-.7, tone), (.1, 0xfff0cf if i % 2 else tone)):
            pencils.face(color, (x + o, y, 25), (x + o + .8, y, 25), (u + o + .8, v, 33), (u + o, v, 33))
    yield pencils
    yield notes(22, 6)


def bookcase():
    shelf = Part('frame')
    shelf.pad(0, 0, 88, 24, .6, [(0, 0, 0x44252f), (34, 0, 0x7a4234), (35, .5, 0xd58f55), (35, 2.2, 0xc07a48), (23, 2.4, 0x271a28)])
    for x in (-14.4, 14.4):
        shelf.pad(x, 0, 2, 19.4, .2, [(23, 0, 0x5d3331), (34.8, .2, 0xc98248)])
    yield shelf

    colors = (0xb93f36, 0xe8623f, 0xf0a03f, 0x3d8c86, 0x2f6d74, 0xf6e3c4, 0x35507c, 0xd9803c)
    order = (1, 2, 0, 2, 3, 4, 3, 5, 0, 1, 7, 5, 0, 5, 6, 2, 4, 3, 6, 7)
    x = -41.5
    for i, paint in enumerate(order):
        if i in (7, 14):
            x = -13 if i == 7 else 15.8
        thick = 3 + (i * 7 % 5) * .35
        deep = 17 - i * 5 % 4 * 1.3
        height = 33 - i * 3 % 4 * .9
        tone = colors[paint]
        dark = sum(int((tone >> s & 255) * .55) << s for s in (16, 8, 0))
        light = sum(min(255, int((tone >> s & 255) * 1.12) + 14) << s for s in (16, 8, 0))
        book = Part(f'book-{i}')
        middle = x + thick / 2
        front = 9 - deep / 2
        book.pad(middle, front, thick, deep, .3, [(23, 0, dark), (height, 0, tone), (height + .3, .15, light)])
        book.face(0xfff0cf, (middle - thick / 2 + .7, front - deep / 2 + .3, height + .4), (middle + thick / 2 - .7, front - deep / 2 + .3, height + .4),
                  (middle + thick / 2 - .7, front + deep / 2 - 2.6, height + .4), (middle - thick / 2 + .7, front + deep / 2 - 2.6, height + .4))
        yield book
        x += thick + .35


def copier():
    body = Part('frame')
    body.pad(0, 0, 34, 38, 2, [(0, .6, 0x2b2c42), (4, 0, 0x7f7888), (22, 0, 0xb9adac), (24, .8, 0xe0d4c8)])
    body.pad(0, -4, 27, 25, .6, [(24, 0, 0x2b2c42), (25, .3, 0x343a52), (25.2, 1.2, 0x1c3350)])
    body.face(0x4c86a8, (-9, -14, 25.3), (-4, -14, 25.3), (4, 6, 25.3), (-1, 6, 25.3))
    yield body

    lid = Part('lid')
    lid.pad(0, -5, 35, 29, 2, [(25.4, 0, 0x8e858f), (29, 0, 0xd8ccc2), (30, .8, 0xf6ead9), (30.2, 2.4, 0xece0d2)])
    lid.pad(-12.6, -5, 8, 25, 1.4, [(30, 0, 0x9d939a), (34, .2, 0xe6dace), (34.6, 1, 0xfff6e6)])
    lid.pad(3, -6, 19, 21, .6, [(30, 0, 0x25283d), (32, .4, 0x3a4055), (32, 1.4, 0x25283d)])
    lid.pad(14.6, -5, 4.6, 7, .6, [(30, 0, 0x25283d), (33, .3, 0x46506a)])
    yield lid

    paper = Part('paper')
    for i in range(3):
        paper.pad(3 + i * .25, -6.4 + i * .2, 13.4, 18.4, .2, [(32.1 + i * .7, 0, 0xb9b4bf), (32.7 + i * .7, 0, 0xfffaf0 if i == 2 else 0xe3dcdc)])
    for y in range(6):
        paper.face(0xb7bccb, (-1.6, -12.6 + y * 2.2, 34.3), (8 - y % 3 * 1.7, -12.6 + y * 2.2, 34.3), (8 - y % 3 * 1.7, -12 + y * 2.2, 34.3), (-1.6, -12 + y * 2.2, 34.3))
    yield paper

    panel = Part('panel')
    panel.pad(7.4, 13.4, 19, 8.4, 1, [(24, 0, 0x25283d), (28, .1, 0x4a536d), (28.6, .7, 0x343a52)])
    for tone, x, y, w, h in ((0x2f9bee, 3, 13.4, 7.4, 5), (0x8fe3f6, 2.2, 12.4, 4.4, 1)):
        z = 28.8 if h > 1 else 28.9
        panel.face(tone | LIT, (x - w / 2, y - h / 2, z), (x + w / 2, y - h / 2, z), (x + w / 2, y + h / 2, z), (x - w / 2, y + h / 2, z))
    for i in range(6):
        panel.disk(9.4 + i % 3 * 2.4, 12 + i // 3 * 2.6, [(28.6, .9, 0x25283d), (29.2, .7, 0xff7a52 if i == 5 else 0xc7d4e0)], 7)
    yield panel

    tray = Part('tray')
    tray.pad(-9, 15.6, 12, 7, .6, [(20, 0, 0x25283d), (24.4, 0, 0x3a4055), (24.4, .8, 0x343a52)])
    tray.pad(-9, 15.4, 9, 5, .2, [(24.4, 0, 0xb9b4bf), (25, 0, 0xfffaf0)])
    yield tray


def aquarium():
    tank = Part('tank')
    tank.pad(0, 0, 84, 30, 1.4, [(0, 0, 0x1b2440), (4, 0, 0x33476a), (30, .3, 0x2f7f9c), (32, .3, 0x9fe6ee), (32, 1.5, 0x5cc6d6), (31, 1.7, 0x1f7f97)])
    for i in range(9):
        x, y = -30 + i * 8, (-9, 3, 9, -4, 7, -10, 1, 10, -6)[i]
        tank.face((0x57d3d6 if i % 2 else 0x379fb4) | LIT, (x - 5, y, 31.2), (x, y - 1.3, 31.2), (x + 7, y - .4, 31.2), (x + 1, y + .5, 31.2))
    yield tank

    reef = Part('reef')
    for x, y, r, tone, light in ((-29, 1, 8, 0x4c4d74, 0x7d78a0), (-24, -5, 6, 0x5b4f7c, 0x8d83b0), (-34, -5, 5, 0x8a4f6d, 0xc07a8c), (-23, 6, 5, 0x3b6a72, 0x64a19c)):
        reef.disk(x, y, [(31, r, tone), (32.4, r * .7, light)], 9)
    for x, y, r, tone, light in ((-29, 0, 6, 0xc93f6a, 0xff8f93), (-34, -6, 3.6, 0xe0703f, 0xffc07a), (-22.5, 6, 3.8, 0xa458a8, 0xe6a0dc)):
        for i in range(11):
            a = 2 * pi * i / 11
            tip = x + r * cos(a), y + r * sin(a), 33.4
            reef.face(light if i % 2 else tone, (x, y, 34.4), (x + r * .5 * cos(a - .26), y + r * .5 * sin(a - .26), 34), tip, (x + r * .5 * cos(a + .26), y + r * .5 * sin(a + .26), 34))
        reef.disk(x, y, [(34, r * .22, tone), (35, r * .16, 0xffe3a6)], 7)
    yield reef

    for i, (x, y, a) in enumerate(((-9, 1, .3), (-1, -7, -.2), (6, 6, .5), (14, -3, .1), (21, 7, -.4), (28, -6, .2), (33, 3, -.1))):
        fish = Part(f'fish-{i}')
        body, light = ((0x2f5fd0, 0x6fb0ff), (0xffa92f, 0xffe27a))[i % 3 == 0]

        def turn(u, v, z=33):
            return x + u * cos(a) - v * sin(a), y + u * sin(a) + v * cos(a), z

        fish.face(body, turn(3.4, 0), turn(1, 1.5), turn(-2, .5), turn(-2, -.5), turn(1, -1.5))
        fish.face(light, turn(3, 0, 33.2), turn(.6, .4, 33.2), turn(-1.8, 0, 33.2), turn(.6, -.6, 33.2))
        fish.face(0xffd24f, turn(-1.8, 0), turn(-4, 1.5), turn(-3.4, 0), turn(-4, -1.5))
        yield fish
