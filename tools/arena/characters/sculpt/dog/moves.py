import math
from rig import V, TAILS, curl, foot

THIGH, SHIN = 14.75, 15.3
STRIDE = [(34, 18, -8), (26, 54, 0), (-25, 20, 50), (-33, 50, 88), (-4, 102, 100), (28, 122, 86), (67, 92, 26), (55, 40, 4)]
LIFT = [-1.7, -4.0, -.6, 1.8]
READY = [(14, 6), (22, -26), (32, -48)]
DROOP = [[], [(20, -10), (30, -46), (36, -64)], [(24, -22), (34, -62), (40, -74)]]


def hold(p, at, dip=0, yaw=0, support=1):
    a, d = math.radians(yaw), math.radians(dip); fwd = V(math.sin(a) * math.cos(d), -math.cos(a) * math.cos(d), -math.sin(d)); side = V(math.cos(a), math.sin(a), 0); up = side.cross(fwd) * -1
    at = V(*at); p.place('gun', at, fwd, up)
    p.place('hand_ik.R', at - fwd * 2.9 - side * 3.85 - up, fwd + side * .16, up * 1.35 - side); curl(p, '.R', 74, 88, -26)
    if support:
        p.place('hand_ik.L', at - fwd * 2.5 + side * 4.2 - up * 1.7, fwd - side * .32, up * 1.35 + side + fwd * .2); curl(p, '.L', 66, 82, -30)


def elbows(p, wide=17, low=30, back=2):
    for s, k in (('.L', 1), ('.R', -1)): p.place('elbow_pole' + s, (k * wide, back, low))


WAG = [(0, 1, .1), (0, 1, .4), (0, .9, .7), (0, .6, 1)]
STATE = [0]
LONG = [False]
JOLT = [None]
STILL = dict(tuck=0, back=0, up=0, climb=0, yaw=0, turn=0, rock=0, snap=0, whip=0, flare=0, shrug=0, fling=0)


def brace(p, at, dip=0, yaw=0):
    a, d = math.radians(yaw), math.radians(dip); fwd = V(math.sin(a) * math.cos(d), -math.cos(a) * math.cos(d), -math.sin(d)); side = V(math.cos(a), math.sin(a), 0); up = side.cross(fwd) * -1
    at = V(*at); p.place('gun', at, fwd, up)
    p.place('hand_ik.R', at - fwd * 2.6 - side * 3.7 - up, fwd + side * .16, up * 1.35 - side); curl(p, '.R', 74, 88, -26)
    p.place('hand_ik.L', at + fwd * 7.4 + side * 5.3 - up * 1.4, fwd - side * .45, up * 1.2 + side + fwd * .2); curl(p, '.L', 60, 78, -20)


