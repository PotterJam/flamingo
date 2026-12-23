import math
from rig import V, TAILS, curl, foot

THIGH, SHIN = 14.75, 15.3
STRIDE = [(30, 18, -6), (24, 50, 0), (-25, 20, 50), (-30, 48, 84), (-6, 94, 96), (22, 116, 84), (60, 88, 26), (50, 40, 6)]
LIFT = [-1.9, -3.3, -1.0, .9]


def hold(p, at, dip=0, yaw=0, support=1):
    a, d = math.radians(yaw), math.radians(dip); fwd = V(math.sin(a) * math.cos(d), -math.cos(a) * math.cos(d), -math.sin(d)); side = V(math.cos(a), math.sin(a), 0); up = side.cross(fwd) * -1
    at = V(*at); p.place('gun', at, fwd, up)
    p.place('hand_ik.R', at - fwd * 2.9 - side * 3.85 - up, fwd + side * .16, up * 1.35 - side); curl(p, '.R', 74, 88, -26)
    if support:
        p.place('hand_ik.L', at - fwd * 2.5 + side * 4.2 - up * 1.7, fwd - side * .32, up * 1.35 + side + fwd * .2); curl(p, '.L', 66, 82, -30)


def elbows(p, wide=17, low=30, back=2):
    for s, k in (('.L', 1), ('.R', -1)): p.place('elbow_pole' + s, (k * wide, back, low))


STATE = [0]
LONG = [False]
SPIN = [0]
JOLT = [None]
STILL = dict(tuck=0, back=0, up=0, climb=0, yaw=0, turn=0, rock=0, snap=0, whip=0, flare=0, shrug=0)


def brace(p, at, dip=0, yaw=0):
    a, d = math.radians(yaw), math.radians(dip); fwd = V(math.sin(a) * math.cos(d), -math.cos(a) * math.cos(d), -math.sin(d)); side = V(math.cos(a), math.sin(a), 0); up = side.cross(fwd) * -1
    at = V(*at); p.place('gun', at, fwd, up)
    p.place('hand_ik.R', at - fwd * 2.6 - side * 3.7 - up, fwd + side * .16, up * 1.35 - side); curl(p, '.R', 74, 88, -26)
    p.place('hand_ik.L', at + fwd * 7.4 + side * 5.3 - up * 1.4, fwd - side * .45, up * 1.2 + side + fwd * .2); curl(p, '.L', 60, 78, -20)


def aim(p, bob=0, twist=0, lean=12, nod=0, shove=0, reach=-20.9, high=62, sway=0):
    s, long, j = STATE[0], LONG[0], JOLT[0] or STILL; lean += 2 - s + j['rock']; lift = max(0, lean - 15) * 1.3
    blade = ([-22, -20, -18] if long else [-15, -6, 3])[s] + j['turn']; gun, free = [(4, -14), (4, -12), (4, -10)][s] if long else [(10, -8), (4, 0), (6, 6)][s]
    p.turn('root'); p.turn('pelvis', x=lean * .45, y=sway * 2.6, z=twist, move=((3 if long else 0) + sway * .9, .2 + shove + (0 if long else [0, 2.4, 3][s]), bob)); p.turn('clavicle.R', z=gun - j['shrug']); p.turn('clavicle.L', z=free - j['shrug'] * .4)
    p.turn('spine', x=lean * .5 + 3 * s, y=1.5 * s + sway * 1.4, z=blade * .45 - twist * .75); p.turn('chest', x=lean * .35, z=blade * .55 - twist * .55)
    p.turn('neck1', x=-28 + 5 * s - lift + j['tuck'], y=2 * s + 9 * long, z=-blade * .4); p.turn('neck2', x=-16 + 2 * s, y=2 * s + 8 * long, z=-blade * .3); p.turn('neck3', x=22 - 4 * s, z=-blade * .2)
    p.turn('head', x=-lean * .4 - 15 + nod + 4 * s + lift * .7 + j['snap'], y=4 * s - 13 * long - sway * 3, z=5 * s - twist * .1 - blade * .1); p.turn('crest', x=-14 - nod * 1.6 + j['whip'])
    at = ((0, -16 + j['back'], 58 - 2 * s + bob * .5 + j['up']) if long else (0, reach + shove + j['back'], high - 4 * s + bob * .5 + j['up']))
    if long:
        brace(p, at, -j['climb'], j['yaw']); p.place('elbow_pole.R', (-34 - j['flare'], 0, 44)); p.place('elbow_pole.L', (30 + j['flare'], -8, 26)); return
    hold(p, at, -j['climb'], j['yaw'], not s); p.place('elbow_pole.R', (-20 - j['flare'], 4, high - 32)); p.place('elbow_pole.L', (36 + j['flare'], 16, high - 44))
    if s:
        p.place('hand_ik.L', (3.5 - 2.5 * s, -9 + shove, 46 + bob), (-.9, -.25, .3), (0, -1, .1)); p.place('elbow_pole.L', (32, 0, 40)); curl(p, '.L', 30, 34)


