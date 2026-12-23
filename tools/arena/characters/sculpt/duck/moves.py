import math
from rig import V, curl, foot, tail

THIGH, SHIN = 14.75, 15.3
STRIDE = [(29, 20, -20), (23, 50, 0), (-22, 20, 42), (-29, 44, 92), (-8, 88, 116), (20, 108, 88), (52, 86, 6), (46, 42, -14)]
LIFT = [-2.4, -3.6, -1.2, .8]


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
JOLT = [None]
STILL = dict(tuck=0, back=0, up=0, climb=0, yaw=0, turn=0, rock=0, snap=0, whip=0, flare=0, shrug=0)


def brace(p, at, dip=0, yaw=0):
    a, d = math.radians(yaw), math.radians(dip); fwd = V(math.sin(a) * math.cos(d), -math.cos(a) * math.cos(d), -math.sin(d)); side = V(math.cos(a), math.sin(a), 0); up = side.cross(fwd) * -1
    at = V(*at); p.place('gun', at, fwd, up)
    p.place('hand_ik.R', at - fwd * 2.6 - side * 3.7 - up, fwd + side * .16, up * 1.35 - side); curl(p, '.R', 74, 88, -26)
    p.place('hand_ik.L', at + fwd * 7.4 + side * 5.3 - up * 1.4, fwd - side * .45, up * 1.2 + side + fwd * .2); curl(p, '.L', 60, 78, -20)


def aim(p, bob=0, twist=0, lean=8, nod=0, shove=0, reach=-24, high=60, roll=0, sway=0, peck=0):
    s, long, j = STATE[0], LONG[0], JOLT[0] or STILL; lean += 3 * s + j['rock']; lift = max(0, lean - 13) * 1.1
    blade = ([-34, -30, -26] if long else [-26, -8, 4])[s] + j['turn']; gun, free = [(4, -14), (4, -12), (4, -10)][s] if long else [(10, -8), (4, 0), (6, 6)][s]
    p.turn('root'); p.turn('pelvis', x=lean * .45, y=roll, z=twist, move=((2.4 if long else 0) + sway - 1.0 * (s > 0), -.5 * (not long) + shove + (0 if long else [0, 2.6, 3.2][s]), bob)); p.turn('clavicle.R', z=gun - j['shrug']); p.turn('clavicle.L', z=free - j['shrug'] * .4)
    p.turn('spine', x=lean * .5 + 3 * s, y=1.5 * s - roll * .3, z=blade * .45 - twist * .75); p.turn('chest', x=lean * .35, y=roll * .4, z=blade * .55 - twist * .55)
    p.turn('neck1', x=-26 + 4 * s - lift + j['tuck'] + peck, y=2 * s + 9 * long - roll * .5, z=-blade * .4); p.turn('neck2', x=-10 + 2 * s + peck * .5, y=2 * s + 6 * long - roll * .4, z=-blade * .3); p.turn('neck3', x=18 - 3 * s - peck * .6, z=-blade * .2)
    p.turn('head', x=9 - lean * .4 + nod + 3 * s + lift * .7 + j['snap'] - peck * .7, y=5 * s - 9 * long - roll * .3, z=6 * s - twist * .1 - blade * .1); p.turn('crest', x=-nod * 1.6 + j['whip'], z=-twist * .5, y=-roll * .6)
    at = ((0, -16 + j['back'], 57 - 2 * s + bob * .5 + j['up']) if long else (0, reach + shove + j['back'], high - 4 * s + bob * .5 + j['up']))
    if long:
        brace(p, at, -j['climb'], j['yaw']); p.place('elbow_pole.R', (-34 - j['flare'], 0, 44)); p.place('elbow_pole.L', (30 + j['flare'], -8, 26)); return
    hold(p, at, -j['climb'], j['yaw'], not s); p.place('elbow_pole.R', (-20 - j['flare'], 4, high - 32)); p.place('elbow_pole.L', (34 + j['flare'], 0, high - 38))
    if s:
        p.place('hand_ik.L', (3.5 - 2.5 * s, -9.6 + shove, 46 + bob), (-.9, -.25, .3), (0, -1, .1)); p.place('elbow_pole.L', (32, 0, 40)); curl(p, '.L', 30, 34)


