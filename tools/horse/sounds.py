# /// script
# dependencies = ["numpy"]
# ///
import subprocess
import sys
from pathlib import Path

import numpy as np

RATE = 44100
OUT = Path(sys.argv[1] if len(sys.argv) > 1 else "priv/static/sounds/horse")
rng = np.random.default_rng(7)


def span(d):
    return np.arange(int(d * RATE)) / RATE


def decay(d, k, attack=0.002):
    t = span(d)
    return np.minimum(1, t / attack) * np.exp(-t * k)


def osc(freq, d, wave="sine"):
    f = np.broadcast_to(np.asarray(freq, dtype=float), span(d).shape)
    phase = 2 * np.pi * np.cumsum(f) / RATE
    if wave == "sine":
        return np.sin(phase)
    if wave == "square":
        return np.sign(np.sin(phase)) * 0.6
    if wave == "saw":
        return (phase / np.pi % 2 - 1) * 0.7
    return 2 / np.pi * np.arcsin(np.sin(phase))


def sweep(a, b, d):
    return a * (b / a) ** (span(d) / d)


def noise(d):
    return rng.uniform(-1, 1, len(span(d)))


def band(x, lo=0, hi=RATE / 2):
    spectrum = np.fft.rfft(x)
    f = np.fft.rfftfreq(len(x), 1 / RATE)
    spectrum *= 1 / (1 + (lo / np.maximum(f, 1)) ** 4) / (1 + (f / hi) ** 4)
    return np.fft.irfft(spectrum, len(x))


def moving(x, lo, hi, steps=24):
    chunks = np.array_split(np.arange(len(x)), steps)
    y = np.zeros_like(x)
    for i, idx in enumerate(chunks):
        c = lo * (hi / lo) ** (i / (steps - 1))
        y[idx] = band(x, c * 0.6, c * 1.6)[idx]
    return y


def mix(*parts):
    out = np.zeros(max(int(at * RATE) + len(p) for at, p in parts))
    for at, p in parts:
        start = int(at * RATE)
        out[start : start + len(p)] += p
    return out


def bell(freq, d, k=7, partials=((1, 1), (2, 0.4), (3, 0.15))):
    return sum(a * osc(freq * m, d) for m, a in partials) * decay(d, k)


def note(name):
    names = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}
    semis = names[name[0]] + (1 if "#" in name else 0) + 12 * (int(name[-1]) + 1)
    return 440 * 2 ** ((semis - 69) / 12)


def jump():
    d = 0.11
    return osc(sweep(320, 760, d), d, "triangle") * decay(d, 26) + 0.2 * band(noise(d), 800, 3000) * decay(d, 60)


def kick():
    d = 0.14
    tock = osc(1250, d) * decay(d, 60)
    chirp = osc(sweep(420, 980, d), d, "triangle") * decay(d, 24)
    return tock + 0.8 * chirp + 0.4 * band(noise(d), 300, 1500) * decay(d, 50)


def land():
    d = 0.12
    return 1.2 * osc(sweep(150, 55, d), d) * decay(d, 30) + 0.5 * band(noise(d), 60, 700) * decay(d, 45)


def slide():
    d = 0.5
    return band(noise(d), 1400, 4200) * (1 + 0.25 * np.sin(2 * np.pi * 8 * span(d)))


def spring():
    d = 0.45
    t = span(d)
    f = sweep(190, 520, d) * (1 + 0.12 * np.sin(2 * np.pi * 22 * t) * np.exp(-t * 5))
    return osc(f, d, "triangle") * decay(d, 7) + 0.4 * osc(80, d) * decay(d, 30)


def vent():
    d = 0.38
    shape = np.sin(np.pi * span(d) / d) ** 1.5
    return 1.4 * moving(noise(d), 350, 2600) * shape


def belt():
    d = 0.28
    clicks = mix(*[(i * 0.045, osc(900, 0.03, "square") * decay(0.03, 140)) for i in range(5)])
    hum = osc(95, d, "saw") * decay(d, 9)
    return mix((0, 0.7 * clicks), (0, 0.5 * band(hum, 40, 700)))


def ice():
    d = 0.32
    ring = sum(osc(f, d) * decay(d, k) for f, k in ((2640, 14), (3960, 20), (5230, 26)))
    return 0.6 * ring + 0.4 * band(noise(d), 3000, 9000) * decay(d, 18)