def aim(p, bob=0, twist=0, lean=12, nod=0, shove=0, reach=-23.4, high=61, ears=None):
    s, long, j = STATE[0], LONG[0], JOLT[0] or STILL; lean += 2 - s + j['rock']
    blade = ([-34, -30, -26] if long else [-26, -8, 4])[s] + j['turn']; gun, free = [(4, -14), (4, -12), (4, -10)][s] if long else [(10, -8), (4, 0), (6, 6)][s]
    p.turn('root'); p.turn('pelvis', x=lean * .45, z=twist, move=(4.8 if long else 0, 1.6 + shove + (1.6 if long else [0, 2.0, 2.4][s]), bob)); p.turn('clavicle.R', z=gun - j['shrug']); p.turn('clavicle.L', z=free - j['shrug'] * .4)
    p.turn('spine', x=lean * .5 + 3 * s, y=1.5 * s, z=blade * .45 - twist * .75); p.turn('chest', x=lean * .35, z=blade * .55 - twist * .55)
    level = 4 + 6 * s + nod - lean * 1.3 - 3 * s
    p.turn('neck1', x=level * .45 + j['tuck'] * .5, y=2 * s + 14 * long, z=-blade * .35); p.turn('neck2', x=level * .3 + j['tuck'] * .5, y=2 * s + 8 * long, z=-blade * .3); p.turn('neck3', x=0, z=-blade * .2)
    p.turn('head', x=level * .25 + j['snap'], y=5 * s - 20 * long, z=5 * s - twist * .1 - blade * .15)
    left, right = ears or ((READY, READY) if not s else (DROOP[s], [(a + 4, e - 8) for a, e in DROOP[s]])); w = j['whip']
    left, right = ([(a + j['fling'] * f, e + w * f - (0 if not ears else 10 * s)) for (a, e), f in zip(q, (.4, .9, 1.5))] for q in (left, right)); p.ears(left, right)
    at = ((0, -18 + j['back'], 57 - 2 * s + bob * .5 + j['up']) if long else (0, reach + shove + j['back'], high - 4 * s + bob * .5 + j['up']))
    if long:
        brace(p, at, -j['climb'], j['yaw']); p.place('elbow_pole.R', (-34 - j['flare'], 0, 44)); p.place('elbow_pole.L', (30 + j['flare'], -8, 26)); return
    hold(p, at, -j['climb'], j['yaw'], not s); p.place('elbow_pole.R', (-20 - j['flare'], 4, high - 32)); p.place('elbow_pole.L', (34 + j['flare'], 0, high - 38))
    if s:
        p.place('hand_ik.L', (3.5 - 2.5 * s, -10 + shove, 46 + bob), (-.9, -.25, .3), (0, -1, .1)); p.place('elbow_pole.L', (32, 0, 40)); curl(p, '.L', 30, 34)


def stand(p):
    aim(p, -3.4); foot(p, '.R', 6.8, 5.2, out=24); foot(p, '.L', 6.4, -5.2, out=8)
    p.place('knee_pole.L', (8, -26, 20)); p.place('knee_pole.R', (-12, -22, 20)); p.stream(TAILS, WAG)


def flapping(i):
    beat = lambda lag: math.cos((i - lag) / 4 * 2 * math.pi); sway = lambda lag: math.cos((i - lag) / 8 * 2 * math.pi)
    return [[(a - s * beat(lag) + k * b * sway(lag * 2), e + f * beat(lag)) for a, s, b, e, f, lag in ((22, 9, 8, 8, 14, .7), (31, 17, 12, -10, 22, 1.2), (38, 26, 16, -18, 28, 1.8))] for k in (1, -1)]


def run(p, i):
    k = i % 4; bob = LIFT[k]; twist = 13 * math.cos((i + .6) / 8 * 2 * math.pi)
    aim(p, bob, twist, 14, [3, 7, -1, -5][k], ears=flapping(i))
    for s, j in (('.L', i), ('.R', (i + 4) % 8)):
        t, n, pitch = STRIDE[j]; t, n = math.radians(t), math.radians(n); side = 1 if s == '.L' else -1
        y = 1.6 - THIGH * math.sin(t) - SHIN * math.sin(t - n) - side * math.sin(math.radians(twist)) * 3.1
        z = 34.5 + bob - THIGH * math.cos(t) - SHIN * math.cos(t - n)
        if j < 2: z = 4.6
        foot(p, s, 3.9, y, z - 4.6, pitch, 4); p.place('knee_pole' + s, (4.6 * side, -40 + 1.6 - THIGH * math.sin(t), 30))
    p.stream(TAILS, WAG)


def limb(p, s, at, along, face): p.place('foot_ik' + s, at, along, face)
def hand(p, s, at, along, face, grip=30): p.place('hand_ik' + s, at, along, face); curl(p, s, grip, grip + 8)
def poles(p, **k):
    for n, at in k.items(): p.place({'el': 'elbow_pole.L', 'er': 'elbow_pole.R', 'kl': 'knee_pole.L', 'kr': 'knee_pole.R'}[n], at)
