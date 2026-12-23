from base import *

TAIL = [f'tail{i + 1}' for i in range(TAIL_LINKS)]
END = TAIL_ROOT + TAIL_WAY * TAIL_LINK * TAIL_LINKS
def tail(p):
    t, v = seg(p, TAIL_ROOT - TAIL_WAY * 1.5, END); r = np.interp(t, [0, .1, .5, .85, .97, 1], [2.0, 1.9, 1.8, 1.85, 1.5, 1.0]); return (norm(v) - r) * .95
part('Tail', tail, (-3, 1, 25), (3, 41, 40), FUR, TAIL, .16, faces=3000)
for i, (x, z) in enumerate([(0, .5), (.9, -.2), (-.9, -.1), (.2, -.9)]):
    base = END - TAIL_WAY * 2.4; ready(f'Tail tip {i}', *blade([base + A(x * .6, 0, z * .6), END + A(x, 0, z), END + TAIL_WAY * (3.2 - i * .5) + A(x * .7, 0, z * .7 + .5)], [2.2, 1.7, .03], [1.4, 1.1, .03], lambda c, u, x=x, z=z: A(x, 0, z + .01), 10, 8), FUR, TAIL[-2:])
