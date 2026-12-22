from forms import Part
from seats import pillow


def sofa():
    frame = Part('plinth')
    frame.pad(0, 1, 78, 38, 3, [(1, 1, 0x17323f), (11, 0, 0x255c68)])
    yield frame

    for side, name in ((-1, 'l'), (1, 'r')):
        x = side * 15.2
        seat = Part(f'seat-{name}')
        seat.pad(x, 6, 30, 29, 2.4, [
            (11, .6, 0x1f5360), (16, 0, 0x33828a), (18.4, .8, 0x4aa19f), (19.3, 3, 0x5fb8ae), (19.6, 6, 0x6cc4b6),
        ])
        seat.face(0x82d3c0, (x - 11, 14, 19.7), (x - 3, 11, 19.7), (x + 7, 13, 19.7), (x - 2, 13, 19.7))
        seat.face(0x4aa19f, (x - 2, 0, 19.7), (x + 9, -3, 19.7), (x + 10, -1.5, 19.7), (x + 1, 1.5, 19.7))
        yield seat

        back = Part(f'back-{name}')
        back.pad(side * 18, -14.5, 36, 14, 2.4, [
            (10, 0, 0x1f5360), (26, 0, 0x3a8d92), (28.6, .8, 0x5fb8ae), (29.6, 2.6, 0x82d3c0), (30, 4.6, 0x93decb),
        ])
        yield back

    for side, name in ((-1, 'l'), (1, 'r')):
        arm = Part(f'arm-{name}')
        arm.pad(side * 36, 1, 12, 41, 3, [
            (3, 0, 0x1f5360), (21, 0, 0x33828a), (23.4, .8, 0x56aea8), (24.4, 2.4, 0x7bcdbd), (24.7, 4, 0x8bd8c6),
        ])
        yield arm

    cushion = pillow()
    cushion.vertices = {(x - 4, y + 1, z + 1): i for (x, y, z), i in cushion.vertices.items()}
    yield cushion
