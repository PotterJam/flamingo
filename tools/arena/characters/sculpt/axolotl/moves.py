import math
from rig import V, curl, foot, gills, tail

THIGH, SHIN = 14.75, 15.3
STRIDE = [(32, 22, -8), (25, 54, 0), (-22, 24, 46), (-32, 44, 80), (-10, 88, 92), (22, 112, 78), (62, 86, 22), (52, 40, 2)]
LIFT = [-2.8, -4.6, -.8, 1.7]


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


def aim(p, bob=0, twist=0, lean=12, nod=0, shove=0, reach=-24, high=62, roll=0, sweep=0, flick=0, sway=0):
    s, long, j = STATE[0], LONG[0], JOLT[0] or STILL; lean += 2 - s + j['rock']; lift = max(0, lean - 15) * 1.3
    blade = ([-34, -30, -26] if long else [-26, -8, 4])[s] + j['turn']; gun, free = [(4, -14), (4, -12), (4, -10)][s] if long else [(10, -8), (4, 0), (6, 6)][s]
    p.turn('root'); p.turn('pelvis', x=lean * .45, y=roll, z=twist, move=(3.2 if long else 0, .2 + shove + (0 if long else [0, 2.4, 3][s]), bob)); p.turn('clavicle.R', z=gun - j['shrug']); p.turn('clavicle.L', z=free - j['shrug'] * .4)
    p.turn('spine', x=lean * .5 + 3 * s, y=1.5 * s - roll * .8, z=blade * .45 - twist * .75); p.turn('chest', x=lean * .35, y=-roll * .5, z=blade * .55 - twist * .55)
    p.turn('neck1', x=-24 + 6 * s - lift * .5 + j['tuck'], y=2 * s + 9 * long, z=-blade * .4); p.turn('neck2', x=-6 + 3 * s - lift * .5, y=3 * s + 8 * long, z=-blade * .35)
    p.turn('head', x=-4 - lean * .3 + nod + 5 * s + lift * .4 + j['snap'], y=5 * s - 10 * long + roll * .4, z=6 * s - twist * .1 - blade * .15)
    gills(p, sweep + 9 * s - j['whip'] * .5, flick - 5 * s + j['whip'], flick * 1.5 - 7 * s + j['whip'] * 1.5, sway, 3 * s)
    at = ((0, -16 + j['back'], 58 - 2 * s + bob * .5 + j['up']) if long else (0, reach + shove + j['back'], high - 4 * s + bob * .5 + j['up']))
    if long:
        brace(p, at, -j['climb'], j['yaw']); p.place('elbow_pole.R', (-34 - j['flare'], 0, 44)); p.place('elbow_pole.L', (30 + j['flare'], -8, 26)); return
    hold(p, at, -j['climb'], j['yaw'], not s); p.place('elbow_pole.R', (-20 - j['flare'], 4, high - 32)); p.place('elbow_pole.L', (34 + j['flare'], 0, high - 38))
    if s:
        p.place('hand_ik.L', (3.5 - 2.5 * s, -9 + shove, 46 + bob), (-.9, -.25, .3), (0, -1, .1)); p.place('elbow_pole.L', (32, 0, 40)); curl(p, '.L', 30, 34)


def stand(p):
    aim(p, -3.8); foot(p, '.R', 7.4, 5.2, out=28); foot(p, '.L', 7.0, -5.2, out=12)
    p.place('knee_pole.L', (9, -26, 20)); p.place('knee_pole.R', (-13, -22, 20))
    tail(p, [(.1, 1, -.4), (.4, 1, -.4), (.6, 1, -.2), (.2, 1, 0), (-.7, 1, .2)])


