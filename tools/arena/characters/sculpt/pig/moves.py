import math
from rig import V, curl, foot, ears

THIGH, SHIN = 11.04, 11.47
STRIDE = [(42, 22, -10), (30, 52, 0), (-16, 20, 40), (-32, 44, 78), (-12, 88, 96), (18, 108, 80), (52, 86, 24), (56, 46, 4)]
LIFT = [-1.6, -3.2, -.9, 1.1]


def hold(p, at, dip=0, yaw=0, support=1):
    a, d = math.radians(yaw), math.radians(dip); fwd = V(math.sin(a) * math.cos(d), -math.cos(a) * math.cos(d), -math.sin(d)); side = V(math.cos(a), math.sin(a), 0); up = side.cross(fwd) * -1
    at = V(*at); p.place('gun', at, fwd, up)
    p.place('hand_ik.R', at - fwd * 2.7 - side * 4.1 - up, fwd + side * .16, up * 1.35 - side); curl(p, '.R', 74, 88, -26)
    if support:
        p.place('hand_ik.L', at - fwd * 2.3 + side * 4.5 - up * 1.7, fwd - side * .32, up * 1.35 + side + fwd * .2); curl(p, '.L', 66, 82, -30)


STATE = [0]
LONG = [False]
JOLT = [None]
STILL = dict(tuck=0, back=0, up=0, climb=0, yaw=0, turn=0, rock=0, snap=0, whip=0, flare=0, shrug=0)
DROOP = [((0, 0, 0), (0, 0, 0)), ((-2, 2, -12), (-16, 6, -18)), ((-34, 12, -14), (-30, 12, -22))]


def brace(p, at, dip=0, yaw=0):
    a, d = math.radians(yaw), math.radians(dip); fwd = V(math.sin(a) * math.cos(d), -math.cos(a) * math.cos(d), -math.sin(d)); side = V(math.cos(a), math.sin(a), 0); up = side.cross(fwd) * -1
    at = V(*at); p.place('gun', at, fwd, up)
    p.place('hand_ik.R', at - fwd * 2.4 - side * 4.0 - up, fwd + side * .16, up * 1.35 - side); curl(p, '.R', 74, 88, -26)
    p.place('hand_ik.L', at + fwd * 6.6 + side * 5.6 - up * 1.4, fwd - side * .45, up * 1.2 + side + fwd * .2); curl(p, '.L', 60, 78, -20)


def aim(p, bob=0, twist=0, lean=11, nod=0, shove=0, reach=-23.8, high=61, roll=0, flap=0, sweep=0):
    s, long, j = STATE[0], LONG[0], JOLT[0] or STILL; lean += 1.5 * s + j['rock']
    blade = ([-32, -28, -24] if long else [-25, -8, 4])[s] + j['turn']; gun, free = [(4, -14), (4, -12), (4, -10)][s] if long else [(10, -8), (4, 0), (6, 6)][s]
    p.turn('root'); p.turn('pelvis', x=lean * .45, y=roll, z=twist, move=(([4.2, 2.6, .8] if long else [0, -.8, -2.2])[s], [1, .4, .4][s] + shove + (0 if long else [0, 1.6, 2.4][s]), bob)); p.turn('clavicle.R', z=gun - j['shrug']); p.turn('clavicle.L', z=free - j['shrug'] * .4)
    p.turn('spine', x=lean * .5 + 3 * s, y=1.5 * s - roll * .7, z=blade * .45 - twist * .75); p.turn('chest', x=lean * .35, y=-roll * .9, z=blade * .55 - twist * .55)
    p.turn('neck', x=-lean * .7 - 8 + j['tuck'] + s, y=2 * s + 12 * long + roll * .3, z=-blade * .55); p.turn('head', x=-lean * .75 - 5 + nod + 1.5 * s + j['snap'], y=5 * s - 9 * long + roll * .3, z=2 * s - twist * .1 - blade * .45); p.turn('tuft', x=j['whip'] * .8 - flap * .5)
    left, right = DROOP[s]; flap *= 1 - .4 * s; ears(p, flap + j['whip'] * (.9 - .3 * s), sweep - abs(j['whip']) * .3, -flap * .5 - j['whip'] * .7, left, right)
    at = ((0, -18.6 + j['back'], 57 - 2 * s + bob * .5 + j['up']) if long else (0, reach + shove + j['back'], high - 4 * s + bob * .5 + j['up']))
    if long:
        brace(p, at, -j['climb'], j['yaw']); p.place('elbow_pole.R', (-34 - j['flare'], 0, 44)); p.place('elbow_pole.L', (30 + j['flare'], -8, 26)); return
    hold(p, at, -j['climb'], j['yaw'], not s); p.place('elbow_pole.R', (-22 - j['flare'], 4, high - 32)); p.place('elbow_pole.L', (36 + j['flare'], 0, high - 38))
    if s:
        p.place('hand_ik.L', (5 - 3 * s, -12 + shove, 45 + bob), (-.9, -.25, .3), (0, -1, .1)); p.place('elbow_pole.L', (34, 0, 40)); curl(p, '.L', 30, 34)