def stand(p):
    aim(p, -3.4); foot(p, '.R', 6.8, 5.2, out=24); foot(p, '.L', 6.4, -5.2, out=8)
    p.place('knee_pole.L', (8, -26, 20)); p.place('knee_pole.R', (-12, -22, 20))
    p.stream(TAILS, [(-.55, .7, -.5), (-.3, .45, -.9), (-.15, .35, -1), (-.4, .6, -.8)], (-.3, 1, .4))


def run(p, i):
    k = i % 4; bob = LIFT[k]; twist = 11 * math.cos((i + .6) / 8 * 2 * math.pi)
    aim(p, bob, twist, 11, [2, 5, -1, -4][k], sway=1.45 * math.sin((i + 1) / 4 * math.pi))
    for s, j in (('.L', i), ('.R', (i + 4) % 8)):
        t, n, pitch = STRIDE[j]; t, n = math.radians(t), math.radians(n); side = 1 if s == '.L' else -1
        y = 1.6 - THIGH * math.sin(t) - SHIN * math.sin(t - n) - side * math.sin(math.radians(twist)) * 3.1
        z = 34.5 + bob - THIGH * math.cos(t) - SHIN * math.cos(t - n)
        if j < 2: z = 4.6
        else: y = 1.6 + (y - 1.6) * .92
        foot(p, s, 4.6, y, z - 4.6, pitch, 13); p.place('knee_pole' + s, (4.4 * side, -40 + 1.6 - THIGH * math.sin(t), 30))
    wave = lambda a, lag: math.sin(i / 4 * math.pi - lag * 1.15) * a
    p.stream(TAILS, [(-.42 + wave(.2 + .14 * j, j), 1, .05 - .08 * j + wave(.12, j + .6)) for j in range(4)], (-.3 + wave(.3, 1), 0, 1))


def limb(p, s, at, along, face): p.place('foot_ik' + s, at, along, face)
def hand(p, s, at, along, face, grip=30): p.place('hand_ik' + s, at, along, face); curl(p, s, grip, grip + 8)
def poles(p, **k):
    for n, at in k.items(): p.place({'el': 'elbow_pole.L', 'er': 'elbow_pole.R', 'kl': 'knee_pole.L', 'kr': 'knee_pole.R'}[n], at)
def body(p, x, y, z, at, spine=(0, 0, 0), chest=(0, 0, 0), neck=(0, 0, 0), head=(0, 0, 0), crest=0):
    p.turn('root', z=SPIN[0]); p.turn('pelvis', x, y, z, (at[0], at[1] - .3, at[2] - 36)); p.turn('spine', *spine); p.turn('chest', *chest)
    for n in ('neck1', 'neck2', 'neck3'): p.turn(n, *(a / 3 for a in neck))
    p.turn('head', *head); p.turn('crest', x=crest)


def pivot(p, side):
    aim(p, -4.4, side * 9, 12, 3)
    if side > 0 and not (STATE[0] or LONG[0]): p.turn('clavicle.L', z=12); p.place('elbow_pole.L', (22, 14, 0))
    s, o = ('.L', '.R') if side > 0 else ('.R', '.L')
    foot(p, s, 11.5, -1.5, out=34); foot(p, o, 3.2, -5, 1.2, 18, out=-4)
    p.place('knee_pole' + s, (side * 20, -24, 20)); p.place('knee_pole' + o, (-side * 4, -28, 20))
    p.stream(TAILS, [(-side * .5, 1, -.2), (-side * .8, 1, -.3), (-side * .5, 1, -.3), (-side * .1, 1, -.2)], (-.5, 0, 1))


def brake(p):
    aim(p, -5.4, 0, 5, 6, 0); foot(p, '.L', 6, -13, 0, -14, 10); foot(p, '.R', 7.4, 8, 0, 20, 22)
    p.place('knee_pole.L', (7, -30, 24)); p.place('knee_pole.R', (-11, -24, 18))
    p.stream(TAILS, [(-.3, .7, .3), (-.5, .5, .2), (-.6, .3, -.3), (-.4, .4, -.6)], (-.4, 0, 1))


