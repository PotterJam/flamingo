import bpy, math
from rig import V, TAILS, curl, foot, ears

THIGH, SHIN = 14.75, 15.3
STRIDE = [(33, 14, -8), (24, 48, 0), (-27, 16, 54), (-35, 46, 92), (-8, 102, 100), (26, 120, 84), (66, 86, 22), (57, 34, 2)]
LIFT = [-2.2, -3.6, -.8, 1.3]
STATE, LONG, JOLT = [0], [False], [None]
STILL = dict(back=0, up=0, climb=0, yaw=0, turn=0, rock=0, snap=0, flat=0, flare=0, shrug=0)


def aimed(dip, yaw):
    a, d = math.radians(yaw), math.radians(dip); fwd = V(math.sin(a) * math.cos(d), -math.cos(a) * math.cos(d), -math.sin(d)); side = V(math.cos(a), math.sin(a), 0); return fwd, side, side.cross(fwd) * -1


def within(p, s, at, far=22.4):
    bpy.context.view_layer.update(); a = p.arm.pose.bones['upperarm' + s].head; d = V(*at) - a
    return V(*at) if d.length <= far else a + d * (far / d.length)


def hold(p, at, dip=0, yaw=0, support=1):
    fwd, side, up = aimed(dip, yaw); at = V(*at); grip = at - fwd * 2.9 - side * 3.85 - up; near = within(p, '.R', grip); at += near - grip; p.place('gun', at, fwd, up)
    p.place('hand_ik.R', near, fwd + side * .16, up * 1.35 - side); curl(p, '.R', 74, 88, -26)
    if support:
        p.place('hand_ik.L', at - fwd * 2.5 + side * 4.2 - up * 1.7, fwd - side * .32, up * 1.35 + side + fwd * .2); curl(p, '.L', 66, 82, -30)


def brace(p, at, dip=0, yaw=0):
    fwd, side, up = aimed(dip, yaw); at = V(*at); p.place('gun', at, fwd, up)
    p.place('hand_ik.R', at - fwd * 2.6 - side * 3.7 - up, fwd + side * .16, up * 1.35 - side); curl(p, '.R', 74, 88, -26)
    p.place('hand_ik.L', at + fwd * 7.4 + side * 5.3 - up * 1.4, fwd - side * .45, up * 1.2 + side + fwd * .2); curl(p, '.L', 60, 78, -20)


def aim(p, bob=0, twist=0, lean=9, nod=0, shove=0, reach=-24, high=62, flat=0):
    s, long, j = STATE[0], LONG[0], JOLT[0] or STILL; lean += 4 * s + j['rock']; level = -1.25 * lean
    blade = ([-34, -30, -26] if long else [-28, -8, 4])[s] + j['turn']; gun, free = [(4, -14), (4, -12), (4, -10)][s] if long else [(10, -8), (4, 0), (6, 6)][s]
    p.turn('root'); p.turn('pelvis', x=lean * .4, z=twist, move=(7 if long else 0, -.7 + shove + (0 if long else [0, 2, 3][s]), bob)); p.turn('clavicle.R', z=gun - j['shrug']); p.turn('clavicle.L', z=free - j['shrug'] * .4)
    p.turn('spine', x=lean * .55, y=1.5 * s, z=blade * .45 - twist * .75); p.turn('chest', x=lean * .4, z=blade * .55 - twist * .55)
    p.turn('neck1', x=level * .1 - 10 + 5 * s, y=2 * s + 8 * long, z=-blade * .5); p.turn('neck2', x=level * .3 - 2, y=2 * s + 7 * long, z=-blade * .3)
    p.turn('head', x=level * .5 - 1 + nod + 1 * s + j['snap'], y=5 * s - 11 * long, z=5 * s - twist * .1 - blade * .2)
    ears(p, back=30 + 3 * s + flat + j['flat'], out=22 + 5 * s + j['flat'] * .5, left=-4, right=3 * s)
    at = ((0, -16 + j['back'], 58 - 2 * s + bob * .5 + j['up']) if long else (0, reach + shove + j['back'], high - 4 * s + bob * .5 + j['up']))
    if long:
        brace(p, at, -j['climb'], j['yaw']); p.place('elbow_pole.R', (-34 - j['flare'], 0, 44)); p.place('elbow_pole.L', (30 + j['flare'], -8, 26)); return
    hold(p, at, -j['climb'], j['yaw'], not s); p.place('elbow_pole.R', (-20 - j['flare'], 4, high - 32)); p.place('elbow_pole.L', (34 + j['flare'], 0, high - 38))
    if s:
        p.place('hand_ik.L', (3.5 - 2.5 * s, -9 + shove, 46 + bob), (-.9, -.25, .3), (0, -1, .1)); p.place('elbow_pole.L', (32, 0, 40)); curl(p, '.L', 30, 34)