def stand(p):
    aim(p, -3.4); foot(p, '.R', 7.4, 5.2, out=32); foot(p, '.L', 7, -5.2, out=14); tail(p, 6)
    p.place('knee_pole.L', (9, -26, 20)); p.place('knee_pole.R', (-14, -22, 20))


def run(p, i):
    k = i % 4; bob = LIFT[k]; beat = (i + .6) / 8 * 2 * math.pi; twist = 13 * math.cos(beat); over = math.cos(beat - .9)
    aim(p, bob, twist, 11, [3, 6, -2, -4][k], roll=7 * over, sway=1.7 * over, peck=[8, 2, -8, -2][k]); tail(p, [10, 2, 14, 22][k], -16 * over)
    for s, j in (('.L', i), ('.R', (i + 4) % 8)):
        t, n, pitch = STRIDE[j]; t, n = math.radians(t), math.radians(n); side = 1 if s == '.L' else -1
        y = 1.6 - THIGH * math.sin(t) - SHIN * math.sin(t - n) - side * math.sin(math.radians(twist)) * 3.1
        z = 34.5 + bob - THIGH * math.cos(t) - SHIN * math.cos(t - n)
        if j < 2: z = 4.6
        wide = [0, 0, .2, .8, 2.2, 2.8, 1.8, .6][j]
        foot(p, s, 4.0 + wide, y, z - 4.6, pitch, [12, 12, 14, 18, 26, 26, 18, 12][j]); p.place('knee_pole' + s, ((5.4 + wide * 1.6) * side, -40 + 1.6 - THIGH * math.sin(t), 30))


def limb(p, s, at, along, face): p.place('foot_ik' + s, at, along, face)
def hand(p, s, at, along, face, grip=30): p.place('hand_ik' + s, at, along, face); curl(p, s, grip, grip + 8)
def poles(p, **k):
    for n, at in k.items(): p.place({'el': 'elbow_pole.L', 'er': 'elbow_pole.R', 'kl': 'knee_pole.L', 'kr': 'knee_pole.R'}[n], at)
def body(p, x, y, z, at, spine=(0, 0, 0), chest=(0, 0, 0), neck=(0, 0, 0), head=(0, 0, 0), crest=0):
    p.turn('root'); p.turn('pelvis', x, y, z, (at[0], at[1] - .3, at[2] - 36)); p.turn('spine', *spine); p.turn('chest', *chest)
    for n in ('neck1', 'neck2', 'neck3'): p.turn(n, *(a / 3 for a in neck))
    p.turn('head', *head); p.turn('crest', x=crest)


def pivot(p, side):
    aim(p, -4.4, side * 14, 9, 3, roll=-side * 9, sway=-side * 1.4); s, o = ('.L', '.R') if side > 0 else ('.R', '.L'); tail(p, 10, side * 24)
    foot(p, s, 12, -1.5, out=40); foot(p, o, 3.6, -5, 1.6, 22, out=2)
    p.place('knee_pole' + s, (side * 22, -24, 20)); p.place('knee_pole' + o, (-side * 4, -28, 20))


def brake(p):
    aim(p, -5.6, 0, 1, 5, -1.6, -22.4, peck=6); foot(p, '.L', 7, -14, 0, -26, 16); foot(p, '.R', 8, -6, 0, -20, 24); tail(p, -22)
    p.place('knee_pole.L', (8, -34, 24)); p.place('knee_pole.R', (-12, -30, 22))


