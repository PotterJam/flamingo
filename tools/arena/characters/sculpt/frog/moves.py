import math
from rig import V, TAILS, curl, foot

THIGH, SHIN = 14.75, 15.3
STRIDE = [(34, 24, -6), (30, 62, 0), (-22, 22, 46), (-42, 32, 84), (-18, 94, 98), (20, 122, 86), (66, 100, 26), (58, 48, 4)]
LIFT = [-4.4, -6.6, -2.4, .5]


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
STILL = dict(tuck=0, back=0, up=0, climb=0, yaw=0, turn=0, rock=0, snap=0, blink=0, flare=0, shrug=0)


def brace(p, at, dip=0, yaw=0):
    a, d = math.radians(yaw), math.radians(dip); fwd = V(math.sin(a) * math.cos(d), -math.cos(a) * math.cos(d), -math.sin(d)); side = V(math.cos(a), math.sin(a), 0); up = side.cross(fwd) * -1
    at = V(*at); p.place('gun', at, fwd, up)
    p.place('hand_ik.R', at - fwd * 2.6 - side * 3.7 - up, fwd + side * .16, up * 1.35 - side); curl(p, '.R', 74, 88, -26)
    p.place('hand_ik.L', at + fwd * 7.4 + side * 5.3 - up * 1.4, fwd - side * .45, up * 1.2 + side + fwd * .2); curl(p, '.L', 60, 78, -20)


def eyes(p, sink=0, other=None):
    p.turn('eye.L', move=(0, 0, -(sink if other is None else other))); p.turn('eye.R', move=(0, 0, -sink))


def aim(p, bob=0, twist=0, lean=9, nod=0, shove=0, reach=-23.4, high=54, wince=0, sway=0, roll=0):
    s, long, j = STATE[0], LONG[0], JOLT[0] or STILL; lean += 2.5 * s + j['rock']
    blade = ([-30, -26, -22] if long else [-20, -8, 4])[s] + j['turn']; gun, free = [(4, -14), (4, -12), (4, -10)][s] if long else [(13, -6), (4, 0), (6, 6)][s]
    p.turn('root'); p.turn('pelvis', x=lean * .45, z=twist, move=(sway + (1.4 if long else 0), 2.4 + .8 * long + shove + (0 if long else [0, .6, 1.2][s]), bob)); p.turn('clavicle.R', z=gun - j['shrug']); p.turn('clavicle.L', z=free - j['shrug'] * .4)
    p.turn('spine', x=lean * .5 + 3 * s, y=1.5 * s, z=blade * .45 - twist * .75); p.turn('chest', x=lean * .35, y=roll, z=blade * .55 - twist * .9)
    p.turn('neck1', x=-lean * .55 + 2 * s + j['tuck'], y=2 * s + 3 * long, z=-blade * .35); p.turn('neck2', x=-lean * .4, y=2 * s + 2 * long, z=-blade * .3); p.turn('neck3', x=-lean * .3, z=-blade * .2)
    p.turn('collar', x=min(0, j['tuck'] - max(0, -j['snap']) * 2)); p.turn('head', x=nod + 3 * s + j['snap'], y=4 * s - 3 * long - roll * .6, z=5 * s + twist * .3 - blade * .15); eyes(p, j['blink'] + wince)
    at = ((0, -17.8 + j['back'], 51.5 - 2 * s + bob * .6 + j['up']) if long else (0, reach + shove + j['back'], high - 3 * s + bob * .6 + j['up']))
    if long:
        brace(p, at, -j['climb'], j['yaw']); p.place('elbow_pole.R', (-38 - j['flare'], 0, 40)); p.place('elbow_pole.L', (34 + j['flare'], -8, 26)); return
    hold(p, at, -j['climb'], j['yaw'], not s); p.place('elbow_pole.R', (-26 - j['flare'], 4, high - 24)); p.place('elbow_pole.L', (38 + j['flare'], 0, high - 30))
    if s:
        p.place('hand_ik.L', (4 - 2.5 * s, -9.5 + shove, 43 + bob), (-.9, -.25, .3), (0, -1, .1)); p.place('elbow_pole.L', (34, 0, 38)); curl(p, '.L', 30, 34)


