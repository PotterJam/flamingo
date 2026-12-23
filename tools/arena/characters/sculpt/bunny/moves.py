import math
from rig import V, curl, foot, ears

THIGH, SHIN = 14.75, 15.3
STRIDE = [(34, 22, -10), (26, 64, 0), (-30, 14, 56), (-34, 40, 88), (-14, 104, 100), (26, 128, 84), (74, 106, 16), (58, 36, -4)]
LIFT = [-1.4, -5.4, -.4, 3.4]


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


CARRY = [dict(up=28, out=0, bend=4), dict(up=18, out=3, bend=8, left=(0, -4, 0), right=(-10, 24, 34)), dict(up=8, out=2, bend=14, left=(8, -14, 6), right=(-16, 50, 30))]


def aim(p, bob=0, twist=0, lean=9, nod=0, shove=0, reach=-23.6, high=62, flick=(0, 0, 0)):
    s, long, j = STATE[0], LONG[0], JOLT[0] or STILL; lean += 3 * s + j['rock']
    blade = ([-34, -30, -26] if long else [-26, -8, 4])[s] + j['turn']; gun, free = [(4, -14), (4, -12), (4, -10)][s] if long else [(10, -8), (4, 0), (6, 6)][s]
    p.turn('root'); p.turn('pelvis', x=lean * .45, z=twist, move=(1.4 if long else 0, .4 - .9 * (not s and not long) + shove + (0 if long else [0, 1.6, 2.4][s]), bob)); p.turn('clavicle.R', z=gun - j['shrug']); p.turn('clavicle.L', z=free - j['shrug'] * .4)
    p.turn('spine', x=lean * .5 + 2 * s, y=1.5 * s, z=blade * .45 - twist * .75); p.turn('chest', x=lean * .35, z=blade * .55 - twist * .55)
    p.turn('neck1', x=-10 + 2 * s + j['tuck'], y=2 * s + 5 * long, z=-blade * .4); p.turn('neck2', x=-6, y=2 * s + 4 * long, z=-blade * .3); p.turn('neck3', x=2, z=-blade * .2)
    p.turn('head', x=-lean * .35 - 17 + nod + 5 * s + j['snap'], y=5 * s - 5 * long, z=6 * s - twist * .1 - blade * .1); p.turn('crest', x=-nod * 1.6 + j['whip'] * .6)
    c = CARRY[s]; u, o, b = flick; ears(p, c['up'] + u + j['whip'], c['out'] + o, c['bend'] + b - j['whip'] * .8, c.get('left', (0, 0, 0)), c.get('right', (0, 0, 0)))
    at = ((0, -16 + j['back'], 58 - 2 * s + bob * .5 + j['up']) if long else (0, reach + shove + j['back'], high - 4 * s + bob * .5 + j['up']))
    if long:
        brace(p, at, -j['climb'], j['yaw']); p.place('elbow_pole.R', (-34 - j['flare'], 0, 44)); p.place('elbow_pole.L', (30 + j['flare'], -8, 26)); return
    hold(p, at, -j['climb'], j['yaw'], not s); p.place('elbow_pole.R', (-20 - j['flare'], 4, high - 32)); p.place('elbow_pole.L', (34 + j['flare'], 0, high - 38))
    if s:
        p.place('hand_ik.L', (3.5 - 2.5 * s, -9 + shove, 46 + bob), (-.9, -.25, .3), (0, -1, .1)); p.place('elbow_pole.L', (32, 0, 40)); curl(p, '.L', 30, 34)


def stand(p):
    aim(p, -4.6); foot(p, '.R', 7, 5.6, 1.2, 14, 26); foot(p, '.L', 6.4, -5.4, out=8)
    p.place('knee_pole.L', (9, -26, 20)); p.place('knee_pole.R', (-13, -22, 20))


def run(p, i):
    k = i % 4; bob = LIFT[k]; twist = 13 * math.cos((i + .6) / 8 * 2 * math.pi); sway = 5 * math.sin((i + 1) / 4 * math.pi)
    aim(p, bob, twist, 11, [3, 6, -2, -4][k], flick=([4, 20, 8, 12][k], [2, 7 - 5 * (STATE[0] == 2), 0, -5][k], [12, -18, -12, 9][k]))
    for s, j in (('.L', i), ('.R', (i + 4) % 8)):
        t, n, pitch = STRIDE[j]; t, n = math.radians(t), math.radians(n); side = 1 if s == '.L' else -1
        y = 1.6 - THIGH * math.sin(t) - SHIN * math.sin(t - n) - side * math.sin(math.radians(twist)) * 3.1
        z = 34.5 + bob - THIGH * math.cos(t) - SHIN * math.cos(t - n)
        if j < 2: z = 4.6
        foot(p, s, 3.9, y, z - 4.6, pitch, 5); p.place('knee_pole' + s, (4.8 * side, -40 + 1.6 - THIGH * math.sin(t), 30))