def glue():
    d = 0.3
    squelch = moving(noise(d), 900, 180) * decay(d, 9, 0.01)
    pops = mix(*[(at, osc(sweep(f, f * 1.8, 0.05), 0.05) * decay(0.05, 70)) for at, f in ((0.04, 320), (0.12, 260), (0.2, 380))])
    return mix((0, 1.6 * squelch), (0, 0.5 * pops))


def pulse():
    d = 0.26
    t = span(d)
    buzz = osc(70 + 30 * np.sin(2 * np.pi * 37 * t), d, "saw")
    crackle = band(noise(d), 2000, 8000) * (rng.uniform(0, 1, len(t)) > 0.92)
    return (band(buzz, 60, 2400) + 0.8 * crackle) * decay(d, 11)


def arm():
    d = 0.09
    return osc(sweep(180, 360, d), d, "saw") * decay(d, 30)


def spikes():
    d = 0.24
    ring = osc(1820, d) * decay(d, 22) + 0.6 * osc(2730, d) * decay(d, 30)
    return 0.6 * ring + band(noise(d), 2500, 12000) * decay(d, 40) + 0.8 * osc(sweep(200, 70, d), d) * decay(d, 35)


def saw():
    d = 0.42
    t = span(d)
    whine = osc(sweep(1150, 700, d), d, "saw") * (0.7 + 0.3 * np.sin(2 * np.pi * 55 * t))
    return (0.6 * band(whine, 300, 5000) + 0.5 * band(noise(d), 1500, 7000)) * decay(d, 7, 0.01)


def beam():
    d = 0.3
    clank = sum(a * osc(f, d) * decay(d, k) for f, a, k in ((310, 1, 16), (870, 0.6, 20), (1530, 0.4, 28), (2410, 0.25, 34)))
    thud = osc(sweep(130, 60, 0.1), 0.1) * decay(0.1, 35)
    return mix((0, 0.7 * clank), (0, 0.7 * thud))


def remove():
    clicks = [(i * (0.05 - i * 0.004), osc(2100, 0.02, "square") * decay(0.02, 200)) for i in range(7)]
    return mix(*clicks, (0.24, 0.8 * beam()[: int(0.2 * RATE)]))


def charge():
    d = 0.9
    boom = 1.4 * band(noise(d), 40, 900) * decay(d, 5, 0.004)
    sub = 1.4 * osc(sweep(70, 28, d), d) * decay(d, 4)
    crack = band(noise(0.06), 1500, 9000) * decay(0.06, 50)
    return mix((0, boom + sub), (0, crack))


def splat():
    d = 0.36
    thump = 1.4 * osc(sweep(170, 40, 0.18), 0.18) * decay(0.18, 22)
    crack = band(noise(0.08), 700, 6000) * decay(0.08, 45)
    bwomp = 0.5 * osc(sweep(420, 140, d), d, "square") * decay(d, 9)
    return mix((0, thump), (0, crack), (0.015, band(bwomp, 80, 2500)))


def fall():
    d = 0.35
    bwoop = 0.4 * osc(sweep(700, 160, d), d, "triangle") * decay(d, 8, 0.01)
    return mix((0, 1.3 * land()), (0.02, bwoop))


def time():
    d = 0.45
    return band(osc(110, d, "square") + osc(116, d, "square"), 60, 3000) * decay(d, 3, 0.01)


def finish():
    notes = ["C6", "E6", "G6", "C7"]
    return mix(*[(i * 0.06, bell(note(n), 0.6, 6)) for i, n in enumerate(notes)])


def coin():
    a = osc(note("B5"), 0.07, "square") * 0.8
    b = osc(note("E6"), 0.3, "square") * decay(0.3, 9)
    return band(mix((0, a), (0.07, b)), 200, 9000)


def pick():
    d = 0.08
    return mix((0, osc(sweep(520, 1300, d), d) * decay(d, 40)), (0, 0.2 * band(noise(0.01), 2000, 9000)))


def tick():
    d = 0.06
    return osc(1600, d) * decay(d, 80) + 0.3 * osc(3200, d) * decay(d, 120)


def go():
    d = 0.5
    chord = sum(osc(note(n), d, "saw") for n in ("C5", "E5", "G5", "C6"))
    return band(chord, 100, 3500) * decay(d, 4, 0.01)


def point():
    d = 0.09
    return osc(sweep(880, 1320, d), d, "square") * decay(d, 30)