def body(p, x, y, z, at, spine=(0, 0, 0), chest=(0, 0, 0), neck=(0, 0, 0), head=(0, 0, 0)):
    p.turn('root'); p.turn('pelvis', x, y, z, (at[0], at[1] - .3, at[2] - 36)); p.turn('spine', *spine); p.turn('chest', *chest)
    for n in ('neck1', 'neck2', 'neck3'): p.turn(n, *(a / 3 for a in neck))
    p.turn('head', *head)


def pivot(p, side):
    out, back = [(-14, 12), (-20, 2), (-24, -12)], [(40, 4), (62, -14), (74, -28)]
    aim(p, -4.4, side * 12, 14, 3, ears=(out, back) if side > 0 else (back, out)); s, o = ('.L', '.R') if side > 0 else ('.R', '.L')
    foot(p, s, 11.5, -1.5, out=34); foot(p, o, 3.2, -5, 1.2, 18, out=-4)
    p.place('knee_pole' + s, (side * 20, -24, 20)); p.place('knee_pole' + o, (-side * 4, -28, 20)); p.stream(TAILS, WAG)


def brake(p):
    fling = [(-6, 16), (-28, 10), (-46, -6)]
    aim(p, -5.4, 0, 9, 8, -1, -22.4, ears=(fling, [(a + 6, e - 6) for a, e in fling])); foot(p, '.L', 6, -13, 0, -14, 10); foot(p, '.R', 7.4, 8, 0, 20, 22)
    p.place('knee_pole.L', (7, -30, 24)); p.place('knee_pole.R', (-11, -24, 18)); p.stream(TAILS, WAG)


def struck(p):
    body(p, -24, 8, 14, (1, 4, 32), (-12, 0, 8), (-10, 0, 10), (4, 0, 8), (20, 8, 10))
    p.ears([(-30, 40), (-50, 30), (-62, 8)], [(-34, 34), (-56, 22), (-70, 0)], False)
    hold(p, (-19.2, -11.8, 56), -18, -34, 0); hand(p, '.L', (24, -12, 60), (.5, -.6, .6), (.4, .6, .6)); poles(p, el=(26, 14, 40), er=(-26, 6, 34))
    foot(p, '.R', 5, 3, out=20); limb(p, '.L', (7, -19, 14), (.1, -.7, .7), (0, .5, .8)); poles(p, kl=(9, -28, 40), kr=(-9, -24, 18))
    p.stream(TAILS, [(.2, .5, -.8), (.4, .1, -1), (.4, -.4, -.9), (.2, -.8, -.5)])


def airborne(p):
    body(p, -68, 12, 18, (1, 0, 26), (-8, 0, 6), (-8, 0, 6), (18, 0, 0), (22, 0, 14))
    p.ears([(-36, 30), (-58, 34), (-74, 18)], [(-30, 26), (-56, 30), (-76, 12)], False)
    hold(p, (-24, 2, 40), -10, -62, 0); hand(p, '.L', (27, 8, 42), (.8, -.3, .5), (0, .3, 1)); poles(p, el=(28, 30, 20), er=(-30, 28, 20))
    limb(p, '.L', (10, -28, 40), (.1, -.4, 1), (0, 1, .4)); limb(p, '.R', (-3, -31, 30), (-.1, -.6, .8), (0, .8, .6)); poles(p, kl=(12, -18, 70), kr=(-6, -14, 66))
    p.stream(TAILS, [(.4, -.3, -.8), (.7, -.7, -.3), (.5, -1, .1), (.1, -1, .3)])