def whip(p, start, end, curve=0, rise=0, up=(0, .25, 1), puff=1):
    dirs = []
    for i in range(8):
        t = i / 7; a = math.radians(start + (end - start) * t + curve * math.sin(t * math.pi)); dirs.append((math.sin(a), math.cos(a), rise[0] + (rise[1] - rise[0]) * t if isinstance(rise, tuple) else rise))
    p.stream(TAILS, dirs, up); p.puff(puff)


def stand(p):
    aim(p, -3.4); foot(p, '.R', 6.4, 5.4, out=24); foot(p, '.L', 6.0, -5.4, out=6)
    p.place('knee_pole.L', (8, -26, 20)); p.place('knee_pole.R', (-12, -22, 20)); whip(p, 10, 80, -20, (-.5, .3))


def run(p, i):
    k = i % 4; bob = LIFT[k]; twist = 13 * math.cos((i + .6) / 8 * 2 * math.pi)
    aim(p, bob, twist, 13, [0, 1, -1, -2][k], flat=[16, 22, 10, 4][k])
    for s, j in (('.L', i), ('.R', (i + 4) % 8)):
        t, n, pitch = STRIDE[j]; t, n = math.radians(t), math.radians(n); side = 1 if s == '.L' else -1
        y = 1.6 - THIGH * math.sin(t) - SHIN * math.sin(t - n) - side * math.sin(math.radians(twist)) * 3.1; z = 34.5 + bob - THIGH * math.cos(t) - SHIN * math.cos(t - n)
        if j < 2: z = 4.6
        foot(p, s, 2.7, y, max(0, z - 4.6), pitch, 2); p.place('knee_pole' + s, (3.4 * side, -40 + 1.6 - THIGH * math.sin(t), 30))
    whip(p, 0, 0, 20 * math.sin(i / 4 * math.pi), .1)


def limb(p, s, at, along, face): p.place('foot_ik' + s, at, along, face)
def hand(p, s, at, along, face, grip=30): p.place('hand_ik' + s, within(p, s, at), along, face); curl(p, s, grip, grip + 8)
def poles(p, **k):
    for n, at in k.items(): p.place({'el': 'elbow_pole.L', 'er': 'elbow_pole.R', 'kl': 'knee_pole.L', 'kr': 'knee_pole.R'}[n], at)
def body(p, x, y, z, at, spine=(0, 0, 0), chest=(0, 0, 0), neck=(0, 0, 0), head=(0, 0, 0), ear=(20, 16)):
    p.turn('root'); p.turn('pelvis', x, y, z, (at[0], at[1] - .3, at[2] - 36)); p.turn('spine', *spine); p.turn('chest', *chest); p.turn('clavicle.L'); p.turn('clavicle.R')
    for n in ('neck1', 'neck2'): p.turn(n, *(a / 2 for a in neck))
    p.turn('head', *head); ears(p, *ear)


def pivot(p, side):
    aim(p, -4.4, side * 14, 13, 2, flat=10); s, o = ('.L', '.R') if side > 0 else ('.R', '.L')
    foot(p, s, 11.5, -1.5, out=34); foot(p, o, 2.6, -6, 1.2, 18, out=-6)
    p.place('knee_pole' + s, (side * 20, -24, 20)); p.place('knee_pole' + o, (-side * 4, -28, 20)); whip(p, -side * 60, -side * 10, 0, -.1)