REST = [(-.3, .9, -1), (-.45, .7, -1), (-.2, .6, -1)]
def stand(p):
    aim(p, -7); foot(p, '.R', 9.6, 5.6, out=34); foot(p, '.L', 9.2, -5.4, out=22)
    p.place('knee_pole.L', (26, -26, 20)); p.place('knee_pole.R', (-30, -20, 20)); p.stream(TAILS, REST, (-.4, .3, 1))


def run(p, i):
    k = i % 4; bob = LIFT[k]; twist = 13 * math.cos((i + .6) / 8 * 2 * math.pi)
    side = 1 if i < 4 else -1; aim(p, bob, twist, [12, 14, 11, 9][k], [3, 7, -2, -6][k], sway=[.6, 1.1, .5, -.2][k] * side, roll=[3, 5, 2, 0][k] * side, wince=[0, .5, 0, 0][k])
    for s, j in (('.L', i), ('.R', (i + 4) % 8)):
        t, n, pitch = STRIDE[j]; t, n = math.radians(t), math.radians(n); side = 1 if s == '.L' else -1
        y = 3 - THIGH * math.sin(t) - SHIN * math.sin(t - n) - side * math.sin(math.radians(twist)) * 3.8
        z = 34.5 + bob - THIGH * math.cos(t) - SHIN * math.cos(t - n)
        if j < 2: z = 4.6
        y = min(y, 24); wide = [7.4, 8.2, 6.6, 6.2, 8.6, 10, 9.4, 8][j]
        foot(p, s, wide, y, max(0, z - 4.6), pitch, [16, 20, 10, 6, 14, 22, 24, 18][j]); p.place('knee_pole' + s, (24 * side, -40 + 1.6 - THIGH * math.sin(t), 30))
    wave = lambda a, lag: math.sin(i / 4 * math.pi - lag * 1.15) * a; hop = [-.5, .15, .25, -.2][k]
    p.stream(TAILS, [(-.15 + wave(.3, j), 1, -.35 + hop * (1 + .5 * j) + wave(.2, j + .6)) for j in range(3)], (-.4 + wave(.15, 1), 0, 1))


def limb(p, s, at, along, face): p.place('foot_ik' + s, at, along, face)
def hand(p, s, at, along, face, grip=30): p.place('hand_ik' + s, at, along, face); curl(p, s, grip, grip + 8)
def poles(p, **k):
    for n, at in k.items(): p.place({'el': 'elbow_pole.L', 'er': 'elbow_pole.R', 'kl': 'knee_pole.L', 'kr': 'knee_pole.R'}[n], at)
def body(p, x, y, z, at, spine=(0, 0, 0), chest=(0, 0, 0), neck=(0, 0, 0), head=(0, 0, 0), wince=0):
    p.turn('root'); p.turn('pelvis', x, y, z, (at[0], at[1] - .3, at[2] - 36)); p.turn('spine', *spine); p.turn('chest', *chest)
    back = max(0, -neck[0] - 10)
    for n in ('neck1', 'neck2', 'neck3'): p.turn(n, *(a / 3 for a in neck), move=(0, 0, .05 * back) if n == 'neck1' else (0, 0, 0))
    p.turn('collar', x=-1.15 * back)
    p.turn('head', *head); eyes(p, wince)


def pivot(p, side):
    aim(p, -8, side * 12, 11, 3); s, o = ('.L', '.R') if side > 0 else ('.R', '.L')
    foot(p, s, 14, -1.5, out=44); foot(p, o, 6, -6, 1.2, 18, out=4)
    p.place('knee_pole' + s, (side * 34, -20, 20)); p.place('knee_pole' + o, (-side * 20, -28, 20))
    p.stream(TAILS, [(-side * .5, 1, -.4), (-side * .9, 1, -.3), (-side * .6, 1, -.2)], (-.3, 0, 1))


def brake(p):
    aim(p, -10, 0, 3, 5, -1.4, -22, wince=.7); foot(p, '.L', 9.4, -12, 0, -14, 24); foot(p, '.R', 10.6, 5, 0, 12, 36)
    p.place('knee_pole.L', (26, -30, 24)); p.place('knee_pole.R', (-32, -20, 18))
    p.stream(TAILS, [(-.3, .7, .3), (-.5, .3, .4), (-.6, -.2, .2)], (-.4, 0, 1))


