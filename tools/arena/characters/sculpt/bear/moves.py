import math
from rig import V, curl, foot, loose

THIGH, SHIN = 13.55, 13.2
STRIDE = [(31, 16, -8), (22, 44, 0), (-20, 16, 38), (-34, 34, 72), (-16, 78, 92), (12, 98, 80), (42, 82, 30), (42, 40, 4)]
LIFT = [-1.6, -4.4, -1.8, .3]
SWAY = [2.0, 2.9, 1.9, -.4]


def hold(p, at, dip=0, yaw=0, support=1):
    a, d = math.radians(yaw), math.radians(dip); fwd = V(math.sin(a) * math.cos(d), -math.cos(a) * math.cos(d), -math.sin(d)); side = V(math.cos(a), math.sin(a), 0); up = side.cross(fwd) * -1
    at = V(*at); p.place('gun', at, fwd, up)
    p.place('hand_ik.R', at - fwd * 2.8 - side * 4.3 - up, fwd + side * .14, up * 1.35 - side); curl(p, '.R', 74, 88, -26)
    if support:
        p.place('hand_ik.L', at - fwd * 2.2 + side * 4.9 - up * 1.7, fwd - side * .3, up * 1.35 + side + fwd * .2); curl(p, '.L', 66, 82, -30)


def brace(p, at, dip=0, yaw=0):
    a, d = math.radians(yaw), math.radians(dip); fwd = V(math.sin(a) * math.cos(d), -math.cos(a) * math.cos(d), -math.sin(d)); side = V(math.cos(a), math.sin(a), 0); up = side.cross(fwd) * -1
    at = V(*at); p.place('gun', at, fwd, up)
    p.place('hand_ik.R', at - fwd * 2.4 - side * 4.2 - up, fwd + side * .14, up * 1.35 - side); curl(p, '.R', 74, 88, -26)
    p.place('hand_ik.L', at + fwd * 6.6 + side * 5.9 - up * 1.6, fwd - side * .45, up * 1.2 + side + fwd * .2); curl(p, '.L', 60, 78, -20)


STATE = [0]
LONG = [False]
HOME = [3.0]
JOLT = [None]
STILL = dict(tuck=0, back=0, up=0, climb=0, yaw=0, turn=0, rock=0, snap=0, whip=0, flare=0, shrug=0, slosh=0)


def aim(p, bob=0, twist=0, lean=9, nod=0, shove=0, reach=-25, high=57, sway=0, roll=0, lag=0, loll=0):
    s, long, j = STATE[0], LONG[0], JOLT[0] or STILL; lean += 3 * s + j['rock']; lift = max(0, lean - 14)
    blade = ([-33, -30, -27] if long else [-13, -4, 6])[s] + j['turn']; gun, free = [(4, -12), (4, -10), (4, -8)][s] if long else [(9, -8), (5, 0), (6, 6)][s]
    p.turn('root', move=(0, HOME[0], 0)); p.turn('pelvis', x=lean * .4, y=roll * .5, z=twist, move=(sway * (.3 - .1 * s) + (3.8 if long else [.3, .1, -.6][s]), (2.2 if long else 1.0) + shove, bob))
    p.turn('clavicle.R', z=gun - j['shrug']); p.turn('clavicle.L', z=free - j['shrug'] * .4)
    p.turn('spine', x=lean * .45 + 1 * s, y=roll * .6 + 1.5 * s, z=blade * .45 - twist * .8); p.turn('chest', x=lean * .4 + 1 * s, y=roll * .4, z=blade * .55 - twist * .6)
    p.turn('neck1', x=-6 - lift * .4 + j['tuck'], y=loll - roll * .5 + 3 * long, z=-blade * .4); p.turn('neck2', x=-4 - lift * .3, y=loll * .8 - roll * .3 + 3 * long, z=-blade * .35)
    p.turn('head', x=-lean * .75 - 6 + nod + 5 * s - lift * .2 + j['snap'], y=5 * s - 7 * long - roll * .6 - loll * .5, z=5 * s - twist * .1 - blade * .2 + lag)
    loose(p, j['whip'] + nod * .8, j['whip'] * .8 + 1.5 * bob, -bob * .8 + j['slosh'], lag)
    at = (0, -20.5 + j['back'], 53.5 - 2 * s + bob * .5 + j['up']) if long else (0, reach + shove + j['back'], high - 4 * s + bob * .5 + j['up'])
    if long:
        brace(p, at, -j['climb'], j['yaw']); p.place('elbow_pole.R', (-40 - j['flare'], 4, 38)); p.place('elbow_pole.L', (36 + j['flare'], -6, 20)); return
    hold(p, at, -j['climb'], j['yaw'], not s); p.place('elbow_pole.R', (-28 - j['flare'], 4, high - 28)); p.place('elbow_pole.L', (46 + j['flare'], 2, high - 30))
    if s:
        p.place('hand_ik.L', (7 - 3 * s, -13.5 + shove, 44 + bob), (-.9, -.25, .3), (0, -1, .1)); p.place('elbow_pole.L', (38, 0, 34)); curl(p, '.L', 30, 34)