def stand(p):
    aim(p, -2.8); foot(p, '.R', 8.2, 4.8, out=26); foot(p, '.L', 7.8, -4.8, out=12)
    p.place('knee_pole.L', (10, -26, 18)); p.place('knee_pole.R', (-14, -22, 18))


def run(p, i):
    k = i % 4; bob = LIFT[k]; twist = 13 * math.cos((i + .6) / 8 * 2 * math.pi); roll = 7 * math.sin((i + .8) / 8 * 2 * math.pi)
    aim(p, bob, twist, 13, [2, 5, -1, -3][k], roll=roll, flap=[12, 6, -16, -4][k], sweep=[10, 4, 8, 14][k])
    for s, j in (('.L', i), ('.R', (i + 4) % 8)):
        t, n, pitch = STRIDE[j]; t, n = math.radians(t), math.radians(n); side = 1 if s == '.L' else -1
        y = 1.6 - THIGH * math.sin(t) - SHIN * math.sin(t - n) - side * math.sin(math.radians(twist)) * 4.2
        z = 27 + bob - THIGH * math.cos(t) - SHIN * math.cos(t - n)
        if j < 2: z = 4.6
        out = [5.2, 4.9, 5.0, 5.8, 6.8, 7.2, 6.6, 5.7][j]
        foot(p, s, out, y, z - 4.6, pitch, 10); p.place('knee_pole' + s, ((out + .6) * side, -40 + 1.6 - THIGH * math.sin(t), 27))


def limb(p, s, at, along, face): p.place('foot_ik' + s, at, along, face)
def hand(p, s, at, along, face, grip=30): p.place('hand_ik' + s, at, along, face); curl(p, s, grip, grip + 8)
def poles(p, **k):
    for n, at in k.items(): p.place({'el': 'elbow_pole.L', 'er': 'elbow_pole.R', 'kl': 'knee_pole.L', 'kr': 'knee_pole.R'}[n], at)
def body(p, x, y, z, at, spine=(0, 0, 0), chest=(0, 0, 0), neck=(0, 0, 0), head=(0, 0, 0)):
    p.turn('root'); p.turn('pelvis', x, y, z, (at[0], at[1] - .3, at[2] - 28.5)); p.turn('spine', *spine); p.turn('chest', *chest); p.turn('neck', *neck); p.turn('head', *head)


def pivot(p, side):
    aim(p, -3.8, side * 13, 12, 3, roll=-side * 5, flap=4, sweep=6); s, o = ('.L', '.R') if side > 0 else ('.R', '.L')
    foot(p, s, 12, -1, out=36); foot(p, o, 4.4, -4.4, 1.0, 16, out=0); p.place('knee_pole' + s, (side * 21, -24, 18)); p.place('knee_pole' + o, (-side * 5, -28, 18))


def brake(p):
    aim(p, -4.8, 0, 8, 6, -.6, -23.1, flap=-8, sweep=-26); foot(p, '.L', 7.4, -11, 0, -14, 14); foot(p, '.R', 8.6, 6.6, 0, 20, 26)
    p.place('knee_pole.L', (9, -30, 22)); p.place('knee_pole.R', (-13, -24, 16))


def struck(p):
    body(p, -22, 8, 12, (1, 4, 28.5), (-12, 0, 8), (-8, 0, 8), (10, 0, 6), (22, 6, 8)); ears(p, 26, -20, -20)
    hold(p, (-18.4, -8.4, 53), -18, -34, 0); hand(p, '.L', (25, -11, 58), (.5, -.6, .6), (.4, .6, .6)); poles(p, el=(28, 14, 40), er=(-28, 6, 34))
    foot(p, '.R', 7, 4, out=22); limb(p, '.L', (9, -17, 12), (.1, -.7, .7), (0, .5, .8)); poles(p, kl=(12, -28, 36), kr=(-12, -24, 16))