def struck(p):
    body(p, -24, 8, 14, (1, 4, 31), (-12, 0, 8), (-10, 0, 10), (14, 0, 10), (12, 8, 8), 2.2)
    hold(p, (-20, -11.8, 53), -18, -34, 0); hand(p, '.L', (25, -11, 58), (.6, -.5, .6), (.4, .6, .6), 4); poles(p, el=(28, 14, 38), er=(-28, 6, 32))
    foot(p, '.R', 9, 1, 2, 24, out=30); limb(p, '.L', (12, -19, 13), (.3, -.7, .7), (0, .5, .8)); poles(p, kl=(26, -26, 40), kr=(-34, -20, 18))
    p.stream(TAILS, [(-.2, -.2, .9), (-.4, -.8, .5), (-.4, -1, .1)], (-.6, 0, 1))


def airborne(p):
    body(p, -70, 12, 18, (1, 1, 25), (-8, 0, 6), (-6, 0, 6), (20, 0, 0), (16, 0, 10), 1.8)
    hold(p, (-26, 4, 37), -10, -62, 0); hand(p, '.L', (28, 10, 40), (.8, -.3, .5), (0, .3, 1), 4); poles(p, el=(30, 30, 20), er=(-32, 28, 20))
    limb(p, '.L', (17, -23, 41), (.4, -.3, 1), (0, 1, .4)); limb(p, '.R', (-13, -26, 34), (-.4, -.5, .8), (0, .8, .6)); poles(p, kl=(40, -16, 50), kr=(-38, -14, 46))
    p.stream(TAILS, [(-.4, -.4, .8), (-.7, -.8, .4), (-.6, -1, .1)], (-.5, .2, 1))


def landed(p, skid=0):
    body(p, -94 + skid * 4, 8 - skid * 5, 20 + skid * 8, (1, -3 + skid * 2, 7.6), (4, 0, 4), (4, 0, 4), (6 + 8 * skid, 0, 8), (-2 + 12 * skid, 0, 10), 2 - skid)
    hold(p, (-29, 9 - skid * 4, 5), 0, -78 + skid * 14, 0); hand(p, '.L', (31, 15 + skid * 4, 4), (.9, .2, -.1), (0, 0, 1), 6); poles(p, el=(26, 26, 26), er=(-28, 26, 26))
    limb(p, '.L', (17, -19 - skid * 3, 24 - skid * 9), (.5, -.6, 1), (0, 1, .5)); limb(p, '.R', (-14, -21 - skid * 2, 18 - skid * 6), (-.6, -.7, .7), (0, .6, .8)); poles(p, kl=(46, -14, 26), kr=(-46, -14, 24))
    p.stream(TAILS, [(-.8, .2, .1), (-1, -.3, 0), (-1, -.5, 0)], (0, 0, 1))


def out_cold(p, stir=0):
    body(p, -90, 4, 26, (1, -1, 7), (2, 0, 4), (4 + stir * 4, 0, 6), (4 + stir * 10, 0, 12), (-2 + stir * 10, 0, 18 - stir * 12), 1.2 - stir)
    hold(p, (-29, 5, 4), 0, -62, 0); hand(p, '.L', (30 - stir * 10, 20 - stir * 12, 4 + stir * 8), (.7 - stir * 1.4, .6, .1), (0, 0, 1), 6); poles(p, el=(32, 8, 26), er=(-28, 28, 24))
    limb(p, '.L', (19 + stir * 5, -20 - stir * 8, 4.6 + stir * 5), (.8, -.7, .3 + stir * .4), (-.2, .4, 1)); limb(p, '.R', (-9, -21, 4.6), (-.9, -.6, .1), (0, 0, 1)); poles(p, kl=(50, -4, 14), kr=(-48, -8, 14))
    p.stream(TAILS, [(-.7, .4, -.1), (-1, .1, 0), (-1, -.5, 0)], (0, 0, 1))


