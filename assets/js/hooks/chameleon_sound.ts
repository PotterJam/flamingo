export const HEARING = { refDistance: 3, rolloffFactor: 1.6, maxDistance: 60, distanceModel: "inverse" } as const;

export const honk = (rate: number) => {
  const notes = [
    { start: 0, length: 0.16, from: 470, peak: 560, to: 430 },
    { start: 0.23, length: 0.24, from: 440, peak: 530, to: 380 },
  ];
  const out = new Float32Array(Math.ceil(rate * 0.52));
  let seed = 7;
  const noise = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;

  for (const note of notes) {
    let phase = 0;
    const n = Math.floor(note.length * rate);
    const offset = Math.floor(note.start * rate);
    for (let i = 0; i < n; i++) {
      const t = i / n;
      const f0 = t < 0.3 ? note.from + (note.peak - note.from) * (t / 0.3) : note.peak + (note.to - note.peak) * ((t - 0.3) / 0.7);
      phase += (2 * Math.PI * (f0 * (1 + 0.012 * Math.sin(i / rate * 2 * Math.PI * 28)))) / rate;
      let sample = 0;
      for (let h = 1; h <= 10; h++) {
        const weight = Math.exp(-(((h * f0 - 1300) / 650) ** 2)) + 0.25 / h;
        sample += weight * Math.sin(h * phase);
      }
      const env = Math.min(1, t / 0.06) * Math.min(1, (1 - t) / 0.25);
      out[offset + i] += (sample * 0.32 + noise() * 0.08 * Math.max(0, 1 - t * 6)) * env;
    }
  }

  const peak = out.reduce((m, x) => Math.max(m, Math.abs(x)), 0);
  return out.map((x) => (x / peak) * 0.85);
};