def struck(p):
    body(p, -24, 8, 14, (1, 4, 33), (-12, 0, 8), (-10, 0, 10), (18, 0, 10), (24, 8, 10), -30)
    hold(p, (-19.2, -11.8, 56), -18, -34, 0); hand(p, '.L', (22.5, -1, 60), (.5, -.6, .6), (.4, .6, .6)); poles(p, el=(26, 14, 40), er=(-26, 6, 34))
    foot(p, '.R', 5, 3, out=20); limb(p, '.L', (7, -19, 14), (.1, -.7, .7), (0, .5, .8)); poles(p, kl=(9, -28, 40), kr=(-9, -24, 18))
    p.stream(TAILS, [(-.3, -.4, .8), (-.6, -.8, .5), (-.6, -1, .1), (-.2, -1, -.3)], (-.6, 0, 1))


def airborne(p):
    body(p, -72, 10, 14, (1, 0, 27), (-8, 0, 4), (-8, 0, 4), (24, 0, 0), (20, 0, 12), -26)
    hold(p, (-24, 3, 40), -10, -66, 0); hand(p, '.L', (24.5, 15, 41), (.9, -.2, .4), (0, .3, 1)); poles(p, el=(28, 30, 20), er=(-30, 28, 20))
    limb(p, '.L', (12, -27, 43), (.3, -.5, 1), (0, 1, .4)); limb(p, '.R', (-9, -29, 36), (-.3, -.6, .8), (0, .8, .6)); poles(p, kl=(18, -14, 70), kr=(-14, -12, 66))
    p.stream(TAILS, [(-.6, -.6, .8), (-.9, -.8, .4), (-.8, -1, .1), (-.3, -1, 0)], (-.5, .2, 1))


def landed(p, skid=0):
    body(p, -92 + skid * 4, 10 - skid * 14, 14, (1, -1 + skid, 13), (4, 0, 4), (6, 0, 4), (8 + 16 * skid, 0, 6), (-8 + 22 * skid, 0, 10), 20 - 34 * skid)
    hold(p, (-24.5, 9 - skid * 3, 9), 0, -84 + skid * 10, 0); hand(p, '.L', (26.5, 13 + skid * 3, 10 + skid * 5), (.9, .2, .1), (0, 0, 1)); poles(p, el=(24, 26, 30), er=(-26, 26, 30))
    limb(p, '.L', (13 + skid * 2, -23 - skid * 3, 34 - skid * 4), (.4, -.4, 1), (0, 1, .4)); limb(p, '.R', (-10 - skid * 2, -21 - skid * 6, 31 - skid * 9), (-.4, -.6, .8), (0, 1, .7)); poles(p, kl=(24, -8, 60), kr=(-22, -6, 58))
    p.stream(TAILS, [(-1, .1, .1), (-1, -.3, 0), (-1, -.6, 0), (-.8, -.8, 0)], (0, 0, 1))


def out_cold(p, stir=0):
    body(p, -88, 5, 14, (1, -1, 12.4), (2, 0, 4), (4 + stir * 6, 0, 6), (8 + stir * 22, 0, 12), (-4 + stir * 22, 0, 22 - stir * 14), 8 - stir * 16)
    hold(p, (-24.6, 6, 5), 0, -72, 0); hand(p, '.L', (25.5 - stir * 11, 17 - stir * 9, 5 + stir * 15), (.7 - stir * 1.4, .6, .1), (0, 0, 1)); poles(p, el=(30, 6, 34), er=(-26, 26, 32))
    limb(p, '.L', (18, -27, 5 + stir * 8), (.8, -.7, .6), (-.2, .4, 1)); limb(p, '.R', (-9, -30, 5), (-.6, -1, .5), (.2, .4, 1)); poles(p, kl=(28, -10, 50), kr=(-24, -10, 50))
    p.stream(TAILS, [(-1, .2, -.1), (-1, .5, 0), (-1, .2, 0), (-.7, -.5, 0)], (0, 0, 1))