def flat():
    seq = [("E4", 0, 0.24), ("D#4", 0.24, 0.24), ("D4", 0.48, 0.55)]
    parts = []
    for n, at, d in seq:
        t = span(d)
        f = note(n) * (1 + 0.015 * np.sin(2 * np.pi * 6 * t) * (t > 0.2))
        parts.append((at, band(osc(f, d, "saw"), 100, 1500) * np.minimum(1, t / 0.02) * np.exp(-t * (2 if d > 0.4 else 5))))
    return mix(*parts)


def lift():
    d = 0.3
    whir = band(osc(sweep(140, 220, d), d, "saw"), 80, 1200) * np.sin(np.pi * span(d) / d)
    return mix((0, 0.6 * whir), (0.26, 0.5 * osc(1320, 0.12) * decay(0.12, 30)))


def flamer():
    d = 0.6
    roar = moving(noise(d), 300, 1800) * np.minimum(1, span(d) * 25) * np.exp(-span(d) * 3)
    return mix((0, 0.5 * band(noise(0.05), 2000, 8000) * decay(0.05, 60)), (0.02, 1.5 * roar))


def trapdoor():
    creak = band(osc(sweep(320, 180, 0.12), 0.12, "saw"), 200, 2000) * decay(0.12, 12, 0.01)
    return mix((0, 0.5 * creak), (0.1, beam()[: int(0.2 * RATE)]), (0.1, 1.1 * land()))


def crumble():
    d = 0.45
    t = span(d)
    groan = band(osc(90 + 25 * np.sin(2 * np.pi * 9 * t), d, "saw"), 60, 900) * np.sin(np.pi * t / d)
    cracks = mix(*[(at, band(noise(0.03), 900, 6000) * decay(0.03, 90)) for at in (0.05, 0.17, 0.26, 0.33, 0.38)])
    return mix((0, 0.6 * groan), (0, cracks), (0.4, 0.9 * band(noise(0.25), 60, 1500) * decay(0.25, 14)))


def swing():
    d = 0.4
    return 1.2 * moving(noise(d), 200, 900) * np.sin(np.pi * span(d) / d) ** 2


def plate():
    clack = osc(sweep(900, 600, 0.05), 0.05, "square") * decay(0.05, 70)
    return mix((0, clack), (0.06, 0.6 * osc(1760, 0.08) * decay(0.08, 40)))


def tripwire():
    d = 0.35
    t = span(d)
    twang = osc(sweep(240, 180, d) * (1 + 0.03 * np.sin(2 * np.pi * 14 * t)), d, "triangle") * decay(d, 9)
    return mix((0, twang), (0, 0.4 * osc(480, d) * decay(d, 16)))


def panic():
    beeps = [(i * 0.16, osc(880 if i % 2 == 0 else 660, 0.14, "square") * decay(0.14, 4, 0.005)) for i in range(5)]
    return band(mix(*beeps), 200, 5000)


def train():
    d = 1.1
    horn = sum(osc(f, d, "saw") for f in (277, 349, 415))
    shape = np.minimum(1, span(d) * 12) * np.minimum(1, (d - span(d)) * 6)
    rumble = band(noise(d), 40, 400) * np.minimum(1, span(d) * 2)
    return 0.5 * band(horn, 150, 2500) * shape + 0.7 * rumble


def mulcher():
    d = 0.9
    t = span(d)
    grind = osc(55 + 8 * np.sin(2 * np.pi * 6 * t), d, "saw") + 0.6 * osc(83, d, "square")
    chew = band(noise(d), 300, 3000) * (0.5 + 0.5 * np.sign(np.sin(2 * np.pi * 11 * t)))
    return (band(grind, 40, 1500) + 0.5 * chew) * np.minimum(1, t * 8) * np.minimum(1, (d - t) * 5)


def lever():
    return mix((0, osc(sweep(500, 260, 0.06), 0.06, "square") * decay(0.06, 50)), (0.05, 0.8 * land()))


def bridge():
    d = 0.8
    t = span(d)
    motor = band(osc(sweep(90, 130, d), d, "saw"), 60, 1600) * np.minimum(1, t * 10) * np.minimum(1, (d - t) * 6)
    ticks = mix(*[(i * 0.1, 0.4 * band(noise(0.02), 1500, 6000) * decay(0.02, 120)) for i in range(8)])
    return mix((0, motor), (0, ticks))