def struck(p):
    body(p, -22, -8, -12, (0, 4, 33), (-12, 0, -8), (-10, 0, -8), (-10, 0, -8), (-16, 0, -10), 26); tail(p, 20)
    hold(p, (-18, -1.4, 57.4), -24, -40, 0); hand(p, '.L', (22, -4, 62), (.6, -.4, .7), (.3, .7, .6)); poles(p, el=(28, 14, 42), er=(-28, 8, 36))
    foot(p, '.L', 6, 2, out=24); limb(p, '.R', (-9, -21, 13), (-.2, -.6, .8), (0, .5, .8)); poles(p, kl=(12, -24, 18), kr=(-11, -28, 40))


def airborne(p):
    body(p, -38, 0, -8, (0, 4, 25), (-4, 0, -4), (4, 0, -4), (20, 0, 0), (10, 0, -8), -20); tail(p, 30)
    hold(p, (-23, 0, 47), -18, -56, 0); hand(p, '.L', (25.5, 1, 51), (.8, -.2, .6), (0, .3, 1)); poles(p, el=(30, 26, 34), er=(-30, 26, 34))
    limb(p, '.L', (12, -25, 33), (.3, -.35, 1), (0, 1, .4)); limb(p, '.R', (-11, -26, 27), (-.3, -.5, .9), (0, .9, .5)); poles(p, kl=(17, -18, 62), kr=(-17, -18, 58))


def rump(p):
    body(p, -34, 0, -6, (0, 3, 6.4), (10, 0, 0), (12, 0, -2), (22, 0, 0), (18, 0, 6), 34); tail(p, 50)
    hold(p, (-25, 4, 14), -14, -72, 0); hand(p, '.L', (25, 7, 10), (.8, .3, -.4), (.3, .2, 1)); poles(p, el=(34, 24, 30), er=(-34, 24, 30))
    limb(p, '.L', (14, -25, 20), (.5, -.3, 1), (.2, 1, .3)); limb(p, '.R', (-14, -25, 17), (-.5, -.4, 1), (-.2, 1, .4)); poles(p, kl=(24, -10, 50), kr=(-24, -10, 46))


def toppled(p):
    body(p, -92, 0, -10, (0, -1, 7), (0, 0, -4), (-2, 0, -4), (16, 0, -4), (-6, 0, -8), -10); tail(p, 0)
    hold(p, (-28, 9, 5), 0, -88, 0); hand(p, '.L', (28, 13, 4), (.9, .2, 0), (0, 0, 1)); poles(p, el=(26, 26, 26), er=(-26, 24, 26))
    limb(p, '.L', (12, -11, 34), (.4, .1, 1), (0, 1, 0)); limb(p, '.R', (-12, -14, 30), (-.4, 0, 1), (0, 1, .1)); poles(p, kl=(20, -30, 34), kr=(-20, -32, 30))


def out_cold(p, stir=0):
    body(p, -90 + stir * 8, 0, -12, (0, -1, 6.6), (2 + stir * 6, 0, -4), (4 + stir * 8, 0, -6), (4 + stir * 34, 0, -14), (-6 + stir * 20, 0, -30 + stir * 22), 8 - stir * 20); tail(p, 0)
    hold(p, (-28, 8, 4), 0, -84 + stir * 10, 0); hand(p, '.L', (28 - stir * 8, 15 - stir * 9, 4 + stir * 2), (.8, .5 - stir * .8, .1), (0, 0, 1)); poles(p, el=(28, 8, 26), er=(-26, 26, 24))
    limb(p, '.L', (17 - stir * 5, -28 + stir * 7, 4.6), (.8, -.5, .5), (-.2, .4, 1)); limb(p, '.R', (-16, -28, 4.6), (-.8, -.5, .5), (.2, .4, 1)); poles(p, kl=(26, -10, 46), kr=(-26, -10, 44))