def rolled(p):
    body(p, 62, -28, 8, (2, 5, 12), (4, 0, 8), (2, 0, 8), (-34, 0, 2), (-18, 0, 0), .5)
    hold(p, (-19, -14, 15), 0, -28, 0); hand(p, '.L', (17, -19, 2.6), (.3, -1, -.1), (.2, .1, 1), 4); poles(p, el=(38, 4, 24), er=(-34, 0, 22))
    limb(p, '.L', (17, 14, 4.8), (.8, .4, -.5), (-.4, -.5, .9)); limb(p, '.R', (-12, 19, 5), (-.5, .7, -.6), (0, -.6, .8)); poles(p, kl=(46, -10, 10), kr=(-44, -6, 10))
    p.stream(TAILS, [(-.3, .8, .2), (-.6, .8, 0), (-.9, .4, -.1)], (0, 0, 1))


def squat(p, low=13.5, plant=True):
    body(p, 34, 0, -6, (0, 7, low), (12, 0, 4), (8, 0, 2), (-34, 0, 2), (-14, 0, 0))
    hold(p, (-5, -28.5, 23), 4, -8, 0); poles(p, el=(34, 0, 30), er=(-34, 4, 24))
    hand(p, '.L', (9, -14, 3.4), (.1, -1, -.3), (.3, .2, 1), 6)
    foot(p, '.L', 13, .5, out=42); foot(p, '.R', 13, 2.5, out=44); poles(p, kl=(50, -24, 22), kr=(-50, -20, 22))
    p.stream(TAILS, [(-.2, 1, .1), (-.3, 1, -.3), (-.2, .8, -.6)], (-.4, 0, 1))


def rising(p, k):
    aim(p, [2.5, -9.5, -6][k], [4, 0, -2][k], [20, 13, 9][k], [-4, 8, -1][k], 0, [-23, -23, -23.4][k], [52, 51, 54][k], wince=[0, 1, 0][k])
    foot(p, '.L', 9.6, [1, -6, -5.6][k], [3.4, 0, 0][k], [42, 0, 0][k], 24); foot(p, '.R', 9.8, [6, 6, 5.8][k], [4.4, 0, 0][k], [52, 0, 0][k], 32)
    p.place('knee_pole.L', (30, -28, 20)); p.place('knee_pole.R', (-32, -22, 18))
    p.stream(TAILS, [[(-.2, .8, -.8), (-.3, .5, -1), (0, .3, -1)], [(-.2, 1, .5), (-.3, .8, .7), (0, 1, .4)], REST][k], (-.5, .2, 1))


def crouch(p):
    aim(p, -15, -6, 30, 2, 5, -28, 48, wince=.6); foot(p, '.L', 12, 1, out=36); foot(p, '.R', 12, 9, 1, 24, 34)
    p.place('knee_pole.L', (44, -26, 18)); p.place('knee_pole.R', (-46, -22, 14))
    p.stream(TAILS, [(-.2, 1, .3), (-.4, 1, .1), (-.1, 1, .2)], (-.6, 0, 1))


def dive(p, flat, reach, kick, wave=0):
    body(p, 42 + 36 * flat, 0, 0, (0, 9 + 5 * flat, 28 - 4 * flat), (6, 0, 0), (2, 0, 0), (-40 - 22 * flat, 0, 0), (-8 - 10 * flat, 0, 0), .4)
    hold(p, (0, -25 - reach, 33 - 6 * flat)); elbows(p, 34, 14, -6)
    l, r = kick; y = 9 - 4 * flat; splay = .24 + .5 * wave; limb(p, '.L', (5.4 + 7 * wave, y + l[0], l[1]), (splay, 1, -.3 - .3 * wave), (0, -.3, -1)); limb(p, '.R', (-5.4 - 7 * wave, y + r[0], r[1]), (-splay, 1, -.3 - .3 * wave), (0, -.3, -1)); poles(p, kl=(20 + 40 * wave, 12, -20 + 30 * wave), kr=(-20 - 40 * wave, 12, -20 + 30 * wave))
    p.stream(TAILS, [(-.1 + wave * .2, 1, .5), (-.2 - wave * .3, 1, .2), (.1 + wave * .3, 1, .3)], (-.6, 0, 1))