def brake(p):
    aim(p, -6.2, 0, 7, 4, -2.5, -21.5, flat=16); foot(p, '.L', 6, -14, 0, -16, 10); foot(p, '.R', 7.8, 8, 0, 20, 24)
    p.place('knee_pole.L', (7, -30, 24)); p.place('knee_pole.R', (-12, -24, 18)); whip(p, -20, 60, 0, (.4, .1))


def struck(p):
    body(p, -20, 6, 12, (1, 3, 33), (-12, 0, 8), (-10, 0, 8), (10, 0, 6), (18, 6, 8), (46, 40))
    hold(p, (-18.5, -11, 57), -20, -36, 0); hand(p, '.L', (23, -13, 61), (.5, -.6, .6), (.4, .6, .6), 10); poles(p, el=(26, 14, 40), er=(-26, 6, 34))
    foot(p, '.R', 5, 2, out=20); limb(p, '.L', (7, -20, 15), (.1, -.7, .7), (0, .5, .8)); poles(p, kl=(9, -28, 40), kr=(-9, -24, 18)); whip(p, -10, 40, 30, (-.6, .8), puff=1.45)


def twisting(p):
    body(p, -52, 62, 40, (3, 1, 25), (10, 26, -10), (12, 26, -12), (10, 10, -14), (14, 10, -16), (50, 44))
    hold(p, (-20, -6, 34), -6, -58, 0); hand(p, '.L', (9, -24, 30), (.1, -.8, -.5), (.2, -.4, .8), 10); poles(p, el=(30, -16, 34), er=(-28, 18, 20))
    limb(p, '.L', (20, -18, 40), (.5, -.6, .7), (.2, .7, .6)); limb(p, '.R', (13, -26, 24), (.4, -.8, .4), (0, .5, .8)); poles(p, kl=(12, -20, 70), kr=(20, -6, 54)); whip(p, 70, -40, 0, (.1, .5), puff=1.4)


def pounced(p):
    body(p, 62, -8, -10, (3, 9, 16), (12, 0, 6), (10, 0, 6), (-30, 0, 4), (-26, 0, 4), (56, 40))
    hold(p, (-21, -14, 7), 6, -46, 0); hand(p, '.L', (19, -20, 2.4), (.35, -1, -.1), (0, 0, 1), 8); poles(p, el=(38, -4, 26), er=(-38, -4, 22))
    limb(p, '.L', (17, 10, 4.6), (.5, -.9, -.3), (0, 0, 1)); limb(p, '.R', (-12, 17, 4.6), (-.4, -.9, -.4), (0, 0, 1)); poles(p, kl=(34, -14, 22), kr=(-32, -10, 22)); whip(p, 30, -30, 30, (.4, .7), puff=1.35)


def flattened(p, stir=0):
    body(p, 86 - 8 * stir, 10 - 4 * stir, -16 + 4 * stir, (2, 8, 6 + 1.5 * stir), (2 - 10 * stir, 0, 8), (0 - 8 * stir, 0, 8), (-14 - 26 * stir, 0, 6), (-24 - 14 * stir, 28 - 20 * stir, 34 - 24 * stir), (62, 46))
    hold(p, (-24, -20, 4), 0, -52, 0); hand(p, '.L', (24 - 7 * stir, -14 - 2 * stir, 2.6), (.75 - .5 * stir, -.8, 0), (0, 0, 1), 14); poles(p, el=(34, 10, 20), er=(-36, 4, 14))
    limb(p, '.L', (21, 21, 3.6), (.8, .5, -.3), (.2, 0, .7)); limb(p, '.R', (-9, 36, 4), (-.3, 1, -.3), (0, -.5, -1)); poles(p, kl=(40, 4, 10), kr=(-14, 20, -20)); whip(p, 20 + 10 * stir, 95 - 60 * stir, 40, (-.25, 0 + .1 * stir))