def stand(p):
    aim(p, -2.6); foot(p, '.R', 9.8, 5.4, out=26); foot(p, '.L', 9.2, -5.2, out=12)
    p.place('knee_pole.L', (12, -26, 18)); p.place('knee_pole.R', (-17, -22, 18))


def run(p, i):
    k = i % 4; left = 1 if i < 4 else -1; hurt = STATE[0]; heavy = 1 + .1 * hurt * (left < 0); bob = LIFT[k] * heavy; twist = 10.5 * math.cos((i + .6) / 8 * 2 * math.pi)
    sway = left * SWAY[k] * heavy; late = SWAY[k - 1] * (left if k else -left)
    aim(p, bob, twist, 11, [2, 9, 3, -6][k], sway=sway, roll=sway * (1.35 - .15 * hurt), lag=-late * 2.8, loll=sway * 2.6)
    for s, j in (('.L', i), ('.R', (i + 4) % 8)):
        t, n, pitch = STRIDE[j]; t, n = math.radians(t), math.radians(n); side = 1 if s == '.L' else -1
        y = 1.8 - THIGH * math.sin(t) - SHIN * math.sin(t - n) - side * math.sin(math.radians(twist)) * 5.6
        z = 31.2 + bob - THIGH * math.cos(t) - SHIN * math.cos(t - n)
        if j < 2: z = 4.6
        foot(p, s, 7.2 + (.9 if j < 3 else -.4), y, max(0, z - 4.6), pitch, 11); p.place('knee_pole' + s, (10 * side, -40 + 1.6 - THIGH * math.sin(t), 28))


def limb(p, s, at, along, face): p.place('foot_ik' + s, at, along, face)
def hand(p, s, at, along, face, grip=30): p.place('hand_ik' + s, at, along, face); curl(p, s, grip, grip + 8)
def poles(p, **k):
    for n, at in k.items(): p.place({'el': 'elbow_pole.L', 'er': 'elbow_pole.R', 'kl': 'knee_pole.L', 'kr': 'knee_pole.R'}[n], at)
def body(p, x, y, z, at, spine=(0, 0, 0), chest=(0, 0, 0), neck=(0, 0, 0), head=(0, 0, 0), drag=(0, 0, 0)):
    p.turn('root'); p.turn('pelvis', x, y, z, (at[0], at[1] - .3, at[2] - 33)); p.turn('spine', *spine); p.turn('chest', *chest)
    for n in ('neck1', 'neck2'): p.turn(n, *(a / 2 for a in neck))
    p.turn('head', *head); loose(p, *drag)


def pivot(p, side):
    aim(p, -4.8, side * 11, 12, 3, sway=side * 2.4, roll=side * 5, lag=-side * 5); s, o = ('.L', '.R') if side > 0 else ('.R', '.L')
    foot(p, s, 14.5, -1.5, out=36); foot(p, o, 6.2, -4, 1.2, 18, out=-2)
    p.place('knee_pole' + s, (side * 24, -24, 18)); p.place('knee_pole' + o, (-side * 8, -28, 18))


def brake(p):
    aim(p, -5.8, 0, 3, 7, -.6, -24.6); foot(p, '.L', 9.6, -11.5, 0, -14, 14); foot(p, '.R', 10.6, 8, 0, 18, 26)
    p.place('knee_pole.L', (12, -30, 22)); p.place('knee_pole.R', (-17, -24, 16))


