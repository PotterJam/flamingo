from base import *
from coat import shell, ARMS
from head import head, HEAD, outline, curve2

SOAKED, FRESH = 16, 17
DOWN = (0, 0, -1)


def ragged(x, y, r, seed, k=.34):
    a = np.arctan2(y, x); edge = 1 + k * (np.abs(np.mod(a * 1.43 + seed, 1) - .5) * 2 - .5) + k * .7 * (np.abs(np.mod(a * 2.55 - seed * 1.7, 1) - .5) * 2 - .5)
    return (np.hypot(x, y) / edge - r) * .7
def patch(name, f, start, direction, r, mat, bones, lift, seed, stretch=1., up=(0, 1, 0)):
    d = Decal(f, start, direction, up); part(name, lambda p: d(p, lambda x, y: ragged(x, y / stretch, r, seed), lift, deep=3), *d.bounds(r * max(1, stretch) * 1.7 + .6), mat, bones, .12, faces=1100)


patch('Wound sleeve soaked', shell, (-16, -.8, 66), DOWN, 2.7, SOAKED, ARMS, .28, .2, 1.2)
patch('Wound sleeve skin', shell, (-16.2, -1.1, 66), DOWN, 1.6, SKIN, ARMS, .4, .7)
patch('Wound sleeve fresh', shell, (-16.4, -.8, 66), DOWN, .85, FRESH, ARMS, .53, .4, 1.5)
patch('Grave shoulder soaked', shell, (-10.8, 1.2, 70), DOWN, 3.9, SOAKED, ARMS, .3, .5)
patch('Grave shoulder fresh', shell, (-11, .8, 70), DOWN, 1.9, FRESH, ARMS, .46, .1, 1.5)
patch('Grave left soaked', shell, (16.4, -.4, 66), DOWN, 2.4, SOAKED, ARMS, .3, .3, 1.5)
patch('Grave left skin', shell, (16.6, -.7, 66), DOWN, 1.2, SKIN, ARMS, .44, .8, 1.4)
patch('Grave back soaked', shell, (-4.6, 16, 51), (0, -1, 0), 3.0, SOAKED, ['chest', 'spine'], .3, .6, 1.4, (0, 0, 1))

brow = Decal(head, (-4.4, -3.6, 90), DOWN, (.45, 1, 0))
part('Wound dressing', lambda p: brow(p, lambda x, y: np.minimum(box2(x, y, 5.4, 2.1, .35), box2(x, y, 2.1, 5.4, .35)), .42, deep=3), *brow.bounds(4.4), WHITE, HEAD, .11, faces=1300)
part('Wound dressing blood', lambda p: brow(p, lambda x, y: ragged(x - .2, y + .3, .95, .3), .58, deep=3), *brow.bounds(2.4), FRESH, HEAD, .1, faces=500)
cut = Decal(head, (4.6, -4.4, 90), DOWN, (-.5, 1, 0))
part('Grave gash soaked', lambda p: cut(p, lambda x, y: outline(x, y, [(-.2, 3.6), (.9, 1.6), (.7, .2), (1.3, -1.4), (.2, -3.8), (-.7, -1.6), (-.5, 0), (-1.2, 1.5)]), .26, deep=3), *cut.bounds(4.6), SOAKED, HEAD, .11, faces=1100)
part('Grave gash fresh', lambda p: cut(p, lambda x, y: curve2(x, y, [(-.1, 2.6), (.1, .4), (.1, -2.4)], [.05, .42, .05]), .42, deep=3), *cut.bounds(3.6), FRESH, HEAD, .1, faces=500)
patch('Grave head soaked', head, (-3.6, .6, 90), DOWN, 2.5, SOAKED, HEAD, .24, .15, 1.2)


def exit_wound(name, x, z, r, mat, lift, seed, stretch=1.): patch('Shot ' + name, shell, (x, 16, z), (0, -1, 0), r, mat, ['chest', 'spine'], lift, seed, stretch, (0, 0, 1))
exit_wound('back soaked', 1.4, 47, 5.0, SOAKED, .5, .35, 1.2)
exit_wound('back run', -4.6, 40, 2.1, SOAKED, .5, .8, 2.0)
exit_wound('back fresh', 1.7, 48, 2.8, FRESH, .66, .15, 1.2)
exit_wound('back torn', 1.8, 48.2, 1.2, STRAP, .8, .6)
exit_wound('back fleck', 7, 39, 1.0, FRESH, .5, .45, 1.6)