def rocked(p):
    body(p, -26, 0, 4, (0, 3, 7), (18, 0, 0), (16, 0, 0), (2, 0, 6), (4, 0, 16), -26); tail(p, 40, 14)
    hold(p, (-19, -13, 24), 6, -34, 0); hand(p, '.L', (17, 10, 6), (.5, .8, -.1), (0, 0, 1), 6); poles(p, el=(34, 20, 24), er=(-30, 6, 16))
    foot(p, '.L', 10, -19, 0, -20, 22); foot(p, '.R', 10, -17, 0, -6, 24); poles(p, kl=(20, -14, 50), kr=(-20, -14, 50))


def squatting(p):
    body(p, 30, 0, -4, (0, 5, 15), (12, 0, 0), (6, 0, 2), (-26, 0, -8), (-6, 0, -20), 14); tail(p, 30, -18)
    hold(p, (-5, -25, 30), 10, -12, 0); hand(p, '.L', (12, -13, 9), (.1, -.9, -.4), (.2, 0, 1), 8); poles(p, el=(34, -2, 26), er=(-28, 4, 22))
    foot(p, '.L', 9, -5, out=28); foot(p, '.R', 9, -3, out=30); poles(p, kl=(26, -34, 20), kr=(-26, -34, 20))


def rising(p, k):
    aim(p, -12 + 9 * k, 5 - 7 * k, 26 - 16 * k, 8 - 10 * k, 0, -22.8 - 1.2 * k, 45 + 15 * k, roll=(1 - k) * 5); foot(p, '.L', 8, -6 + k, out=22 - 8 * k); foot(p, '.R', 8, 3 + 2 * k, out=30); tail(p, 26 - 20 * k, 10 - 10 * k)
    p.place('knee_pole.L', (18 - 8 * k, -30, 20)); p.place('knee_pole.R', (-20 + 6 * k, -28, 18))


def crouch(p):
    aim(p, -13, -8, 34, 8, 3, -26, 42); foot(p, '.L', 6, -2, 0, 10, 14); foot(p, '.R', 6, 11, 1.2, 34, 16); tail(p, 34)
    p.place('knee_pole.L', (12, -34, 18)); p.place('knee_pole.R', (-12, -28, 10))


def flight(p, flat, reach, kick, wave=0):
    body(p, 38 + 40 * flat, wave * 5, 0, (0, 10 + 5 * flat, 28 - 4 * flat), (5, 0, 0), (2, 0, 0), (-30 - 32 * flat, 0, 0), (8 - 8 * flat, 0, 0), -6 - 10 * flat); tail(p, 10 - 24 * flat, wave * 16)
    hold(p, (0, -26 - reach, 32 - 7 * flat)); elbows(p, 24, 8, -14)
    l, r = kick; y = 9 - 4 * flat; limb(p, '.L', (5.4, y + l[0], l[1]), (.14, 1, .3), (0, .3, -1)); limb(p, '.R', (-5.6, y + r[0], r[1]), (-.14, 1, .36), (0, .36, -1)); poles(p, kl=(8, 12, -30), kr=(-8, 12, -30))


def splashdown(p):
    aim(p, -17, 0, -2, 10, 5, -21, 44.5, peck=4); foot(p, '.L', 8.6, -19, 2.2, -38, 14); foot(p, '.R', 8.6, -17, 1.4, -34, 14); tail(p, -30)
    p.place('knee_pole.L', (16, -16, 60)); p.place('knee_pole.R', (-16, -16, 60)); elbows(p, 34, 26, 2)


def skid(p):
    aim(p, -14, 6, 10, 6, 3, -23.8, 43, roll=-5); foot(p, '.L', 9, -14, 0, -20, 22); foot(p, '.R', 9.4, -9, 0, -8, 30); tail(p, 16, 14)
    p.place('knee_pole.L', (20, -34, 30)); p.place('knee_pole.R', (-24, -30, 26)); elbows(p, 32, 20, 2)