def shaken(p):
    body(p, 58, 6, -6, (1, 8, 13), (-4, 4, 4), (-6, 4, 4), (-26, 0, -6), (-18, -16, -22), (40, 54))
    hold(p, (-15, -20, 8), 4, -28, 0); hand(p, '.L', (14, -20, 2.4), (.1, -1, -.05), (0, 0, 1), 10); poles(p, el=(34, 2, 24), er=(-36, 0, 22))
    limb(p, '.L', (15, 9, 4.6), (.45, -.9, -.3), (0, 0, 1)); limb(p, '.R', (-11, 21, 5), (-.3, -.6, -.7), (0, -.4, .8)); poles(p, kl=(32, -16, 20), kr=(-28, -8, 14)); whip(p, 10, -50, 20, (-.1, .3))


def coiled(p):
    body(p, 40, 0, -10, (0, 7, 18), (16, 0, 5), (12, 0, 5), (-32, 0, 0), (-22, 0, 0), (40, 26))
    hold(p, (-12, -17, 20), 8, -26, 0); hand(p, '.L', (12, -18, 3), (0, -1, -.1), (0, 0, 1), 10); poles(p, el=(36, 0, 30), er=(-30, 2, 24))
    limb(p, '.L', (9, -1, 4.6), (.25, -1, -.6), (0, 0, 1)); limb(p, '.R', (-9, 10, 5.6), (-.2, -.7, -.7), (0, -.4, .8)); poles(p, kl=(20, -30, 20), kr=(-18, -26, 14)); whip(p, -20, 40, 20, (0, .3))


def rising(p, k):
    aim(p, -12 + 9 * k, 8 - 10 * k, 28 - 14 * k, 4 - 4 * k, 0, -23 - k, 46 + 16 * k, flat=20 - 16 * k); foot(p, '.L', 6.4, -8 + 2 * k, out=12); foot(p, '.R', 6.6, 9 - 3 * k, 0, 24 - 24 * k, 22)
    p.place('knee_pole.L', (9, -30, 20)); p.place('knee_pole.R', (-12, -26, 16)); whip(p, -16 + 20 * k, 30, 10, -.2)


def crouch(p):
    aim(p, -14, -10, 38, 0, 4, -27, 40, flat=14); foot(p, '.L', 5.6, -3, 0, 14, out=6); foot(p, '.R', 5.4, 15, 1.5, 38, 6)
    p.place('knee_pole.L', (10, -34, 18)); p.place('knee_pole.R', (-9, -28, 10)); whip(p, -10, 50, 30, (.2, .4))


def leap(p, flat, reach, legs, bend=0, tail=(0, 0, 0), level=0):
    body(p, 42 + 34 * flat, 0, 0, (0, 11 + 5 * flat, 28 - 5 * flat), (5 + bend, 0, 0), (2 + bend, 0, 0), (-30 - 16 * flat - bend, 0, 0), (-22 - 14 * flat - bend, 0, 0), (52, 14))
    hold(p, (0, -26 - reach, 32 - 8 * flat)); poles(p, el=(22, 8, 8), er=(-22, 8, 8))
    for s, k, (y, z, way) in (('.L', 1, legs[0]), ('.R', -1, legs[1])):
        a = math.radians(way); along = (.05 * k, math.cos(a), math.sin(a)); limb(p, s, (4.6 * k, y, z), along, (0, math.sin(a), -math.cos(a)) if way > -100 else (0, .3, 1))
    poles(p, kl=(8, -6, -30), kr=(-8, -6, -30)); whip(p, *tail, (.25, .1))


def landing(p):
    aim(p, -13, 8, 26, 0, 3, -23, 44, flat=20); foot(p, '.L', 7.4, -14, 0, -10, 12); foot(p, '.R', 8.4, 8, 0, 26, 24)
    p.place('knee_pole.L', (12, -34, 22)); p.place('knee_pole.R', (-16, -26, 10)); whip(p, -30, 50, 20, (.5, .3))


