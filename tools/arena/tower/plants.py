from math import cos, pi, sin

from forms import Part
from pots import ivory, pot, terracotta


def leaf(name, at, angle, length, outline, spine, tones, stem=None):
    part = Part(name)
    shade, base, light, rib = tones
    x, y, z = at

    def point(r, side, lift=0):
        u, v = length * r, length * side
        return x + u * cos(angle) - v * sin(angle), y + u * sin(angle) + v * cos(angle), z + spine(r) + lift

    for i, ((r, w), (s, v)) in enumerate(zip(outline, outline[1:])):
        for side in (-1, 1):
            tone = (light if i % 2 else base) if side < 0 else (base if i % 2 else shade)
            part.face(tone, point(r, 0), point(s, 0), point(s, side * v, -1.6), point(r, side * w, -1.6))
        part.face(rib, point(r, -.018, .12), point(s, -.012, .12), point(s, .012, .12), point(r, .018, .12))
    if stem:
        u, v = 1.1 * sin(angle), -1.1 * cos(angle)
        part.face(rib, (u * .5, v * .5, 14), (x + u * .4, y + v * .4, z), (x - u * .4, y - v * .4, z), (-u * .5, -v * .5, 14))
    return part, point


def plant():
    yield from pot(12.2, terracotta)
    heart = (0, 0), (-.06, .2), (.1, .42), (.34, .44), (.62, .3), (.84, .13), (1, 0)
    green = 0x3f7f35, 0x5f9f3b, 0x83bd46, 0xd5e27a
    for i, (x, y, angle, length) in enumerate((
        (-7, -7, -2.7, 9.5), (3, -8, -1.2, 9), (9, -9, -.5, 7), (11, -1, .2, 6.5), (7, 6, .7, 10.5), (-2, 9, 1.8, 7),
        (-9, 5, 2.6, 9), (-11, -1, 3.2, 6), (-9, 11, 2.1, 5.5), (0, -2, -2, 11), (3, 1, .4, 10), (-3, 3, 2.5, 9.5),
    )):
        top = 27 if i > 8 else 21 + i % 3
        part, point = leaf(f'leaf-{i}', (x, y, top), angle, length, heart, lambda r: 3 * sin(r * 2.6) - 3 * r, green, True)
        side = 1 if i % 2 else -1
        part.face(0xe9e98f, point(.18, side * .1, .3), point(.42, side * .06, .3), point(.62, side * .2, -.6), point(.36, side * .34, -.9))
        part.face(0xf4f0b4, point(.55, -side * .05, .3), point(.8, -side * .04, .3), point(.66, -side * .17, -.6))
        yield part


def agave():
    yield from pot(10.8, terracotta)
    spear = (0, .1), (.2, .13), (.45, .15), (.72, .1), (1, 0)
    for i in range(14):
        inner = i > 8
        angle = i * (2 * pi / (5 if inner else 9)) + (.3 if inner else .05)
        length = (9.5 if inner else 14.6) - i % 3 * 1.1
        tones = (0x37876a, 0x62b183, 0xa5dc9c, 0xe4f7bd) if i % 2 else (0x2e765f, 0x4f9f78, 0x8acb90, 0xcdeeb0)
        rise = 13 if inner else 8
        yield leaf(f'leaf-{i}', (0, 0, 14 + inner * 2), angle, length, spear, lambda r: rise * sin(r * 1.9), tones)[0]


def rubber():
    yield from pot(15.4, ivory)
    trunk = Part('trunk')
    trunk.disk(0, 0, [(11, 2.2, 0x6d3a35), (24, 1.5, 0x9b5a42), (30, .4, 0xd97a55)], 7)
    yield trunk

    oval = (0, .03), (.1, .14), (.28, .27), (.52, .31), (.74, .26), (.91, .14), (1, 0)
    for i, (angle, length) in enumerate((
        (-1.45, 19), (-.6, 18), (.15, 19.5), (1.0, 18), (1.9, 19), (2.75, 18.5), (3.75, 17.5), (-2.1, 12), (.6, 11.5), (2.4, 11),
    )):
        inner = i > 6
        tones = (0x2b7a48, 0x43984c, 0x76c257, 0xd3e884) if i % 2 else (0x246b45, 0x368a47, 0x62b050, 0xc0dd74)
        part, point = leaf(f'leaf-{i}', (cos(angle), sin(angle), 26 if inner else 19), angle, length, oval,
                           lambda r: 6 * sin(r * 2.3), tones)
        part.face(0xb5e88e, point(.3, -.08, .1), point(.6, -.06, .1), point(.72, -.12, -.5), point(.42, -.17, -.6))
        yield part