def run(p, i):
    k = i % 4; bob = LIFT[k]; a = (i + .6) / 8 * 2 * math.pi; twist = 15 * math.cos(a)
    aim(p, bob, twist, 14, [3, 6, -2, -5][k], roll=4 * math.cos(a - .6), sweep=9, flick=[-3, 9, 8, -10][k], sway=-6 * math.cos(a - .9))
    for s, j in (('.L', i), ('.R', (i + 4) % 8)):
        t, n, pitch = STRIDE[j]; t, n = math.radians(t), math.radians(n); side = 1 if s == '.L' else -1
        y = 1.6 - THIGH * math.sin(t) - SHIN * math.sin(t - n) - side * math.sin(math.radians(twist)) * 3.1
        z = 34.5 + bob - THIGH * math.cos(t) - SHIN * math.cos(t - n)
        if j < 2: z = 4.6
        foot(p, s, 4.4 + (.9 if 3 < j < 6 else 0), y, z - 4.6, pitch, 10); p.place('knee_pole' + s, (7 * side, -40 + 1.6 - THIGH * math.sin(t), 30))
    tail(p, [(.95 * (.35 + .2 * j) * math.cos(a + math.pi - .75 * j), 1, -.2 + .06 * j + .1 * math.sin(2 * a - j)) for j in range(5)], 50 + 14 * math.cos(a - 1))


def limb(p, s, at, along, face): p.place('foot_ik' + s, at, along, face)
def hand(p, s, at, along, face, grip=30): p.place('hand_ik' + s, at, along, face); curl(p, s, grip, grip + 8)
def poles(p, **k):
    for n, at in k.items(): p.place({'el': 'elbow_pole.L', 'er': 'elbow_pole.R', 'kl': 'knee_pole.L', 'kr': 'knee_pole.R'}[n], at)
def body(p, x, y, z, at, spine=(0, 0, 0), chest=(0, 0, 0), neck=(0, 0, 0), head=(0, 0, 0)):
    p.turn('root'); p.turn('pelvis', x, y, z, (at[0], at[1] - .3, at[2] - 36)); p.turn('spine', *spine); p.turn('chest', *chest)
    for n in ('neck1', 'neck2'): p.turn(n, *(a / 2 for a in neck))
    p.turn('head', *head)


def pivot(p, side):
    aim(p, -5, side * 14, 15, 3, roll=-side * 5, flick=6, sway=side * 10); s, o = ('.L', '.R') if side > 0 else ('.R', '.L')
    foot(p, s, 12, -1.5, out=36); foot(p, o, 3.6, -5, 1.2, 18, out=0)
    p.place('knee_pole' + s, (side * 20, -24, 20)); p.place('knee_pole' + o, (-side * 4, -28, 20))
    tail(p, [(side * .5, 1, -.1), (side * .9, 1, 0), (side * 1.1, 1, .1), (side * .8, 1, .1), (side * .1, 1, .1)], 50)


def brake(p):
    aim(p, -6, 0, 3, 7, -2, -22, sweep=-22, flick=-6); foot(p, '.L', 6.6, -13, 0, -16, 12); foot(p, '.R', 8, 8, 0, 20, 26)
    p.place('knee_pole.L', (8, -30, 24)); p.place('knee_pole.R', (-13, -24, 18))
    tail(p, [(.4, 1, .3), (.8, .8, .3), (1, .4, .2), (.9, 0, 0), (.6, -.3, -.2)], 50)


def struck(p):
    body(p, -26, 8, 16, (1, 4, 31), (-12, 0, 8), (-10, 0, 10), (14, 0, 10), (24, 8, 12)); gills(p, -16, 16, 18, -6)
    hold(p, (-19.2, -11.8, 55), -18, -34, 0); hand(p, '.L', (25, -10, 60), (.5, -.6, .6), (.4, .6, .6), 6); poles(p, el=(26, 14, 40), er=(-26, 6, 34))
    foot(p, '.R', 5.4, 3, out=24); limb(p, '.L', (8, -19, 14), (.1, -.7, .7), (0, .5, .8)); poles(p, kl=(10, -28, 40), kr=(-10, -24, 18))
    tail(p, [(.3, .8, -.8), (.7, .6, -.7), (1, .1, -.2), (.9, -.3, .3), (.5, -.5, .6)], 40)