def struck(p):
    body(p, -20, 7, 12, (1, 5, 29.5), (6, 0, 6), (-14, 0, 8), (18, 0, 8), (22, 8, 10), (-16, -14, -5))
    hold(p, (-22, -13.5, 51), -20, -32, 0); hand(p, '.L', (27, -13, 54), (.5, -.6, .6), (.4, .6, .6)); poles(p, el=(30, 14, 34), er=(-30, 6, 28))
    foot(p, '.R', 9, 7, out=24); limb(p, '.L', (9.5, -15, 9), (.1, -.8, .5), (0, .5, .8)); poles(p, kl=(13, -28, 34), kr=(-14, -24, 14))


def toppling(p):
    body(p, -46, 9, 14, (1, 5, 22), (4, 0, 6), (-6, 0, 6), (24, 0, 4), (20, 0, 12), (-22, -20, -6))
    hold(p, (-27, -8, 45), -34, -48, 0); hand(p, '.L', (30, -6, 50), (.6, -.4, .8), (0, .6, .8)); poles(p, el=(32, 26, 26), er=(-34, 24, 26))
    limb(p, '.L', (12, -23, 21), (.1, -.5, 1), (0, 1, .5)); limb(p, '.R', (-10, -20, 9), (-.1, -.8, .5), (0, .6, .8)); poles(p, kl=(15, -14, 52), kr=(-13, -18, 46))


def dropped(p):
    body(p, -30, -5, 12, (0, 5, 10.2), (20, 0, 4), (16, 0, 4), (20, 0, 2), (18, -6, 6), (26, 22, 9))
    hold(p, (-26, -2, 13), 12, -44, 0); hand(p, '.L', (28, 2, 9), (.7, -.3, -.6), (.3, .2, 1), 8); poles(p, el=(34, 20, 30), er=(-34, 18, 30))
    limb(p, '.L', (14, -21, 9), (.25, -.6, .9), (0, 1, .5)); limb(p, '.R', (-13.5, -20, 7), (-.3, -.7, .8), (0, 1, .5)); poles(p, kl=(18, -8, 44), kr=(-18, -8, 42))


def slammed(p):
    body(p, -92, 5, 14, (0, -3, 10.4), (-2, 0, 3), (-3, 0, 4), (-10, 0, 6), (-18, 0, 10), (-18, -16, 8))
    hold(p, (-29, 8, 8), -8, -70, 0); hand(p, '.L', (32, 16, 9), (.9, .3, .2), (0, 0, 1)); poles(p, el=(28, 24, 30), er=(-30, 26, 28))
    limb(p, '.L', (12, -20, 31), (.2, -.2, 1), (0, 1, .2)); limb(p, '.R', (-11, -24, 23), (-.2, -.5, 1), (0, 1, .5)); poles(p, kl=(18, -4, 60), kr=(-18, -10, 56))


def out_cold(p, stir=0):
    body(p, -90, 4, 16, (1, -4, 9.4), (1 + stir * 5, 0, 3), (3 + stir * 10, 0, 4), (6 + stir * 24, 0, 10), (-4 + stir * 22, 0, 22 - stir * 14), (4 + stir * 8, 4, -7 + stir * 5))
    hold(p, (-28.5, 3, 4), 0, -58, 0); hand(p, '.L', (31 - stir * 19, 19 - stir * 11, 5 + stir * 17), (.8 - stir * 1.6, .5, .05), (0, 0, 1)); poles(p, el=(36, 4, 28), er=(-30, 26, 26))
    limb(p, '.L', (19, -28 + stir * 9, 5.4), (.6, -.8, .5 - stir * .4), (-.2, .4, 1)); limb(p, '.R', (-13, -30, 5.4), (-.5, -.8, .5), (.2, .4, 1)); poles(p, kl=(26, -10, 50), kr=(-20, -8, 50))


