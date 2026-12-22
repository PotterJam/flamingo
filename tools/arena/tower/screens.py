from math import cos, hypot, sin

LIT = 0x1000000


def panel(part, x, y, width, low, high, angle=0):
    dy, dz = high[0] - low[0], high[1] - low[1]
    length = hypot(dy, dz)

    def at(u, s, lift):
        v = low[0] + dy * s + dz / length * lift
        z = low[1] + dz * s - dy / length * lift
        return x + u * cos(angle) - v * sin(angle), y + u * sin(angle) + v * cos(angle), z

    def quad(color, left, bottom, right, top, lift):
        a, b = (left - .5) * width, (right - .5) * width
        part.face(color | LIT, at(a, bottom, lift), at(b, bottom, lift), at(b, top, lift), at(a, top, lift))

    def rim(lift):
        a = width / 2
        return [at(-a, 0, lift), at(a, 0, lift), at(a, 1, lift), at(-a, 1, lift)]

    part.loft([(0x171a2c, rim(-1.6)), (0x343a52, rim(0))])
    a = width / 2
    part.face(0x9fb0c4, at(-a, 1, .1), at(a, 1, .1), at(a, .95, .1), at(-a, .95, .1))
    quad(0x1d5fc4, .03, .08, .97, .92, .1)
    quad(0x2f9bee, .03, .5, .97, .92, .2)
    quad(0x0f2c62, .07, .2, .3, .8, .3)
    quad(0x8fd6f2, .35, .26, .92, .82, .3)
    quad(0x3aa3dc, .35, .7, .92, .82, .4)
    quad(0xff9c63, .1, .62, .2, .7, .4)
    for i, right in enumerate((.27, .22, .25)):
        quad(0x79d7ff, .1, .28 + .1 * i, right, .33 + .1 * i, .4)


def monitor(part, x, y, width, angle=0):
    part.pad(x, y, 13, 6, 1.2, [(20.1, 0, 0x24273a), (21.4, .5, 0x4b536b)])
    part.pad(x, y - 1, 3, 3, .5, [(21, 0, 0x24273a), (30, 0, 0x3a4055)])
    panel(part, x, y, width, (4, 24), (-4, 38), angle)