def landed(p, skid=0):
    body(p, -96 + skid * 6, 10 - skid * 6, 22 + skid * 8, (1, -3 + skid * 2, 7), (4, 0, 4), (6, 0, 4), (2 + 8 * skid, 0, 8), (-10 + 20 * skid, 0, 12))
    p.ears([(28 - 60 * skid, 34 - 28 * skid), (42 - 90 * skid, 18 - 14 * skid), (52 - 104 * skid, -6 + 4 * skid)], [(34 - 40 * skid, 26 - 22 * skid), (50 - 70 * skid, 12 - 8 * skid), (60 - 84 * skid, -8 + 6 * skid)], False)
    hold(p, (-28, 8 - skid * 4, 5), 0, -78 + skid * 14, 0); hand(p, '.L', (30, 14 + skid * 4, 4), (.9, .2, -.1), (0, 0, 1)); poles(p, el=(24, 24, 26), er=(-26, 24, 26))
    limb(p, '.L', (12, -26 - skid * 5, 26 - skid * 18), (.2, -.5, 1), (0, 1, .5)); limb(p, '.R', (-6, -24, 15 - skid * 9), (-.3, -.8, .5 - skid * .4), (0, .4, 1)); poles(p, kl=(16, -10, 60), kr=(-14, -8, 58))
    p.stream(TAILS, [(.8, -.5, -.1), (1, -.4, 0), (1, -.1, .1), (.8, .4, .1)])


def out_cold(p, stir=0):
    body(p, -90, 6, 30, (1, -1, 6.4), (2, 0, 4), (4 + stir * 6, 0, 6), (4 + stir * 12, 0, 14), (-4 + stir * 16, 0, 24 - stir * 12))
    p.ears([(4 + 20 * stir, -4), (12 + 20 * stir, -6), (22 + 14 * stir, -2)], [(-10 + 30 * stir, -4 + 20 * stir), (-22 + 40 * stir, -6 + 14 * stir), (-34 + 50 * stir, -2)], False)
    hold(p, (-28, 4, 4), 0, -62, 0); hand(p, '.L', (28 - stir * 12, 22 - stir * 14, 4 + stir * 9), (.7 - stir * 1.4, .6, .1), (0, 0, 1)); poles(p, el=(30, 6, 26), er=(-26, 26, 24))
    limb(p, '.L', (17, -30, 4.4), (.7, -.8, .4), (-.2, .4, 1)); limb(p, '.R', (0, -21 + stir * 2, 4.6), (-.3, -1, 0), (0, 0, 1)); poles(p, kl=(24, -10, 50), kr=(-16, -8, 60))
    p.stream(TAILS, [(1, -.4, -.1), (1, 0, 0), (.9, .5, 0), (.4, 1, .1)])


def rolled(p):
    body(p, -58, 34, 26, (2, 1, 9), (16, 0, -6), (14, 0, -8), (14, 0, -10), (12, 0, -8))
    p.ears([(20, -30), (30, -46), (34, -40)], [(34, 10), (46, -6), (52, -26)], False)
    hold(p, (-20.4, .8, 14), 0, -36, 0); hand(p, '.L', (20, 16, 2.6), (.6, .7, 0), (0, 0, 1), 6); poles(p, el=(38, 22, 20), er=(-28, 18, 16))
    limb(p, '.L', (14, -20, 4.6), (.5, -1, 0), (0, 0, 1)); limb(p, '.R', (-3, -17, 4.6), (-.5, -1, 0), (0, 0, 1)); poles(p, kl=(22, -16, 50), kr=(-14, -16, 50))
    p.stream(TAILS, [(.9, .2, -.2), (1, .5, 0), (.7, .9, .1), (.2, 1, .2)])


def allfours(p):
    body(p, 52, 0, -8, (0, 8, 19), (12, 0, 4), (8, 0, 4), (-34, 0, 2), (-8, 0, 2))
    p.ears([(10, -30), (4, -58), (-6, -70)], [(12, -34), (6, -60), (-4, -72)], False)
    hold(p, (-13.5, -21, 8), 0, -24, 0); hand(p, '.L', (11, -22, 3.4), (.2, -1, 0), (0, 0, 1), 6); poles(p, el=(30, -4, 24), er=(-28, 2, 22))
    limb(p, '.L', (6, 26, 4), (.1, .6, -1), (0, 1, .5)); limb(p, '.R', (-6, 25, 4), (-.1, .6, -1), (0, 1, .5)); poles(p, kl=(8, -20, 0), kr=(-8, -20, 0))
    p.stream(TAILS, [(.2, 1, .2), (.4, 1, .2), (.2, 1, .1), (-.2, 1, 0)])