def heave(p):
    body(p, -48, 40, 24, (3, 0, 11), (14, 0, -6), (12, 0, -8), (18, 0, -8), (12, 0, -10), (10, 14, 6))
    hold(p, (-21, -6, 22), 6, -30, 0); hand(p, '.L', (23, 13, 3.4), (.6, .7, 0), (0, 0, 1), 6); poles(p, el=(44, 20, 18), er=(-32, 14, 14))
    limb(p, '.L', (17, -17, 5), (.6, -1, 0), (0, 0, 1)); limb(p, '.R', (-3, -21, 7), (-.4, -1, 0), (0, 0, 1)); poles(p, kl=(26, -14, 46), kr=(-12, -14, 50))


def all_fours(p):
    body(p, 66, 0, -4, (0, 13, 23.5), (10, 0, 4), (4, 0, 2), (-26, 0, 2), (-20, 0, 2), (12, -12, 7))
    hold(p, (-19, -19, 6.4), 4, -16, 0); hand(p, '.L', (13, -19, 3.6), (.15, -1, -.15), (0, -.1, 1), 4); poles(p, el=(36, 10, 26), er=(-34, 12, 24))
    foot(p, '.L', 10, 9, out=20); limb(p, '.R', (-9.5, 25, 6), (-.1, -.35, -1), (0, -1, .3)); poles(p, kl=(20, -20, 22), kr=(-14, -14, 4))


def rising(p, k):
    aim(p, -10 + 7.4 * k, 6 - 8 * k, 24 - 15 * k, 8 - 9 * k, .6 - .6 * k, -24.6 - .4 * k, 44 + 13 * k); foot(p, '.L', 9.8, -7 + 2 * k, out=16); foot(p, '.R', 10.4, 9 - 3 * k, 0, 22 - 22 * k, 26)
    p.place('knee_pole.L', (13, -30, 18)); p.place('knee_pole.R', (-17, -26, 14))


def coil(p):
    aim(p, -12, -8, 27, 4, 3.6, -29, 40); foot(p, '.L', 9.4, -5, out=12); foot(p, '.R', 9.8, 14, 1.2, 34, 14); loose(p, 16, -6, 6)
    p.place('knee_pole.L', (14, -34, 16)); p.place('knee_pole.R', (-14, -28, 8))


def bound(p, flat, gun, gait, drag):
    body(p, *flat); hold(p, gun); poles(p, el=(30, -10, 4), er=(-30, -10, 4)); loose(p, *drag)
    for s, k, (x, y, z, pitch, knee) in (('.L', 1, gait[0]), ('.R', -1, gait[1])):
        a = math.radians(pitch); limb(p, s, (x * k, y, z), (.12 * k, -math.cos(a), -math.sin(a)), (0, -math.sin(a), math.cos(a))); p.place('knee_pole' + s, (k * 14, *knee))


LAUNCH = lambda p: bound(p, (46, 0, 0, (0, 9, 25), (8, 0, 0), (4, 0, 0), (-30, 0, 0), (-16, 0, 0)), (0, -31, 34), ((9, 31, 9, 74, (-10, 4)), (9.5, 12, 13, 60, (-34, 10))), (26, 16, -5))
STRETCH = lambda p: bound(p, (70, 0, 0, (0, 14, 21), (2, 0, 0), (-4, 0, 0), (-38, 0, 0), (-26, 0, 0)), (0, -31, 25), ((9.5, 39, 17, 98, (0, -20)), (10, 34, 12, 92, (0, -20))), (34, 24, -7))
GATHER = lambda p: bound(p, (58, 0, 0, (0, 13, 25.5), (16, 0, 0), (8, 0, 0), (-44, 0, 0), (-30, 0, 0)), (0, -29, 26), ((14.5, 1, 6.4, 14, (-30, 24)), (15, 9, 9, 34, (-30, 24))), (14, -8, 8))


def skid(p):
    aim(p, -10.6, 8, 13, 7, 2.6, -24.6, 41); foot(p, '.L', 12, -12, 0, -10, 18); foot(p, '.R', 12.5, 10, 0, 26, 30); loose(p, -10, -14, 9)
    p.place('knee_pole.L', (18, -34, 20)); p.place('knee_pole.R', (-22, -26, 8))