def airborne(p):
    body(p, -72, 14, 20, (1, 0, 28), (-14, 0, 6), (-12, 0, 6), (18, 0, 0), (22, 0, 14)); gills(p, -20, 30, 24)
    hold(p, (-24.5, 1, 41), -10, -62, 0); hand(p, '.L', (28, 6, 43), (.8, -.3, .5), (0, .3, 1), 4); poles(p, el=(28, 30, 20), er=(-30, 28, 20))
    limb(p, '.L', (12, -28, 42), (.2, -.4, 1), (0, 1, .4)); limb(p, '.R', (-5, -31, 32), (-.2, -.6, .8), (0, .8, .6)); poles(p, kl=(16, -18, 70), kr=(-8, -14, 66))
    tail(p, [(.4, -.3, -1), (.8, -.6, -.7), (1, -.8, -.1), (.8, -1, .5), (.2, -1, .8)], 40)


def landed(p, skid=0):
    body(p, -96 + skid * 14, 10 - skid * 12, 22 + skid * 8, (1, -3 + skid * 2, 8 + skid * 3.5), (4 - skid * 10, 0, 4), (6 - skid * 8, 0, 4), (6 + 14 * skid, 0, 8), (-8 + 22 * skid, 0, 12)); gills(p, 12 - 30 * skid, -20 + 40 * skid, -20 + 50 * skid, 0, 6)
    hold(p, (-28, 8 - skid * 4, 5 + skid * 3), 0, -78 + skid * 14, 0); hand(p, '.L', (30, 14 + skid * 4, 4 + skid * 5), (.9, .2, -.1 + skid * .5), (0, 0, 1), 8); poles(p, el=(24, 24, 26), er=(-26, 24, 26))
    limb(p, '.L', (13, -26 - skid * 4, 26 - skid * 10), (.3, -.5, 1), (0, 1, .5)); limb(p, '.R', (-8, -24, 15 - skid * 6), (-.4, -.8, .5 - skid * .3), (0, .4, 1)); poles(p, kl=(20, -10, 60), kr=(-18, -8, 58))
    tail(p, [(.5, -.9, -.2), (.9, -.8, -.1), (1, -.5, .1), (1, 0, .4 + skid * .5), (.7, .5, .3 + skid * .9)], 40)


def out_cold(p, stir=0):
    body(p, -90, 6, 30, (1, -1, 7), (2, 0, 6), (4 + stir * 6, 0, 8), (6 + stir * 18, 0, 16), (-4 + stir * 20, 0, 26 - stir * 14)); gills(p, 16, -24 + stir * 26, -26 + stir * 40, 0, 8)
    hold(p, (-28, 4, 4), 0, -62, 0); hand(p, '.L', (28 - stir * 12, 22 - stir * 14, 4 + stir * 9), (.7 - stir * 1.4, .6, .1), (0, 0, 1), 12); poles(p, el=(30, 6, 26), er=(-26, 26, 24))
    limb(p, '.L', (18, -29, 4.4), (.8, -.8, .4), (-.2, .4, 1)); limb(p, '.R', (-2, -21 + stir * 2, 4.6), (-.4, -1, 0), (0, 0, 1)); poles(p, kl=(26, -10, 50), kr=(-20, -8, 60))
    tail(p, [(.6, -.9, -.2), (1, -.6, 0), (1, .1, 0), (.7, .8, 0), (-.1 + stir * .9, 1, stir * .7)], 60)


def rolled(p):
    body(p, -58, 38, 26, (2, 1, 10), (16, 0, -6), (14, 0, -8), (18, 0, -10), (16, 0, -10)); gills(p, 14, 6, 14, 10)
    hold(p, (-18.6, 1.4, 14.6), 0, -36, 0); hand(p, '.L', (20, 16, 2.6), (.6, .7, 0), (0, 0, 1), 6); poles(p, el=(38, 22, 20), er=(-28, 18, 16))
    limb(p, '.L', (15, -20, 4.6), (.5, -1, 0), (0, 0, 1)); limb(p, '.R', (-4, -17, 4.6), (-.5, -1, 0), (0, 0, 1)); poles(p, kl=(24, -16, 50), kr=(-16, -16, 50))
    tail(p, [(.7, -.7, -.5), (1, -.3, -.1), (1, .3, 0), (.6, .9, 0), (-.3, 1, 0)], 60)