def seated(p):
    body(p, -34, -6, 12, (1, 1, 9.5), (-6, 0, 6), (-4, 0, 6), (14, 0, 0), (18, 0, 10)); ears(p, -22, -14, 24)
    hold(p, (-25, 4, 30), -8, -58, 0); hand(p, '.L', (27, 9, 26), (.8, .3, -.4), (0, .2, 1)); poles(p, el=(30, 30, 26), er=(-32, 28, 24))
    limb(p, '.L', (11, -25, 20), (.1, -.5, 1), (0, 1, .4)); limb(p, '.R', (-9, -25, 14), (-.2, -.7, .8), (0, .8, .6)); poles(p, kl=(15, -16, 50), kr=(-14, -14, 46))


def tipped(p, over=0):
    body(p, -100 - 16 * over, 6 - 12 * over, 14 + 6 * over, (0, -2 + 2 * over, 9 + 3 * over), (8 + 6 * over, 0, 3), (8 + 4 * over, 0, 3), (6 + 8 * over, 0, 6), (-2 + 8 * over, 0, 8)); ears(p, 10 - 24 * over, 30 - 10 * over, -20 + 30 * over)
    hold(p, (-29, 9 - over * 3, 5), 0, -78 + over * 12, 0); hand(p, '.L', (30, 12 + over * 5, 5 + 4 * over), (.9, .2, -.1), (0, 0, 1)); poles(p, el=(26, 24, 26), er=(-28, 24, 26))
    limb(p, '.L', (12 + over, -14 + 7 * over, 30 + over * 2), (.25, -.2, 1), (0, 1, .1)); limb(p, '.R', (-11 - over * 2, -17 + 9 * over, 26 + 5 * over), (-.3, -.45, .9), (0, .9, .3)); poles(p, kl=(20, -22, 40), kr=(-19, -24, 38))


def out_cold(p, stir=0):
    body(p, -90 + stir * 4, 4 + 8 * stir, 12 + 4 * stir, (0, -1, 8.6), (3, 0, 3), (4 + stir * 6, 0, 5), (4 + stir * 14, 0, 8), (-4 + stir * 20, 0, 18 - stir * 14)); ears(p, -6 + 10 * stir, 34 - 24 * stir, -8 - 8 * stir)
    hold(p, (-29, 5, 4), 0, -62, 0); hand(p, '.L', (30 - stir * 12, 18 - stir * 13, 4.4 + stir * 11), (.7 - stir * 1.4, .5, .1), (0, 0, 1)); poles(p, el=(32, 6, 26), er=(-28, 26, 24))
    limb(p, '.L', (18, -21, 5), (.8, -.7, .3), (-.2, .4, 1)); limb(p, '.R', (-14 - stir, -23 + stir * 4, 5), (-.7, -.9, .3), (.2, .3, 1)); poles(p, kl=(30, -6, 26), kr=(-30, -8, 26))


def rolled(p):
    body(p, -66, 48, 30, (2, 2, 11), (18, 0, -6), (16, 0, -8), (12, 0, -6), (16, 0, -6)); ears(p, -14, 16, 14)
    hold(p, (-15.6, 6, 18), 0, -36, 0); hand(p, '.L', (17, -9, 4), (-.2, -1, 0), (0, 0, 1), 6); poles(p, el=(34, 4, 30), er=(-30, 18, 16))
    limb(p, '.L', (12, -21, 5), (.4, -1, 0), (0, 0, 1)); limb(p, '.R', (-6, -18, 5), (-.5, -1, 0), (0, 0, 1)); poles(p, kl=(24, -18, 40), kr=(-16, -20, 44))


def crawling(p):
    body(p, 80, 0, -8, (0, 10, 17), (-4, 0, 3), (-8, 0, 3), (-26, 0, 4), (-26, 0, 4)); ears(p, -10, -26, 16)
    hold(p, (-21, -20, 9), 2, -20, 0); hand(p, '.L', (13, -16, 5.4), (.1, -1, -.15), (.1, 0, 1), 8); poles(p, el=(34, 6, 24), er=(-32, 4, 22))
    limb(p, '.L', (8, 23, 5), (.05, .3, -1), (0, -1, -.3)); limb(p, '.R', (-9, 20, 5), (-.05, .3, -1), (0, -1, -.3)); poles(p, kl=(12, -10, 0), kr=(-13, -12, 0))