def shaking(p, side, k):
    whirl = [(4, 24 * side + 6), (2, 40 * side), (-4, 52 * side)], [(4, -24 * side + 6), (2, -40 * side), (-4, -52 * side)]
    aim(p, -10 + 6 * k, 8 * side, 24 - 8 * k, 10 - 6 * k, 0, -22.5 - 1.5 * k, 46 + 12 * k, ears=whirl)
    p.turn('neck3', y=14 * side, z=10 * side); p.turn('head', x=4, y=20 * side, z=12 * side); p.ears(*whirl, False)
    foot(p, '.L', 6.6, -8 + 2 * k, out=12); foot(p, '.R', 7, 9 - 3 * k, 0, 24 - 24 * k, 22)
    p.place('knee_pole.L', (9, -30, 20)); p.place('knee_pole.R', (-12, -26, 16)); p.stream(TAILS, [(-.4 * side, 1, .2), (-.8 * side, 1, .3), (-.4 * side, 1, .4), (.5 * side, 1, .4)])


def rising(p, k, ears=None):
    aim(p, -11 + 8 * k, 6 - 8 * k, 26 - 14 * k, 6 - 8 * k, 0, -22.5 - 1.5 * k, 46 + 15 * k, ears=ears); foot(p, '.L', 6.6, -8 + 2 * k, out=12); foot(p, '.R', 7, 9 - 3 * k, 0, 24 - 24 * k, 22)
    p.place('knee_pole.L', (9, -30, 20)); p.place('knee_pole.R', (-12, -26, 16)); p.stream(TAILS, WAG)


def crouch(p):
    aim(p, -12, -10, 34, 2, 3, -26, 42, ears=([(20, 24), (30, 18), (38, 6)],) * 2); foot(p, '.L', 5.6, -6, out=6); foot(p, '.R', 5.4, 15, 1.5, 38, 6)
    p.place('knee_pole.L', (8, -34, 18)); p.place('knee_pole.R', (-7, -28, 10)); p.stream(TAILS, [(0, 1, .5), (0, 1, .8), (.1, .8, .8), (.2, .8, .5)])


def dive(p, flat, reach, kick, wave=0):
    body(p, 40 + 36 * flat, 0, 0, (0, 11 + 5 * flat, 27 - 5 * flat), (6, 0, 0), (2, 0, 0), (-34 - 26 * flat, 0, 0), (-8 - 8 * flat, 0, 0))
    spread = 12 - 8 * flat; p.ears([(50 + spread * wave, 16), (70 + 10 * wave, 10 - 10 * wave), (84 - 22 * wave, 2)], [(54 - 6 * wave, 14), (74 - 14 * wave, 8 + 8 * wave), (84 + 6 * wave, 0)], False)
    hold(p, (0, -25 - reach, 32 - 8 * flat)); elbows(p, 22, 8, -14)
    l, r = kick; y = 9 - 4 * flat; limb(p, '.L', (4.4, y + l[0], l[1]), (.05, .25, -1), (0, -1, -.25)); limb(p, '.R', (-4.6, y + r[0], r[1]), (-.05, .4, -1), (0, -1, -.4)); poles(p, kl=(6, 12, -30), kr=(-6, 12, -30))
    p.stream(TAILS, [(-.1 + wave * .3, 1, .5), (-.1 - wave * .3, 1, .3), (.1 + wave * .3, 1, .1), (.1 - wave * .3, 1, 0)])


def slide(p):
    fling = [(-10, 20), (-34, 12), (-52, -4)]
    aim(p, -9, 9, 12, 6, 3, -22, 47, ears=(fling, [(a + 8, e - 4) for a, e in fling])); foot(p, '.L', 7, -15, 0, -10, 10); foot(p, '.R', 8, 11, 0, 30, 24)
    p.place('knee_pole.L', (9, -34, 22)); p.place('knee_pole.R', (-13, -26, 10)); p.stream(TAILS, [(.3, .8, .6), (.6, .5, .8), (.5, .2, 1), (.2, -.3, 1)])