def crawl(p):
    body(p, 48, 4, -14, (1, 7, 19), (8, 0, 10), (2, 0, 8), (-34, 0, 4), (-10, 0, 4)); gills(p, 8, 14, 22, 0, 4)
    hold(p, (-9, -25, 25), 10, -12, 0); hand(p, '.L', (15.5, -19, 4.4), (.35, -1, -.12), (0, 0, 1), 4); poles(p, el=(34, 4, 24), er=(-28, 2, 18))
    foot(p, '.L', 12, 3, out=34); limb(p, '.R', (-9, 26, 5), (-.15, .3, -1), (0, 1, .3)); poles(p, kl=(26, -20, 14), kr=(-16, -8, 0))
    tail(p, [(-.4, 1, -.5), (-.9, 1, -.3), (-1, .6, 0), (-.5, 1, .1), (.4, 1, .1)], 55)


def rising(p, k):
    aim(p, -12 + 8 * k, 8 - 10 * k, 27 - 14 * k, 8 - 10 * k, 0, -22.5 - 1.5 * k, 46 + 16 * k, sweep=8 - 6 * k, flick=-12 + 18 * k); foot(p, '.L', 7.4, -8 + 2 * k, out=16); foot(p, '.R', 7.6, 9 - 3 * k, 0, 24 - 24 * k, 26)
    p.place('knee_pole.L', (11, -30, 20)); p.place('knee_pole.R', (-14, -26, 16))
    w = 1 - k; tail(p, [(.1 - .5 * w, 1, -.3), (.4 - .9 * w, 1, -.3), (.6 - .7 * w, 1, -.2), (.2 + .3 * w, 1, 0), (-.7 + 1.4 * w, 1, .2)], 50)


def crouch(p):
    aim(p, -13, -14, 35, 4, 3, -27, 42, sweep=-14, flick=12); foot(p, '.L', 6.2, -6, out=10); foot(p, '.R', 6, 15, 1.5, 38, 10)
    p.place('knee_pole.L', (9, -34, 18)); p.place('knee_pole.R', (-9, -28, 10))
    tail(p, [(.6, 1, .1), (1, .9, .1), (1, .5, .2), (1, 0, .2), (.8, -.4, .1)], 50)


def swim(p, flat, reach, wave, kick, spin=0):
    body(p, 42 + 38 * flat, spin, wave * 13, (wave * 1.2, 11 + 1.5 * flat, 27 - 5 * flat), (6, 0, -wave * 14), (2, 0, -wave * 2), (-34 - 26 * flat, 0, 0), (-18 - 14 * flat, 0, wave * 5)); gills(p, 76, 12, 4, wave * 5)
    hold(p, (0, -24 - reach, 32 - 8 * flat)); elbows(p, 22, 8, -14)
    y = 9 - 4 * flat; x = -wave * 4.5
    limb(p, '.L', (3.1 + x, y + kick[0], kick[1]), (.05 - wave * .3, .3, -1), (0, -1, -.3)); limb(p, '.R', (-3.1 + x, y + kick[0] + 1.5, kick[1] + 2.5), (-.05 - wave * .3, .36, -1), (0, -1, -.36)); poles(p, kl=(5, 12, -30), kr=(-5, 12, -30))
    tail(p, [(-wave * .5, 1, .35), (wave * .1, 1, .25), (wave * .8, 1, .1), (wave * 1.0, 1, .05), (wave * .2, 1, 0)], 55)


def slide(p):
    aim(p, -10, 11, 12, 4, 3, -21.5, 47, sweep=-26, flick=-8); foot(p, '.L', 7.8, -15, 0, -10, 14); foot(p, '.R', 8.8, 11, 0, 30, 28)
    p.place('knee_pole.L', (11, -34, 22)); p.place('knee_pole.R', (-15, -26, 10))
    tail(p, [(-.6, 1, .2), (-1, .7, .2), (-1, .2, .1), (-.9, -.2, 0), (-.5, -.6, 0)], 55)