def rising(p, k):
    aim(p, -9.5 + 7 * k, 6 - 8 * k, 20 - 8 * k, 4 - 5 * k, 0, -25 + 1.2 * k, 44 + 18 * k, flap=-10 + 14 * k, sweep=-10 + 12 * k); foot(p, '.L', 8, -7.6 + 2 * k, out=16); foot(p, '.R', 8.4, 8.4 - 3 * k, 0, 24 - 24 * k, 24)
    p.place('knee_pole.L', (11, -30, 18)); p.place('knee_pole.R', (-14, -26, 14))


def crouch(p):
    aim(p, -10.5, -12, 26, 10, 1, -26.5, 41, flap=-6, sweep=14); foot(p, '.L', 6.4, -5, out=8); foot(p, '.R', 6.6, 14, 1.5, 38, 8)
    p.place('knee_pole.L', (10, -34, 16)); p.place('knee_pole.R', (-9, -28, 8))


def belly(p, pitch, y, z, reach, high, l, r, lift, back):
    body(p, pitch, 0, 0, (0, y, z), (-2, 0, 0), (-4, 0, 0), (-pitch * .3, 0, 0), (-pitch * .5, 0, 0)); ears(p, lift, back, 6)
    hold(p, (0, reach, high)); poles(p, el=(30, -8, 6), er=(-30, -8, 6))
    for s, k, (x, back_, up, tip) in (('.L', 1, l), ('.R', -1, r)): limb(p, s, (k * x, y + back_, up), (k * .12, math.cos(tip) * .9, math.sin(tip)), (0, math.sin(tip), -math.cos(tip))); p.place('knee_pole' + s, (k * (x + 6), y + 8, -30))


def slide(p):
    aim(p, -10, 9, 20, 2, 1, -25, 43, flap=10, sweep=-16); foot(p, '.L', 9, -11, 0, -6, 18); foot(p, '.R', 9.4, 12, 0, 34, 26)
    p.place('knee_pole.L', (12, -34, 20)); p.place('knee_pole.R', (-15, -26, 8))


FALL = [struck, seated, tipped, lambda p: tipped(p, 1), out_cold, lambda p: out_cold(p, 1), rolled, crawling, lambda p: rising(p, 0), lambda p: rising(p, .6), lambda p: rising(p, 1)]
DASH = [crouch, lambda p: belly(p, 58, 13, 21, -29.5, 27, (5.4, 19, 9, .6), (7, 24, 5, .2), 8, 30), lambda p: belly(p, 82, 17, 10.5, -33.5, 11, (9, 21, 17, 1.7), (8, 25, 10, 1.0), -4, 52), lambda p: belly(p, 88, 16, 9, -32, 9, (13, 21, 6, .1), (12, 24, 7.5, .5), -16, 40), slide, lambda p: rising(p, .5)]
LIVING = [stand] + [lambda p, i=i: run(p, i) for i in range(8)] + [lambda p: pivot(p, -1), lambda p: pivot(p, 1), brake]


def injured(fn, state):
    def pose(p): STATE[0] = state; fn(p); STATE[0] = 0
    return pose


def shot(p):
    body(p, 88, -8, 18, (2, 6, 8.6), (2, 0, 10), (2, 0, 8), (-8, 0, 30), (-4, 34, 44)); ears(p, -6, -10, 6, (0, 0, 0), (10, 30, 0))
    hand(p, '.L', (27, -21, 3.4), (.6, -.9, 0), (0, 0, 1), 12); hand(p, '.R', (-29, 5, 3.4), (-.9, .5, 0), (0, 0, 1), 20); poles(p, el=(36, 6, 24), er=(-26, -24, 24))
    limb(p, '.L', (12, 30, 4.4), (.5, 1, -.2), (.2, -.2, -1)); limb(p, '.R', (-17, 22, 4.4), (-.9, .7, -.2), (0, -.2, -1)); poles(p, kl=(24, 8, 0), kr=(-40, 2, 0))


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
    dict(back=5 + s * .5, up=2 + s, climb=12 + 5 * s, yaw=2 + s, turn=-17 - 3 * s, rock=-10 - 2 * s, snap=3, tuck=9, whip=-18, flare=6, shrug=16),
    dict(back=1.6, up=-.6, climb=-3, turn=-2, rock=-2, snap=4, whip=-8),
)]
SHOULDERED = [armed(fn) for fn in LIVING + HURT + CRITICAL]