def collapse():
    d = 1.2
    boom = 1.3 * band(noise(d), 40, 1200) * decay(d, 3.5, 0.01)
    debris = mix(*[(rng.uniform(0.05, 0.9), band(noise(0.04), 800, 5000) * decay(0.04, 70)) for _ in range(14)])
    return mix((0, boom), (0, 0.6 * osc(sweep(80, 30, d), d) * decay(d, 3)), (0, 0.6 * debris))


def catwalk():
    d = 0.22
    rattle = mix(*[(i * 0.035, band(noise(0.025), 1800, 7000) * decay(0.025, 90)) for i in range(5)])
    return mix((0, 0.7 * rattle), (0, 0.6 * beam()[: int(d * RATE)]))


def ladder():
    knocks = [(i * 0.09, osc(sweep(420, 300, 0.06), 0.06, "triangle") * decay(0.06, 45)) for i in range(3)]
    return mix(*knocks, (0, 0.3 * band(noise(0.25), 300, 1500) * decay(0.25, 14)))


def tube():
    d = 0.45
    t = span(d)
    whoosh = moving(noise(d), 300, 3200) * np.sin(np.pi * t / d) ** 1.2
    pop = osc(sweep(260, 620, 0.06), 0.06) * decay(0.06, 40)
    return mix((0, 1.3 * whoosh), (0.38, 0.8 * pop))


def fan():
    d = 0.5
    t = span(d)
    chop = 0.6 + 0.4 * np.sin(2 * np.pi * 24 * t)
    return band(noise(d), 200, 1400) * chop * np.sin(np.pi * t / d) + 0.3 * osc(120, d, "triangle") * np.sin(np.pi * t / d)


def rubber():
    d = 0.3
    t = span(d)
    boing = osc(sweep(110, 330, d) * (1 + 0.08 * np.sin(2 * np.pi * 18 * t)), d, "sine") * decay(d, 8)
    return mix((0, boing), (0, 0.6 * osc(sweep(90, 50, 0.08), 0.08) * decay(0.08, 40)))


def laser():
    d = 0.35
    t = span(d)
    zap = osc(sweep(2400, 900, 0.08), 0.08, "square") * decay(0.08, 30)
    hum = osc(440 + 20 * np.sin(2 * np.pi * 50 * t), d, "saw") * decay(d, 6, 0.01)
    return mix((0, 0.6 * zap), (0.03, 0.5 * band(hum, 200, 4000)))


def crusher():
    hiss = band(noise(0.12), 2000, 8000) * decay(0.12, 25)
    slam = 1.3 * osc(sweep(120, 40, 0.25), 0.25) * decay(0.25, 14) + band(noise(0.25), 60, 1200) * decay(0.25, 18)
    return mix((0, 0.5 * hiss), (0.1, slam), (0.1, 0.5 * beam()[: int(0.2 * RATE)]))


def weld():
    d = 0.5
    t = span(d)
    crackle = band(noise(d), 1500, 9000) * (rng.uniform(0, 1, len(t)) > 0.8) * np.minimum(1, (d - t) * 6)
    buzz = band(osc(100, d, "saw"), 80, 1500) * np.minimum(1, t * 20) * np.minimum(1, (d - t) * 6)
    return mix((0, 0.9 * crackle), (0, 0.4 * buzz))


def write(name, x, bitrate):
    OUT.mkdir(parents=True, exist_ok=True)
    pcm = (x * 32767).astype("<i2").tobytes()
    subprocess.run(
        ["ffmpeg", "-y", "-loglevel", "error", "-f", "s16le", "-ar", str(RATE), "-ac", "1", "-i", "-",
         "-c:a", "libmp3lame", "-b:a", bitrate, str(OUT / f"{name}.mp3")],
        input=pcm, check=True,
    )


EFFECTS = [jump, kick, land, slide, spring, vent, belt, ice, glue, pulse, arm, spikes, saw, beam, remove, charge,
           splat, fall, time, finish, coin, pick, tick, go, point, flat, lift, flamer, trapdoor, crumble, swing,
           plate, tripwire, panic, train, mulcher, lever, bridge, collapse, catwalk, ladder, tube, fan, rubber, laser,
           crusher, weld]

for effect in EFFECTS:
    x = effect()
    fade = min(len(x), int(0.004 * RATE))
    if effect is not slide:
        x[-fade:] *= np.linspace(1, 0, fade)
    write(effect.__name__, x / np.max(np.abs(x)) * 0.89, "64k")

