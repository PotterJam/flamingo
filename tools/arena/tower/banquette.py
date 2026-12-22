from math import cos, sin

from forms import Part
from seats import foam


def curve(x, y, z):
    a = x / 125
    return (125 - y) * sin(a), 122 - (125 - y) * cos(a), z


def banquette():
    frame = Part('plinth')
    for i in range(4):
        x = (i - 1.5) * 18.6
        frame.pad(x, 1, 18.6, 33, .8, [(1, 1, 0x2c2136), (12, 0, 0x5a3038), (12.4, 1.4, 0x8d4a3b)], curve)
        for j in range(3):
            y = -2 + j * 5
            frame.face(0x33233a, curve(x - 7, y, 12.6), curve(x + 7, y, 12.6), curve(x + 7, y + 1.6, 12.6), curve(x - 7, y + 1.6, 12.6))
    yield frame

    for i in range(4):
        x = (i - 1.5) * 18.6
        seat = Part(f'seat-{i}')
        seat.pad(x, 6.5, 18.6, 22, 1.8, [
            (12.5, .5, 0x7c2f2e), (17, 0, 0xc4532e), (19, .7, 0xe56a35), (19.8, 2.4, 0xf98748), (20.1, 5, 0xf67d40),
        ], curve)
        seat.face(0xffa766, curve(x - 6, 13, 20.2), curve(x - 4.4, 1, 20.2), curve(x - 1.6, 0, 20.2), curve(x - 3.6, 13.6, 20.2))
        yield seat

        cx, cy, _ = curve(x, 5, 0)
        yield foam(f'foam-{i}', cx, cy, 12.7, 6)

        back = Part(f'back-{i}')
        back.pad(x, -10.5, 18.6, 11.5, 1.8, [
            (12, 0, 0x7c2f2e), (27, 0, 0xcf5a30), (29.4, .8, 0xf1783c), (30.2, 2.6, 0xff9f5e), (30.5, 4.4, 0xff9553),
        ], curve)
        back.face(0xffc58a, curve(x - 6, -13, 30.6), curve(x + 3, -13.4, 30.6), curve(x + 4, -12.4, 30.6), curve(x - 6, -11.8, 30.6))
        yield back