def limb(p, s, at, along, face): p.place('foot_ik' + s, at, along, face)
def hand(p, s, at, along, face, grip=30): p.place('hand_ik' + s, at, along, face); curl(p, s, grip, grip + 8)
def poles(p, **k):
    for n, at in k.items(): p.place({'el': 'elbow_pole.L', 'er': 'elbow_pole.R', 'kl': 'knee_pole.L', 'kr': 'knee_pole.R'}[n], at)
def body(p, x, y, z, at, spine=(0, 0, 0), chest=(0, 0, 0), neck=(0, 0, 0), head=(0, 0, 0), crest=0):
    p.turn('root'); p.turn('pelvis', x, y, z, (at[0], at[1] - .3, at[2] - 36)); p.turn('spine', *spine); p.turn('chest', *chest)
    for n in ('neck1', 'neck2', 'neck3'): p.turn(n, *(a / 3 for a in neck))
    p.turn('head', *head); p.turn('crest', x=crest)


def pivot(p, side):
    aim(p, -5.4, side * 12, 11, 3, flick=(6, 0, 4)); s, o = ('.L', '.R') if side > 0 else ('.R', '.L')
    c = CARRY[STATE[0]]; swing = lambda k, q: tuple(a + b for a, b in zip(c.get(q, (0, 0, 0)), (0, 7 * k, 6)))
    ears(p, c['up'] + 6, c['out'], c['bend'] + 6, swing(side, 'left'), swing(-side, 'right'))
    foot(p, s, 11.5, -1.5, out=34); foot(p, o, 3.2, -5, 1.2, 18, out=-4)
    p.place('knee_pole' + s, (side * 20, -24, 20)); p.place('knee_pole' + o, (-side * 4, -28, 20))


def brake(p):
    aim(p, -6.4, 0, 2, 7, -2, -21.4, flick=(46 - 22 * (STATE[0] == 2), -4 - 16 * (STATE[0] == 2), -30)); foot(p, '.L', 6, -13, 0, -14, 10); foot(p, '.R', 7.4, 8, 0, 20, 22)
    p.place('knee_pole.L', (7, -30, 24)); p.place('knee_pole.R', (-11, -24, 18))


def struck(p):
    body(p, -22, 8, 14, (1, 4, 31), (-12, 0, 8), (-10, 0, 10), (16, 0, 10), (24, 8, 10), -20); ears(p, 58, 4, -46, right=(8, 14, -14))
    hold(p, (-19.2, -11.8, 56), -18, -34, 0); hand(p, '.L', (24, -12, 60), (.5, -.6, .6), (.4, .6, .6)); poles(p, el=(26, 14, 40), er=(-26, 6, 34))
    foot(p, '.R', 5, 3, out=20); limb(p, '.L', (7, -19, 14), (.1, -.7, .7), (0, .5, .8)); poles(p, kl=(9, -28, 40), kr=(-9, -24, 18))


def airborne(p):
    body(p, -62, 10, 14, (1, 1, 27), (6, 0, 6), (6, 0, 6), (24, 0, 0), (22, 0, 12), -16); ears(p, 34, 42, -20, right=(-6, 10, 20))
    hold(p, (-24, 2, 40), -10, -62, 0); hand(p, '.L', (27, 8, 42), (.8, -.3, .5), (0, .3, 1)); poles(p, el=(28, 30, 20), er=(-30, 28, 20))
    limb(p, '.L', (9, -25, 43), (.1, -.2, 1), (0, 1, .2)); limb(p, '.R', (-5, -27, 38), (-.1, -.3, 1), (0, 1, .3)); poles(p, kl=(12, -18, 70), kr=(-8, -14, 68))


def landed(p, skid=0):
    body(p, -94 + skid * 6, 10 - skid * 6, 20 + skid * 8, (1, -3 + skid * 2, 7), (4, 0, 4), (6, 0, 4), (4 + 16 * skid, 0, 8), (-10 + 20 * skid, 0, 12), 10 - 20 * skid)
    ears(p, -6 + 34 * skid, 20 + 18 * skid, 4 - 30 * skid, right=(0, 14, 10))
    hold(p, (-28, 8 - skid * 4, 5), 0, -78 + skid * 14, 0); hand(p, '.L', (30, 14 + skid * 4, 4), (.9, .2, -.1), (0, 0, 1)); poles(p, el=(24, 24, 26), er=(-26, 24, 26))
    limb(p, '.L', (12, -25 - skid * 5, 28 - skid * 18), (.2, -.5, 1), (0, 1, .5)); limb(p, '.R', (-6, -24, 20 - skid * 13), (-.3, -.8, .5 - skid * .4), (0, .4, 1)); poles(p, kl=(16, -10, 60), kr=(-14, -8, 58))


