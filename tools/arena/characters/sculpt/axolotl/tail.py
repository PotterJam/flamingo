from base import *

TAILS = ['tail1', 'tail2', 'tail3', 'tail4', 'tail5']
SPINE = [(0, 1.6, 36.4), (0, 7, 34.4), (0, 12, 32.6), (0, 17, 31.4), (0, 22, 31.0), (0, 27.5, 31.6)]
part('Tail', lambda p: oval(p, SPINE, [2.7, 2.5, 2.0, 1.5, 1.0, .35], [2.9, 2.7, 2.2, 1.6, 1.05, .35], 30), (-4, -2, 26), (4, 29, 41), SKIN, ['pelvis', *TAILS], .16, faces=2200)


def fin(name, lift, heights, wave):
    c = [A(x, y, z + s) for (x, y, z), s in zip(SPINE[1:] + [(0, 30.5, 32.4)], lift)]
    out = lambda c, u: A(1, 0, 0)
    ready(name, *blade([A(0, 3.4, 36 + lift[0] * .4), *c], heights, [.7, .75, .6, .5, .4, .3, .1], out, 44, 20, .9, .4, lambda u, x: .32 * np.sin(u * 26 + x * wave) * abs(x)), FIN, TAILS)


fin('Tail fin upper', [1.6, 2.5, 2.7, 2.1, 1.0, 0], [1.4, 4.6, 6.6, 7.0, 6.0, 3.6, .1], 2.2)
fin('Tail fin lower', [-1.4, -2.0, -2.1, -1.6, -.8, 0], [1.0, 3.6, 5.2, 5.6, 4.8, 3.0, .1], -2.2)