FALL = [struck, toppling, dropped, slammed, out_cold, lambda p: out_cold(p, 1), heave, all_fours, lambda p: rising(p, 0), lambda p: rising(p, .6), lambda p: rising(p, 1)]
DASH = [coil, LAUNCH, STRETCH, GATHER, skid, lambda p: rising(p, .5)]
LIVING = [stand] + [lambda p, i=i: run(p, i) for i in range(8)] + [lambda p: pivot(p, -1), lambda p: pivot(p, 1), brake]


def centred(fn):
    def pose(p): HOME[0] = .8; fn(p); HOME[0] = 3.0
    return pose


STRIDES = [centred(fn) for fn in LIVING]


def injured(fn, state):
    def pose(p): STATE[0] = state; fn(p); STATE[0] = 0
    return pose


def shot(p):
    body(p, 84, -8, 16, (1, 8, 9.6), (4, 0, 10), (4, 0, 8), (-10, 0, 16), (-6, 0, 30), (6, 8, 5))
    hand(p, '.L', (25, -25, 3.4), (.4, -.9, 0), (0, 0, 1), 12); hand(p, '.R', (-27, -2, 3.4), (-.7, -.7, 0), (0, 0, 1), 20); poles(p, el=(42, 2, 22), er=(-30, 24, 22))
    limb(p, '.L', (16, 31, 5), (.5, 1, -.2), (.2, -.2, -1)); limb(p, '.R', (-17, 28, 5), (-.8, .8, -.2), (0, -.2, -1)); poles(p, kl=(28, 6, 0), kr=(-38, 6, 0))


HURT = [injured(fn, 1) for fn in LIVING]
CRITICAL = [injured(fn, 2) for fn in LIVING]


def armed(fn):
    def pose(p): LONG[0] = True; fn(p); LONG[0] = False
    return pose


def jolted(state, **j):
    def pose(p): STATE[0], JOLT[0] = state, STILL | j; stand(p); STATE[0], JOLT[0] = 0, None
    return pose


"""a shot travels: paws and muzzle first, then elbows and the gun shoulder, then the back, head and fur; the last pose pushes past the aim"""
KICK = [
    jolted(0, back=5, up=4, climb=30, yaw=4, turn=-5, rock=-2, snap=-3, whip=3, flare=14, shrug=9),
    jolted(0, back=5, up=2.2, climb=15, yaw=3, turn=-9, rock=-5, snap=6, whip=-9, flare=12, shrug=14, slosh=4),
    jolted(0, back=-.4, up=-1.2, climb=-5, turn=3, rock=3, snap=2, whip=5, slosh=-3),
    jolted(1, back=6, up=7, climb=42, yaw=8, turn=-12, rock=-4, snap=-4, whip=4, flare=12, shrug=13),
    jolted(1, back=6.6, up=4, climb=24, yaw=6, turn=-17, rock=-8, snap=7, whip=-10, flare=10, shrug=16, slosh=5),
    jolted(1, back=.2, up=-1.2, climb=-6, turn=3, rock=3, snap=4, whip=5, slosh=-4),
    jolted(2, back=7, up=9, climb=50, yaw=13, turn=-19, rock=-8, snap=-7, whip=5, flare=12, shrug=15),
    jolted(2, back=8, up=5.4, climb=30, yaw=9, turn=-24, rock=-12, snap=6, whip=-10, flare=10, shrug=18, slosh=6),
    jolted(2, back=.6, up=-2, climb=-8, turn=2, rock=4, snap=6, whip=6, slosh=-5),
]
SHOVE = [armed(jolted(s, **j)) for s in range(3) for j in (
    dict(back=4.4 + s * .5, up=2.6 + s, climb=18 + 5 * s, yaw=3 + s, turn=-9 - 3 * s, rock=-5, snap=-4, whip=5, flare=8, shrug=12),
    dict(back=4.6 + s * .5, up=1.8 + s, climb=11 + 5 * s, yaw=2 + s, turn=-15 - 3 * s, rock=-7 - 2 * s, snap=9, tuck=8, whip=-11, flare=6, shrug=17, slosh=7),
    dict(back=1.2, up=-.6, climb=-3, turn=-1, rock=0, snap=4, whip=6, slosh=-5),
)]
SHOULDERED = [armed(fn) for fn in LIVING + HURT + CRITICAL]