def rolled(p):
    body(p, -58, 34, 26, (2, 1, 12), (16, 0, -6), (14, 0, -8), (20, 0, -10), (14, 0, -8), -16)
    hold(p, (-20, -1, 16), 0, -36, 0); hand(p, '.L', (20, 15, 4), (.6, .7, 0), (0, 0, 1), 6); poles(p, el=(38, 22, 24), er=(-28, 18, 18))
    limb(p, '.L', (14, -20, 5), (.5, -1, 0), (0, 0, 1)); limb(p, '.R', (-6, -18, 4.6), (-.5, -1, 0), (0, 0, 1)); poles(p, kl=(22, -16, 50), kr=(-14, -16, 50))
    p.stream(TAILS, [(-.6, .8, -.5), (-.7, .9, -.3), (-.8, .6, 0), (-.8, .2, 0)], (0, 0, 1))


def kneeling(p):
    body(p, 18, 0, -12, (0, 5, 21), (10, 0, 6), (6, 0, 4), (-40, 0, 4), (2, 0, 4), 10)
    hold(p, (-6, -21, 34), 14, -14, 0); hand(p, '.L', (12, -13, 20), (-.2, -.7, -.7), (.6, -.4, .6), 14); poles(p, el=(28, -4, 34), er=(-24, 2, 26))
    foot(p, '.L', 9, -10, out=22); limb(p, '.R', (-7, 19, 5), (0, .3, -1), (0, 1, .3)); poles(p, kl=(12, -34, 20), kr=(-9, -30, 0))
    p.stream(TAILS, [(-.5, 1, 0), (-.6, 1, -.4), (-.4, .8, -.8), (-.1, .7, -.8)], (-.4, 0, 1))


def rising(p, k):
    aim(p, -11 + 8 * k, 6 - 8 * k, 26 - 14 * k, 8 - 10 * k, 0, -21.2 + .3 * k, 46 + 16 * k); foot(p, '.L', 6.6, -8 + 2 * k, out=12); foot(p, '.R', 7, 9 - 3 * k, 0, 24 - 24 * k, 22)
    p.place('knee_pole.L', (9, -30, 20)); p.place('knee_pole.R', (-12, -26, 16))
    p.stream(TAILS, [(-.2, 1, -.1 - .2 * k), (-.3, 1, -.3), (0, 1, -.5), (.2, 1, -.3)], (-.5, .2, 1))


def crouch(p):
    aim(p, -12, -10, 34, 6, 3, -25, 42); foot(p, '.L', 5.6, -6, out=6); foot(p, '.R', 5.4, 15, 1.5, 38, 6)
    p.place('knee_pole.L', (8, -34, 18)); p.place('knee_pole.R', (-7, -28, 10))
    p.stream(TAILS, [(-.2, 1, .1), (-.4, 1, 0), (-.1, 1, .2), (.3, 1, .1)], (-.6, 0, 1))


def toboggan(p, drop, reach, roll, sweep, kick, wave=0):
    body(p, 78 + 8 * drop, roll, 0, (0, 10, 21 - 9.5 * drop), (-3 * drop, 0, 0), (-7 * drop, 0, 0), (-44 - 12 * drop, -roll, 0), (-8, -roll * .4, 0), -24 - 12 * drop)
    hold(p, (0, -23.5 - reach, 24 - 10 * drop), 0, 0, 0); hand(p, '.L', (19.5 + 1 * sweep, 2 + 8 * sweep, 17 - 4 * drop), (.45, .9, -.1), (.2, 0, 1), 4); poles(p, el=(34, -4, 40), er=(-24, 0, 6))
    l, r = kick; limb(p, '.L', (6, 34 + l[0], l[1]), (.35, .9, .15), (0, .1, -1)); limb(p, '.R', (-6, 34 + r[0], r[1]), (-.35, .9, .15), (0, .1, -1)); poles(p, kl=(9, 20, -30), kr=(-9, 20, -30))
    p.stream(TAILS, [(-.5 + wave * .2, 1, .4), (-.5 - wave * .5, 1, .1), (-.1 + wave * .5, 1, .2), (.1 - wave * .5, 1, 0)], (-.5, 0, 1))


def slide(p):
    aim(p, -9, 9, 12, 4, 3, -21.5, 47); foot(p, '.L', 7, -15, 0, -10, 10); foot(p, '.R', 8, 11, 0, 30, 24)
    p.place('knee_pole.L', (9, -34, 22)); p.place('knee_pole.R', (-13, -26, 10))
    p.stream(TAILS, [(-.4, .9, .3), (-.7, .6, .3), (-.6, .4, .1), (-.2, .6, -.4)], (-.4, 0, 1))


def spun(fn, turn):
    def pose(p): SPIN[0] = turn; fn(p); SPIN[0] = 0
    return pose