FALL = [struck, airborne, rump, toppled, out_cold, lambda p: out_cold(p, 1), rocked, squatting, lambda p: rising(p, 0), lambda p: rising(p, .6), lambda p: rising(p, 1)]
DASH = [crouch, lambda p: flight(p, .3, 1.5, ((18, 11), (26, 6)), .4), lambda p: flight(p, 1, 3, ((33, 20), (37, 23))), splashdown, skid, lambda p: rising(p, .5)]
LIVING = [stand] + [lambda p, i=i: run(p, i) for i in range(8)] + [lambda p: pivot(p, -1), lambda p: pivot(p, 1), brake]


def injured(fn, state):
    def pose(p): STATE[0] = state; fn(p); STATE[0] = 0
    return pose


def shot(p):
    body(p, -90, 6, -24, (-1, 3, 6.6), (2, 0, -10), (4, 0, -8), (6, 0, -22), (-6, 0, -46), 8); tail(p, 0)
    hand(p, '.L', (25, -2, 4), (1, -.5, 0), (0, 0, -1), 12); hand(p, '.R', (-24, 16, 4), (-.7, .8, 0), (0, 0, -1), 18); poles(p, el=(30, 20, 22), er=(-28, -8, 22))
    limb(p, '.L', (12, -26, 4.4), (.9, -.5, .3), (-.2, .3, 1)); limb(p, '.R', (-19, -19, 4.4), (-1, -.1, .4), (.2, .3, 1)); poles(p, kl=(30, -8, 30), kr=(-24, -26, 40))


HURT = [injured(fn, 1) for fn in LIVING]
CRITICAL = [injured(fn, 2) for fn in LIVING]


def armed(fn):
    def pose(p): LONG[0] = True; fn(p); LONG[0] = False
    return pose


def jolted(state, **j):
    def pose(p): STATE[0], JOLT[0] = state, STILL | j; stand(p); STATE[0], JOLT[0] = 0, None
    return pose


"""a shot travels: hands and muzzle first, then elbows and the gun shoulder, then the back, the bill and last the crest; the third pose pushes past the aim"""
KICK = [
    jolted(0, back=6, up=4.5, climb=34, yaw=5, turn=-7, rock=-4, snap=-6, whip=16, flare=16, shrug=10),
    jolted(0, back=5.4, up=2.4, climb=17, yaw=3, turn=-10, rock=-9, snap=10, whip=-22, flare=12, shrug=14),
    jolted(0, back=0, up=-1.2, climb=-4, turn=3, rock=3, snap=3, whip=-8),
    jolted(1, back=7, up=8, climb=46, yaw=9, turn=-14, rock=-6, snap=-7, whip=16, flare=14, shrug=14),
    jolted(1, back=7.4, up=4.5, climb=26, yaw=6, turn=-18, rock=-9, snap=9, whip=-20, flare=10, shrug=16),
    jolted(1, back=.6, up=-1, climb=-5, turn=3, rock=3, snap=4, whip=-8),
    jolted(2, back=8, up=10, climb=54, yaw=14, turn=-20, rock=-9, snap=-9, whip=18, flare=14, shrug=16),
    jolted(2, back=9, up=6, climb=32, yaw=10, turn=-24, rock=-12, snap=7, whip=-20, flare=10, shrug=18),
    jolted(2, back=1, up=-2, climb=-8, turn=2, rock=4, snap=6, whip=-8),
]
SHOVE = [armed(jolted(s, **j)) for s in range(3) for j in (
    dict(back=5.5 + s * .5, up=3 + s, climb=20 + 5 * s, yaw=3 + s, turn=-12 - 3 * s, rock=-7, snap=-7, whip=18, flare=8, shrug=12),
    dict(back=5 + s * .5, up=2 + s, climb=12 + 5 * s, yaw=2 + s, turn=-17 - 3 * s, rock=-10 - 2 * s, snap=12, tuck=14, whip=-24, flare=6, shrug=16),
    dict(back=1.6, up=-.6, climb=-3, turn=-2, rock=-2, snap=4, whip=-10),
)]
SHOULDERED = [armed(fn) for fn in LIVING + HURT + CRITICAL]