FALL = [struck, airborne, landed, lambda p: landed(p, 1), out_cold, lambda p: out_cold(p, 1), rolled, allfours, lambda p: shaking(p, 1, 0), lambda p: shaking(p, -1, .6), lambda p: rising(p, 1)]
DASH = [crouch, lambda p: dive(p, .35, 2, ((19, 10), (27, 5)), .3), lambda p: dive(p, 1, 4, ((32, 20), (36, 24))), lambda p: dive(p, .85, 3.5, ((26, 14), (35, 21)), 1), slide, lambda p: rising(p, .5)]
LIVING = [stand] + [lambda p, i=i: run(p, i) for i in range(8)] + [lambda p: pivot(p, -1), lambda p: pivot(p, 1), brake]


def injured(fn, state):
    def pose(p): STATE[0] = state; fn(p); STATE[0] = 0
    return pose


def shot(p):
    body(p, 86, -10, 24, (2, 5, 7), (4, 0, 14), (4, 0, 10), (-10, 0, 20), (-6, 16, 30))
    p.ears([(-20, -6), (-34, -10), (-50, -4)], [(16, 0), (34, -10), (56, -4)], False)
    hand(p, '.L', (27, -20, 3), (.6, -.9, 0), (0, 0, 1), 12); hand(p, '.R', (-28, 6, 3), (-.9, .5, 0), (0, 0, 1), 20); poles(p, el=(34, 8, 24), er=(-24, -24, 24))
    limb(p, '.L', (13, 31, 4), (.5, 1, -.2), (.2, -.2, -1)); limb(p, '.R', (-12, 26, 4), (-.8, .8, -.2), (0, -.2, -1)); poles(p, kl=(26, 6, 0), kr=(-34, 4, 0))
    p.stream(TAILS, [(.4, 1, .1), (.8, .9, -.4), (.9, .5, -.3), (.8, -.1, 0)])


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
    jolted(0, back=4.2, up=4.5, climb=34, yaw=5, turn=-7, rock=-8, snap=-5, whip=14, flare=16, shrug=10),
    jolted(0, back=3.8, up=2.4, climb=17, yaw=3, turn=-10, rock=-11, snap=9, whip=-16, flare=12, shrug=14),
    jolted(0, back=0, up=-1.2, climb=-4, turn=3, rock=3, snap=3, whip=-6),
    jolted(1, back=5, up=8, climb=46, yaw=9, turn=-14, rock=-10, snap=-6, whip=14, flare=14, shrug=14),
    jolted(1, back=5.2, up=4.5, climb=26, yaw=6, turn=-18, rock=-13, snap=8, whip=-14, flare=10, shrug=16),
    jolted(1, back=.6, up=-1, climb=-5, turn=3, rock=3, snap=4, whip=-6),
    jolted(2, back=8, up=10, climb=54, yaw=14, turn=-20, rock=-9, snap=-8, whip=16, flare=14, shrug=16),
    jolted(2, back=9, up=6, climb=32, yaw=10, turn=-24, rock=-12, snap=6, whip=-14, flare=10, shrug=18),
    jolted(2, back=1, up=-2, climb=-8, turn=2, rock=4, snap=6, whip=-6),
]
SHOVE = [armed(jolted(s, **j)) for s in range(3) for j in (
    dict(back=5.5 + s * .5, up=3 + s, climb=20 + 5 * s, yaw=3 + s, turn=-12 - 3 * s, rock=-7, snap=-6, whip=16, flare=8, shrug=12),
    dict(back=5 + s * .5, up=2 + s, climb=12 + 5 * s, yaw=2 + s, turn=-17 - 3 * s, rock=-10 - 2 * s, snap=5, tuck=5, whip=-18, flare=6, shrug=16),
    dict(back=1.6, up=-.6, climb=-3, turn=-2, rock=-2, snap=4, whip=-8),
)]
SHOULDERED = [armed(fn) for fn in LIVING + HURT + CRITICAL]
