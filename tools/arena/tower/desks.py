from forms import Part
from screens import LIT, monitor, panel

oak = 0xc98148, 0xe9a765, 0xffcc8b, 0x7a4234
birch = 0xd9c8b4, 0xefe0ca, 0xfff6df, 0x8b8494


def table(w, h, paint):
    base, light, rim, side = paint
    a, b = w / 2, h / 2

    frame = Part('frame')
    for x in (-1, 1):
        frame.pad(x * (a - 9), 0, 4, h - 8, .8, [(0, 0, 0x272a3e), (17, 0, 0x4b5269)])
    frame.pad(0, -b + 6, w - 20, 3, .8, [(10, 0, 0x272a3e), (17, 0, 0x4b5269)])
    yield frame

    top = [(-a + 7, -b), (a - 9, -b), (a - 12, -b + 6), (a - 8, -b + 10), (a - 13, 1),
           (a - 7, b - 7), (a - 10, b), (-a + 9, b), (-a + 11, b - 6), (-a + 6, 2), (-a + 9, -b + 7)]
    right = [(a - 9, -b), (a - 2, -b), (a, -b + 2), (a, b - 2), (a - 2, b), (a - 10, b),
             (a - 7, b - 7), (a - 13, 1), (a - 8, -b + 10), (a - 12, -b + 6)]
    left = [(-a + 7, -b), (-a + 9, -b + 7), (-a + 6, 2), (-a + 11, b - 6), (-a + 9, b),
            (-a + 2, b), (-a, b - 2), (-a, -b + 2), (-a + 2, -b)]
    for name, outline in (('worktop', top), ('corner-r', right), ('corner-l', left)):
        slab = Part(name)
        slab.loft([(side, [(x, y, 17) for x, y in outline]), (side, [(x, y, 20) for x, y in outline])])
        slab.face(base, *[(x, y, 20.05) for x, y in outline])
        ends = [x for x, y in outline if y == b]
        slab.face(side, (min(ends), b - 1.2, 20.15), (max(ends), b - 1.2, 20.15), (max(ends), b, 20.15), (min(ends), b, 20.15))
        ends = [x for x, y in outline if y == -b]
        slab.face(rim, (min(ends), -b, 20.15), (max(ends), -b, 20.15), (max(ends), 1 - b, 20.15), (min(ends), 1 - b, 20.15))
        if name == 'worktop':
            slab.face(light, (-a + 13, b - 9, 20.1), (-a + 30, 1 - b, 20.1), (-a + 40, 1 - b, 20.1), (-a + 16, b - 4, 20.1))
            slab.face(light, (a - 28, b - 2, 20.1), (a - 15, 4 - b / 3, 20.1), (a - 14, 8 - b / 3, 20.1), (a - 22, b - 2, 20.1))
        yield slab


def keyboard(x, y):
    board = Part('keyboard')
    board.pad(x, y, 29, 9, 1, [(20.1, 0, 0x262a3f), (21.6, .4, 0x465069)])
    keys(board, x, y, 27, 7.4, 21.8)
    return board


def keys(part, x, y, w, h, z):
    for row in range(4):
        for col in range(11):
            if row == 3 and 3 < col < 8:
                continue
            u, v = x + (col - 5.5) * w / 11, y + (row - 2) * h / 4
            color = 0xffa45f if (row, col) == (0, 0) else 0xc3cddb if (row * 5 + col) % 7 else 0xe8eef2
            part.face(color, (u + .25, v + .25, z), (u + w / 11 - .25, v + .25, z),
                      (u + w / 11 - .25, v + h / 4 - .3, z), (u + .25, v + h / 4 - .3, z))
    if h > 6:
        part.face(0xe8eef2, (x - w * .13, y + h / 4 + .25, z), (x + w * .22, y + h / 4 + .25, z),
                  (x + w * .22, y + h / 2 - .3, z), (x - w * .13, y + h / 2 - .3, z))


def mouse(x, y):
    part = Part('mouse')
    part.pad(x, y, 5, 7.5, 2, [(20.1, 0, 0x202439), (22, .3, 0x3b435b), (23, 1.2, 0x66728a)])
    part.face(0x202439, (x - .3, y - 3, 23.1), (x + .3, y - 3, 23.1), (x + .3, y - .5, 23.1), (x - .3, y - .5, 23.1))
    return part


def notes(x, y):
    part = Part('notes')
    part.pad(x, y, 6.5, 6.5, .5, [(20.1, 0, 0xb5493f), (21, 0, 0xff8f80)])
    part.face(0xffc1ae, (x - 3, y - 3, 21.1), (x + 3, y - 3, 21.1), (x + 3, y - 1.8, 21.1), (x - 3, y - 1.8, 21.1))
    return part