def out_cold(p, stir=0):
    body(p, -90, 6, 30, (1, -1, 6.4), (2, 0, 4), (4 + stir * 6, 0, 6), (8 + stir * 16, 0, 14), (-6 + stir * 18, 0, 24 - stir * 12), 0)
    ears(p, -4 + stir * 10, 30 - stir * 14, 0, left=(stir * 34, 0, -stir * 40), right=(0, 34, 12))
    hold(p, (-28, 4, 4), 0, -62, 0); hand(p, '.L', (28 - stir * 12, 22 - stir * 14, 4 + stir * 9), (.7 - stir * 1.4, .6, .1), (0, 0, 1)); poles(p, el=(30, 6, 26), er=(-26, 26, 24))
    limb(p, '.L', (17, -30, 4.4), (.7, -.8, .4), (-.2, .4, 1)); limb(p, '.R', (0, -21 + stir * 2, 4.6), (-.3, -1, 0), (0, 0, 1)); poles(p, kl=(24, -10, 50), kr=(-16, -8, 60))


def coiled(p):
    body(p, -122, 0, 12, (0, 1, 13), (22, 0, 0), (18, 0, 0), (26, 0, 0), (18, 0, 6), -10); ears(p, 14, 44, -18)
    hold(p, (-22, 6, 12), 0, -44, 0); hand(p, '.L', (19, 18, 2.6), (.6, .7, 0), (0, 0, 1), 6); poles(p, el=(38, 22, 20), er=(-28, 18, 16))
    limb(p, '.L', (6, -4, 36), (.1, -.2, 1), (0, 1, .2)); limb(p, '.R', (-6, -3, 35), (-.1, -.2, 1), (0, 1, .2)); poles(p, kl=(12, 26, 44), kr=(-12, 26, 44))


def sprung(p):
    body(p, -52, 0, 4, (0, 1, 25), (-20, 0, 0), (-16, 0, 0), (10, 0, 0), (20, 0, 0), -20); ears(p, 40, 22, -40)
    hold(p, (-19, -6, 40), 0, -34, 0); hand(p, '.L', (21, 6, 34), (.6, .1, .3), (0, 0, 1), 6); poles(p, el=(34, 24, 30), er=(-28, 20, 26))
    limb(p, '.L', (6, -24, 12), (.1, -1, -.1), (0, -.1, 1)); limb(p, '.R', (-6, -23, 11), (-.1, -1, -.1), (0, -.1, 1)); poles(p, kl=(9, -30, 50), kr=(-9, -30, 50))


def touchdown(p):
    body(p, 20, 0, -6, (0, 5, 17), (16, 0, 4), (12, 0, 4), (-26, 0, 2), (-8, 0, 0), 10); ears(p, 54, 6, -34, right=(-6, 10, 10))
    hold(p, (-5, -24, 32), 8, -12, 0); hand(p, '.L', (13, -13, 6), (-.1, -1, -.2), (.1, -.2, 1), 6); poles(p, el=(30, 4, 26), er=(-26, 2, 24))
    foot(p, '.L', 7, -5, out=16); foot(p, '.R', 7, -2, out=18); poles(p, kl=(17, -34, 22), kr=(-17, -34, 22))


def rising(p, k):
    aim(p, -14 + 10 * k, 6 - 8 * k, 20 - 11 * k, 6 - 7 * k, 0, -22.5 - 1.5 * k, 46 + 16 * k, flick=(24 - 30 * k, 4 - 5 * k, -20 + 26 * k)); foot(p, '.L', 6.6, -8 + 2 * k, out=12); foot(p, '.R', 7, 7 - 2 * k, 0, 24 - 14 * k, 22)
    p.place('knee_pole.L', (9, -30, 20)); p.place('knee_pole.R', (-12, -26, 16))


def crouch(p):
    aim(p, -14, -4, 30, 0, 4, -26, 42, flick=(-16, -10, 6)); foot(p, '.L', 6, 2, 1.5, 24, 6); foot(p, '.R', 6, 8, 1.5, 34, 6)
    p.place('knee_pole.L', (11, -34, 18)); p.place('knee_pole.R', (-11, -30, 14))


def leap(p, flat, reach, kick, wave=0, apart=4.6):
    body(p, 42 + 34 * flat, 0, 0, (0, 11 + 4 * flat, 28 - 3 * flat), (6, 0, 0), (2, 0, 0), (-40 - 22 * flat, 0, 0), (-4 - 14 * flat, 0, 0), -14 - 10 * flat); ears(p, -18 - 8 * flat, -14 - wave * 6, 10 + wave * 14)
    hold(p, (0, -25 - reach, 33 - 7 * flat)); elbows(p, 22, 8, -14)
    l, r = kick; y = 9 - 4 * flat; limb(p, '.L', (apart, y + l[0], l[1]), (.05, .3, -1), (0, -1, -.3)); limb(p, '.R', (-apart, y + r[0], r[1]), (-.05, .3, -1), (0, -1, -.3)); poles(p, kl=(7, 12, -30), kr=(-7, 12, -30))