FALL = [struck, airborne, landed, lambda p: landed(p, 1), out_cold, lambda p: out_cold(p, 1), rolled, crawl, lambda p: rising(p, 0), lambda p: rising(p, .6), lambda p: rising(p, 1)]
DASH = [crouch, lambda p: swim(p, .35, 2, .5, (22, 9)), lambda p: swim(p, 1, 4, 1, (33, 21)), lambda p: swim(p, .9, 3.5, -1, (31, 18)), slide, lambda p: rising(p, .5)]
LIVING = [stand] + [lambda p, i=i: run(p, i) for i in range(8)] + [lambda p: pivot(p, -1), lambda p: pivot(p, 1), brake]


def injured(fn, state):
    def pose(p): STATE[0] = state; fn(p); STATE[0] = 0
    return pose


def shot(p):
    body(p, 86, -10, 24, (2, 5, 7), (2, 0, 12), (0, 0, 8), (-52, 6, 12), (-30, 14, 14)); gills(p, 6, -10, -4, 0, 9)
    hand(p, '.L', (27, -20, 3), (.6, -.9, 0), (0, 0, 1), 12); hand(p, '.R', (-28, 6, 3), (-.9, .5, 0), (0, 0, 1), 20); poles(p, el=(34, 8, 24), er=(-24, -24, 24))
    limb(p, '.L', (14, 31, 4), (.6, 1, -.2), (.2, -.2, -1)); limb(p, '.R', (-13, 26, 4), (-.8, .8, -.2), (0, -.2, -1)); poles(p, kl=(28, 6, 0), kr=(-36, 4, 0))
    tail(p, [(-.1, 1, .3), (.2, 1, -.2), (.7, 1, -.3), (1, .6, -.1), (1, -.1, 0)], 70)


HURT = [injured(fn, 1) for fn in LIVING]
CRITICAL = [injured(fn, 2) for fn in LIVING]


def armed(fn):
    def pose(p): LONG[0] = True; fn(p); LONG[0] = False
    return pose


def jolted(state, **j):
    def pose(p): STATE[0], JOLT[0] = state, STILL | j; stand(p); STATE[0], JOLT[0] = 0, None
    return pose


"""a shot travels: hands and muzzle first, then elbows and the gun shoulder, then the back and head; the gills crack like a whip last, and the final pose pushes past the aim"""
KICK = [
    jolted(0, back=6, up=4.5, climb=34, yaw=5, turn=-7, rock=-4, snap=-5, whip=-12, flare=16, shrug=10),
    jolted(0, back=5.4, up=2.4, climb=17, yaw=3, turn=-10, rock=-8, snap=8, whip=22, flare=12, shrug=14),
    jolted(0, back=0, up=-1.2, climb=-4, turn=3, rock=3, snap=3, whip=-10),
    jolted(1, back=7, up=8, climb=46, yaw=9, turn=-14, rock=-6, snap=-6, whip=-12, flare=14, shrug=14),
    jolted(1, back=7.4, up=4.5, climb=26, yaw=6, turn=-18, rock=-9, snap=8, whip=24, flare=10, shrug=16),
    jolted(1, back=.6, up=-1, climb=-5, turn=3, rock=3, snap=4, whip=-8),
    jolted(2, back=8, up=10, climb=54, yaw=14, turn=-20, rock=-9, snap=-8, whip=-12, flare=14, shrug=16),
    jolted(2, back=9, up=6, climb=32, yaw=10, turn=-24, rock=-12, snap=6, whip=26, flare=10, shrug=18),
    jolted(2, back=1, up=-2, climb=-8, turn=2, rock=4, snap=6, whip=-8),
]
SHOVE = [armed(jolted(s, **j)) for s in range(3) for j in (
    dict(back=5.5 + s * .5, up=3 + s, climb=20 + 5 * s, yaw=3 + s, turn=-12 - 3 * s, rock=-7, snap=-6, whip=-16, flare=8, shrug=12),
    dict(back=5 + s * .5, up=2 + s, climb=12 + 5 * s, yaw=2 + s, turn=-17 - 3 * s, rock=-10 - 2 * s, snap=10, tuck=10, whip=28, flare=6, shrug=16),
    dict(back=1.6, up=-.6, climb=-3, turn=-2, rock=-2, snap=4, whip=-12),
)]
SHOULDERED = [armed(fn) for fn in LIVING + HURT + CRITICAL]