def mug(x, y, glaze=0xf07a3f):
    part = Part('mug')
    part.disk(x, y, [(20.1, 4, 0x8b3e30), (26, 4.4, glaze), (26.5, 4, 0xffd6a4), (26.5, 3.4, 0xb9572f), (25.6, 3.3, 0x3c1f26)])
    part.pad(x + 5, y, 3, 2.6, .5, [(22, 0, 0x8b3e30), (24.6, .2, glaze)])
    return part


def desk():
    yield from table(60, 27, oak)
    screen = Part('monitor')
    monitor(screen, -1, -7, 44)
    yield screen
    yield keyboard(-2, 6.5)
    yield mouse(18, 7)
    yield notes(-23.5, 5)


def workstation():
    yield from table(68, 35, birch)
    for side, name in ((-1, 'monitor-l'), (1, 'monitor-r')):
        screen = Part(name)
        monitor(screen, side * 15.8, -9.5, 30, side * .13)
        yield screen
    yield keyboard(-2, 9)
    yield mouse(19, 9)
    yield notes(-24, 9)
    yield mug(-26, -1, 0x4d8f96)


def studio():
    yield from table(60, 34, oak)
    laptop = Part('laptop')
    laptop.pad(1, 5, 29, 18, 1.4, [(20.1, 0, 0x596579), (21.6, .3, 0xb9c5d1), (22, .9, 0xd9e2e6)])
    laptop.pad(1, 2.5, 26, 9.4, .6, [(22, 0, 0x33394e), (22.1, 0, 0x33394e)])
    keys(laptop, 1, 2.5, 25, 8.6, 22.3)
    laptop.pad(1, 10.8, 9, 5, .6, [(22, 0, 0xa5b2c0), (22.1, 0, 0xc4ced6)])
    panel(laptop, 1, -5, 29, (1, 22), (-8.5, 37))
    yield laptop

    sketch = Part('sketchbook')

    def turn(x, y, z):
        return -21 + x + .12 * y, 2 + y - .12 * x, z

    sketch.pad(0, 0, 13, 19, .6, [(20.1, 0, 0x5a3341), (21.4, 0, 0xfff0cf)], turn)
    for x0, y0, x1, y1 in ((-4, -5, 3, -6), (-4, -2, 1, 2), (1, 2, 4, -3), (-3, 5, 4, 4)):
        sketch.face(0x8f7f86, turn(x0, y0, 21.5), turn(x1, y1, 21.5), turn(x1, y1 + .7, 21.5), turn(x0, y0 + .7, 21.5))
    for i in range(7):
        sketch.pad(-6 + 2 * i, -9, .9, 1.8, .2, [(21, 0, 0x33394e), (22, 0, 0x7f8aa0)], turn)
    yield sketch
    yield mug(22.5, -4)


def hotdesk():
    yield from table(60, 34, birch)
    socket = Part('socket')
    socket.pad(0, 0, 21, 8, 3, [(20.1, 0, 0x6b7285), (21, .3, 0xc79a63), (21.1, 1.2, 0x2f3349)])
    for x in (-5, 5):
        socket.disk(x, 0, [(21.1, 2.6, 0x15182a), (21.4, 2.4, 0x575f78), (21.4, 1.6, 0x15182a)])
    yield socket


def hub():
    yield from table(60, 34, birch)
    speaker = Part('speaker')
    speaker.disk(-3, 0, [(20.1, 13.4, 0x1b1e30), (23.5, 13.4, 0x30364c)], 24)
    speaker.disk(-3, 0, [(23.5, 12.8, 0x6ff5de | LIT), (23.8, 12.6, 0x6ff5de | LIT)], 24)
    speaker.disk(-3, 0, [(23.8, 11.8, 0x262a3f), (25.5, 11, 0x424960), (25.6, 9.6, 0x343a51)], 24)
    speaker.disk(-3, 0, [(25.6, 3.4, 0x7f8aa0), (27, 3, 0xd9e2e6)])
    yield speaker

    phone = Part('phone')
    phone.pad(19, 0, 9.4, 17, 1.2, [(20.1, 0, 0x1b1e30), (21.3, .2, 0x596579), (21.4, .7, 0x1c3f78)])
    phone.face(0x4a86bf, (15.5, 3, 21.5), (22, -6, 21.5), (22.4, -1, 21.5), (16, 7, 21.5))
    yield phone