FALL = [struck, spun(airborne, 6), spun(landed, 34), spun(lambda p: landed(p, 1), 66), spun(out_cold, 84), spun(lambda p: out_cold(p, 1), 84), spun(rolled, 44), spun(kneeling, 10), lambda p: rising(p, 0), lambda p: rising(p, .6), lambda p: rising(p, 1)]
DASH = [crouch, lambda p: toboggan(p, 0, 1, -8, .2, ((-2, 16), (1, 10)), .3), lambda p: toboggan(p, 1, 3, 7, .9, ((0, 13), (-3, 19))), lambda p: toboggan(p, 1, 2, -7, 1, ((-4, 20), (0, 12)), 1), slide, lambda p: rising(p, .5)]
LIVING = [stand] + [lambda p, i=i: run(p, i) for i in range(8)] + [lambda p: pivot(p, -1), lambda p: pivot(p, 1), brake]


def injured(fn, state):
    def pose(p): STATE[0] = state; fn(p); STATE[0] = 0
    return pose


def shot(p):
    body(p, 86, -10, 24, (2, 5, 9.5), (4, 0, 14), (4, 0, 10), (-14, 0, 24), (-4, 0, 34), 6)
    hand(p, '.L', (27, -20, 3), (.6, -.9, 0), (0, 0, 1), 12); hand(p, '.R', (-24, -13, 3), (-.9, -.2, 0), (0, 0, 1), 20); poles(p, el=(34, 8, 24), er=(-24, -24, 24))
    limb(p, '.L', (14, 26, 4), (.6, .9, -.2), (.2, -.2, -1)); limb(p, '.R', (-13, 22, 4), (-.8, .8, -.2), (0, -.2, -1)); poles(p, kl=(26, 6, 0), kr=(-34, 4, 0))
    p.stream(TAILS, [(-.8, -.4, -.1), (-1, -.2, -.1), (-.8, .5, 0), (-.2, 1, 0)], (0, 0, 1))


HURT = [injured(fn, 1) for fn in LIVING]
CRITICAL = [injured(fn, 2) for fn in LIVING]


def armed(fn):
    def pose(p): LONG[0] = True; fn(p); LONG[0] = False
    return pose


def jolted(state, **j):
    def pose(p): STATE[0], JOLT[0] = state, STILL | j; stand(p); STATE[0], JOLT[0] = 0, None
    return pose


"""a shot travels: hands and muzzle first, then elbows and the gun shoulder, then the back and head; the last pose pushes past the aim"""
KICK = [
    jolted(0, back=6, up=4.5, climb=34, yaw=5, turn=-7, rock=-4, snap=-5, whip=14, flare=16, shrug=10),
    jolted(0, back=5.4, up=2.4, climb=17, yaw=3, turn=-10, rock=-8, snap=9, whip=-16, flare=12, shrug=14),
    jolted(0, back=0, up=-1.2, climb=-4, turn=3, rock=3, snap=3, whip=-6),
    jolted(1, back=7, up=8, climb=46, yaw=9, turn=-14, rock=-6, snap=-6, whip=14, flare=14, shrug=14),
    jolted(1, back=7.4, up=4.5, climb=26, yaw=6, turn=-18, rock=-9, snap=8, whip=-14, flare=10, shrug=16),
    jolted(1, back=.6, up=-1, climb=-5, turn=3, rock=3, snap=4, whip=-6),
    jolted(2, back=8, up=10, climb=54, yaw=14, turn=-20, rock=-9, snap=-8, whip=16, flare=14, shrug=16),
    jolted(2, back=9, up=6, climb=32, yaw=10, turn=-24, rock=-12, snap=6, whip=-14, flare=10, shrug=18),
    jolted(2, back=1, up=-2, climb=-8, turn=2, rock=4, snap=6, whip=-6),
]
SHOVE = [armed(jolted(s, **j)) for s in range(3) for j in (
    dict(back=5.5 + s * .5, up=3 + s, climb=20 + 5 * s, yaw=3 + s, turn=-12 - 3 * s, rock=-7, snap=-6, whip=16, flare=8, shrug=12),
    dict(back=5 + s * .5, up=2 + s, climb=12 + 5 * s, yaw=2 + s, turn=-17 - 3 * s, rock=-10 - 2 * s, snap=12, tuck=16, whip=-18, flare=6, shrug=16),
    dict(back=1.6, up=-.6, climb=-3, turn=-2, rock=-2, snap=4, whip=-8),
)]
SHOULDERED = [armed(fn) for fn in LIVING + HURT + CRITICAL]