def land(p):
    aim(p, -15.5, 4, 20, 2, 4, -24, 47, wince=1.6); foot(p, '.L', 14, -8, 0, -6, 40); foot(p, '.R', 14, -3, 0, 0, 44)
    p.place('knee_pole.L', (50, -30, 24)); p.place('knee_pole.R', (-52, -26, 22))
    p.stream(TAILS, [(-.4, .7, .7), (-.7, .3, .6), (-.6, -.1, .3)], (-.4, 0, 1))


FALL = [struck, airborne, landed, lambda p: landed(p, 1), out_cold, lambda p: out_cold(p, 1), rolled, squat, lambda p: rising(p, 0), lambda p: rising(p, 1), lambda p: rising(p, 2)]
DASH = [crouch, lambda p: dive(p, .35, 1, ((26, 11), (28, 8))), lambda p: dive(p, 1, 3, ((37, 22), (38, 23))), lambda p: dive(p, .85, 2.5, ((25, 17), (27, 18)), 1), land, lambda p: rising(p, 1)]
LIVING = [stand] + [lambda p, i=i: run(p, i) for i in range(8)] + [lambda p: pivot(p, -1), lambda p: pivot(p, 1), brake]


def injured(fn, state):
    def pose(p): STATE[0] = state; fn(p); STATE[0] = 0
    return pose


def shot(p):
    body(p, 88, -6, 18, (2, 3, 8), (2, 0, 10), (2, 0, 8), (-18, 0, 14), (-10, 0, 22), 1.4)
    hand(p, '.L', (28, -20, 3), (.6, -.9, 0), (0, 0, 1), 10); hand(p, '.R', (-29, 3, 3), (-.9, .5, 0), (0, 0, 1), 16); poles(p, el=(36, 8, 24), er=(-26, -26, 24))
    limb(p, '.L', (19, 21, 4), (.9, .6, -.1), (0, -.2, -1)); limb(p, '.R', (-13, 26, 4), (-.7, 1, -.1), (0, -.2, -1)); poles(p, kl=(50, 6, 6), kr=(-46, 4, 6))
    p.stream(TAILS, [(-.8, -.4, -.1), (-1, -.2, -.1), (-.8, .5, 0)], (0, 0, 1))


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
    jolted(0, back=6, up=4.5, climb=34, yaw=5, turn=-7, rock=-4, snap=-5, blink=2, flare=16, shrug=10),
    jolted(0, back=6.4, up=2.6, climb=17, yaw=3, turn=-10, rock=-8, snap=9, blink=1.2, flare=12, shrug=14),
    jolted(0, back=0, up=-1.2, climb=-4, turn=3, rock=3, snap=3, blink=0),
    jolted(1, back=5.4, up=8, climb=46, yaw=9, turn=-14, rock=-6, snap=-6, blink=2, flare=14, shrug=14),
    jolted(1, back=6, up=4.5, climb=26, yaw=6, turn=-18, rock=-9, snap=8, blink=1.2, flare=10, shrug=16),
    jolted(1, back=.6, up=-1, climb=-5, turn=3, rock=3, snap=4, blink=0),
    jolted(2, back=5, up=10, climb=54, yaw=14, turn=-20, rock=-9, snap=-8, blink=2, flare=14, shrug=16),
    jolted(2, back=6, up=6, climb=32, yaw=10, turn=-24, rock=-12, snap=6, blink=1.2, flare=10, shrug=18),
    jolted(2, back=1, up=-2, climb=-8, turn=2, rock=4, snap=6, blink=0),
]
SHOVE = [armed(jolted(s, **j)) for s in range(3) for j in (
    dict(back=5.5 + s * .5, up=3 + s, climb=20 + 5 * s, yaw=3 + s, turn=-12 - 3 * s, rock=-7, snap=-6, blink=2, flare=8, shrug=12),
    dict(back=5 + s * .5, up=2 + s, climb=12 + 5 * s, yaw=2 + s, turn=-17 - 3 * s, rock=-10 - 2 * s, snap=6, tuck=8, blink=1.4, flare=6, shrug=16),
    dict(back=1.6, up=-.6, climb=-3, turn=-2, rock=-2, snap=4, blink=0),
)]
SHOULDERED = [armed(fn) for fn in LIVING + HURT + CRITICAL]
