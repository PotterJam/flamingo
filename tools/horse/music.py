# /// script
# dependencies = ["numpy"]
# ///
import subprocess
import sys
from pathlib import Path

import numpy as np

RATE = 44100
OUT = Path("priv/static/sounds/horse")
TRACKS = {
    "show": (15, 125.8, 12),
    "run-station": (5, 169.4, 24),
    "run-tower": (0, 149.8, 16),
    "run-canal": (0, 133.2, 24),
    "run-demolition": (0, 140.4, 24),
}


def read(path):
    pcm = subprocess.run(
        ["ffmpeg", "-loglevel", "error", "-i", path, "-ac", "1", "-ar", str(RATE), "-f", "f32le", "-"],
        capture_output=True, check=True,
    ).stdout
    return np.frombuffer(pcm, dtype="<f4").astype(float)


def onset(x, guess, beat):
    hop = 256
    energy = np.array([np.sum(x[i : i + hop] ** 2) for i in range(0, len(x) - hop, hop)])
    flux = np.maximum(0, np.diff(energy, prepend=energy[0]))
    lo, hi = int((guess - beat / 2) * RATE / hop), int((guess + beat / 2) * RATE / hop)
    return (max(0, lo) + int(np.argmax(flux[max(0, lo) : hi]))) * hop


def write(name, x):
    subprocess.run(
        ["ffmpeg", "-y", "-loglevel", "error", "-f", "f32le", "-ar", str(RATE), "-ac", "1", "-i", "-",
         "-c:a", "libmp3lame", "-b:a", "64k", str(OUT / f"{name}.mp3")],
        input=x.astype("<f4").tobytes(), check=True,
    )


downloads = Path(sys.argv[1])
for name, (guess, bpm, bars) in TRACKS.items():
    x = read(str(downloads / f"{name}.mp3"))
    beat = 60 / bpm
    start = onset(x, guess, beat)
    end = start + int(round(bars * 4 * beat * RATE))
    fade = int(0.08 * RATE)
    body = x[start:end].copy()
    ramp = np.linspace(0, 1, fade)
    body[:fade] = body[:fade] * ramp + x[end : end + fade] * (1 - ramp)
    write(name, body * 0.1 / np.sqrt(np.mean(body**2)))

x = read(str(downloads / "win.mp3"))
x = x[: int(3 * RATE)]
x[-int(0.2 * RATE) :] *= np.linspace(1, 0, int(0.2 * RATE))
write("win", x / np.max(np.abs(x)) * 0.89)
