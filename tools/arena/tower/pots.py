from math import cos, sin

from forms import Part

terracotta = 0x7d3a31, 0xc9653c, 0xf79a62, 0x9a4a35
ivory = 0x8a6f72, 0xd3b9a6, 0xffecd0, 0x9b8583


def pot(radius, glaze):
    side, light, rim, inner = glaze
    shell = Part('pot')
    shell.disk(0, 0, [
        (0, radius * .74, side), (9.5, radius * .94, side), (10, radius, light), (13, radius, light),
        (13.4, radius - .5, rim), (13.4, radius - 2, rim), (4, radius - 2.6, inner),
    ], 20)
    yield shell

    for i, (angle, tone) in enumerate(((.4, 0x6b433f), (2.5, 0x5a3639), (4.6, 0x74493f))):
        clump = Part(f'soil-{i}')
        x, y = .4 * radius * cos(angle), .4 * radius * sin(angle)
        clump.disk(x, y, [(4, radius * .4, 0x3f272f), (10, radius * .5, 0x4a2d33), (11.6, radius * .3, tone)], 7)
        for j in range(3):
            u, v = x + 2.4 * cos(angle + j * 2), y + 2.4 * sin(angle + j * 2)
            clump.face(0x9b6a50, (u - .7, v, 11.8), (u, v - .6, 11.8), (u + .7, v + .3, 11.8))
        yield clump