def tucked(p):
    body(p, 38, 0, 0, (0, 9, 25), (26, 0, 0), (18, 0, 0), (-42, 0, 0), (-12, 0, 0), 8); ears(p, 22, 6, -14)
    hold(p, (0, -25, 36)); elbows(p, 24, 10, -10)
    limb(p, '.L', (9, -6, 9), (.2, -1, .25), (0, .25, 1)); limb(p, '.R', (-9, -4, 9), (-.2, -1, .25), (0, .25, 1)); poles(p, kl=(20, -30, 34), kr=(-20, -30, 34))


def skid(p):
    aim(p, -13, 6, 8, 4, 3, -21.5, 46, flick=(44, 2, -34)); foot(p, '.L', 8, -12, 0, -8, 12); foot(p, '.R', 9, -4, 0, 10, 24)
    p.place('knee_pole.L', (13, -34, 22)); p.place('knee_pole.R', (-17, -30, 16))


FALL = [struck, airborne, landed, lambda p: landed(p, 1), out_cold, lambda p: out_cold(p, 1), coiled, sprung, touchdown, lambda p: rising(p, .35), lambda p: rising(p, .9)]
DASH = [crouch, lambda p: leap(p, .4, 2, ((20, 10), (23, 8)), .3), lambda p: leap(p, 1, 4, ((33, 22), (35, 24)), 0, 3.6), tucked, skid, lambda p: rising(p, .6)]
LIVING = [stand] + [lambda p, i=i: run(p, i) for i in range(8)] + [lambda p: pivot(p, -1), lambda p: pivot(p, 1), brake]


def injured(fn, state):
    def pose(p): STATE[0] = state; fn(p); STATE[0] = 0
    return pose


def shot(p):
    body(p, 86, -10, 24, (2, 5, 7), (4, 0, 14), (4, 0, 10), (-10, 0, 24), (-4, 0, 34), 6); ears(p, -14, 24, 6, right=(6, 40, 20))
    hand(p, '.L', (27, -20, 3), (.6, -.9, 0), (0, 0, 1), 12); hand(p, '.R', (-21, -8, 3), (-.9, .3, 0), (0, 0, 1), 20); poles(p, el=(34, 8, 24), er=(-24, -26, 24))
    limb(p, '.L', (13, 31, 4), (.5, 1, -.2), (.2, -.2, -1)); limb(p, '.R', (-12, 26, 4), (-.8, .8, -.2), (0, -.2, -1)); poles(p, kl=(26, 6, 0), kr=(-34, 4, 0))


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
    jolted(0, back=6, up=4.5, climb=34, yaw=5, turn=-7, rock=-4, snap=-5, whip=20, flare=16, shrug=10),
    jolted(0, back=5.4, up=2.4, climb=17, yaw=3, turn=-10, rock=-8, snap=9, whip=9, flare=12, shrug=14),
    jolted(0, back=0, up=-1.2, climb=-4, turn=3, rock=3, snap=3, whip=-6),
    jolted(1, back=7, up=8, climb=46, yaw=9, turn=-14, rock=-6, snap=-6, whip=20, flare=14, shrug=14),
    jolted(1, back=7.4, up=4.5, climb=26, yaw=6, turn=-18, rock=-9, snap=8, whip=12, flare=10, shrug=16),
    jolted(1, back=.6, up=-1, climb=-5, turn=3, rock=3, snap=4, whip=-6),
    jolted(2, back=8, up=10, climb=54, yaw=14, turn=-20, rock=-9, snap=-8, whip=24, flare=14, shrug=16),
    jolted(2, back=9, up=6, climb=32, yaw=10, turn=-24, rock=-12, snap=6, whip=17, flare=10, shrug=18),
    jolted(2, back=1, up=-2, climb=-8, turn=2, rock=4, snap=6, whip=-6),
]
SHOVE = [armed(jolted(s, **j)) for s in range(3) for j in (
    dict(back=5.5 + s * .5, up=3 + s, climb=20 + 5 * s, yaw=3 + s, turn=-12 - 3 * s, rock=-7, snap=-6, whip=24, flare=8, shrug=12),
    dict(back=5 + s * .5, up=2 + s, climb=12 + 5 * s, yaw=2 + s, turn=-17 - 3 * s, rock=-10 - 2 * s, snap=12, tuck=16, whip=-4, flare=6, shrug=16),
    dict(back=1.6, up=-.6, climb=-3, turn=-2, rock=-2, snap=4, whip=-8),
)]
SHOULDERED = [armed(fn) for fn in LIVING + HURT + CRITICAL]