FALL = [struck, twisting, pounced, lambda p: flattened(p), lambda p: flattened(p), lambda p: flattened(p, 1), shaken, coiled, lambda p: rising(p, 0), lambda p: rising(p, .6), lambda p: rising(p, 1)]
DASH = [crouch, lambda p: leap(p, .35, 2, ((26, 9, -80), (32, 5, -70)), 0, (0, 0, 14)), lambda p: leap(p, 1, 2.6, ((42, 22, 10), (45, 26, 14)), -3, (0, 0, -10)),
        lambda p: leap(p, .8, 3, ((13, 9, -120), (33, 16, -40)), 7, (-14, 20, 0)), landing, lambda p: rising(p, .5)]
LIVING = [stand] + [lambda p, i=i: run(p, i) for i in range(8)] + [lambda p: pivot(p, -1), lambda p: pivot(p, 1), brake]


def injured(fn, state):
    def pose(p): STATE[0] = state; fn(p); STATE[0] = 0
    return pose


def shot(p):
    body(p, -88, 8, 20, (1, -8, 6.6), (2, 0, 6), (2, 0, 6), (14, 0, 6), (20, 8, 14), (4, 34))
    hand(p, '.L', (28, 8, 3), (.9, .5, 0), (0, 0, -1), 24); hand(p, '.R', (-21, 15, 4), (-.3, 1, 0), (0, 0, -1), 34); poles(p, el=(30, 30, 20), er=(-34, 10, 20))
    limb(p, '.L', (17, -33, 4.4), (.8, -.7, .3), (-.2, .4, 1)); limb(p, '.R', (-3, -35, 4.4), (-.5, -.9, .4), (0, .4, 1)); poles(p, kl=(34, -16, 30), kr=(-22, -20, 40)); whip(p, 150, 60, 40, (-.05, 0), (0, 0, 1))


HURT = [injured(fn, 1) for fn in LIVING]
CRITICAL = [injured(fn, 2) for fn in LIVING]
def armed(fn):
    def pose(p): LONG[0] = True; fn(p); LONG[0] = False
    return pose
def jolted(state, **j):
    def pose(p): STATE[0], JOLT[0] = state, STILL | j; stand(p); STATE[0], JOLT[0] = 0, None
    return pose


"""a shot travels: hands and muzzle first, then elbows and the gun shoulder, then the back and head; the ears pin flat a beat late; the last pose pushes past the aim"""
KICK = [
    jolted(0, back=6, up=4.5, climb=34, yaw=5, turn=-7, rock=-4, snap=-4, flat=10, flare=16, shrug=10),
    jolted(0, back=5.4, up=2.4, climb=17, yaw=3, turn=-10, rock=-8, snap=8, flat=34, flare=12, shrug=14),
    jolted(0, back=0, up=-1.2, climb=-4, turn=3, rock=3, snap=3, flat=12),
    jolted(1, back=7, up=8, climb=46, yaw=9, turn=-14, rock=-6, snap=-5, flat=10, flare=14, shrug=14),
    jolted(1, back=7.4, up=4.5, climb=26, yaw=6, turn=-18, rock=-9, snap=8, flat=30, flare=10, shrug=16),
    jolted(1, back=.6, up=-1, climb=-5, turn=3, rock=3, snap=4, flat=12),
    jolted(2, back=8, up=10, climb=54, yaw=14, turn=-20, rock=-9, snap=-6, flat=8, flare=14, shrug=16),
    jolted(2, back=9, up=6, climb=32, yaw=10, turn=-24, rock=-12, snap=6, flat=26, flare=10, shrug=18),
    jolted(2, back=1, up=-2, climb=-8, turn=2, rock=4, snap=6, flat=10),
]
SHOVE = [armed(jolted(s, **j)) for s in range(3) for j in (
    dict(back=5.5 + s * .5, up=3 + s, climb=20 + 5 * s, yaw=3 + s, turn=-12 - 3 * s, rock=-7, snap=-5, flat=12, flare=8, shrug=12),
    dict(back=5 + s * .5, up=2 + s, climb=12 + 5 * s, yaw=2 + s, turn=-17 - 3 * s, rock=-10 - 2 * s, snap=12, flat=36, flare=6, shrug=16),
    dict(back=1.6, up=-.6, climb=-3, turn=-2, rock=-2, snap=4, flat=14),
)]
SHOULDERED = [armed(fn) for fn in LIVING + HURT + CRITICAL]
