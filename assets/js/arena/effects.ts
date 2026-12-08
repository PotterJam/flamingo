import type { Position } from "./rules";

const SPECK_MS = 260;
const MAX_SPLATS = 800;
const HIT = { count: 7, reach: 40, size: 2, spread: 0.7 };
const KILL = { count: 22, reach: 110, size: 3, spread: 0.4 };
const SMEAR = { blobs: 10, step: 6, from: 9, to: 2.5, jitter: 2, ms: 12 };

export type Speck = Position & { size: number };
type Flight = { x1: number; y1: number; x2: number; y2: number; size: number; born: number };
type Splat = Speck & { at: number };

export const createEffects = () => {
  let flights: Flight[] = [];
  let splats: Splat[] = [];

  const spray = (at: Position, angle: number, { count, reach, size, spread }: typeof HIT) => {
    const born = performance.now();
    for (let i = 0; i < count; i++) {
      const a = angle + (Math.random() * 2 - 1) * spread;
      const d = reach * (0.3 + Math.random() * 0.7);
      const s = size * (0.5 + Math.random());
      const x2 = at.x + Math.cos(a) * d;
      const y2 = at.y + Math.sin(a) * d;
      flights.push({ x1: at.x, y1: at.y, x2, y2, size: s, born });
      splats.push({ x: x2, y: y2, size: s * 1.3, at: born + SPECK_MS });
    }
    splats = splats.slice(-MAX_SPLATS);
  };

  const hit = (at: Position, angle: number) => spray(at, angle, HIT);

  const kill = (at: Position, angle: number) => {
    const born = performance.now();
    const across = angle + Math.PI / 2;
    for (let i = 0; i < SMEAR.blobs; i++) {
      const along = i * SMEAR.step;
      const off = (Math.random() * 2 - 1) * SMEAR.jitter;
      splats.push({
        x: at.x + Math.cos(angle) * along + Math.cos(across) * off,
        y: at.y + Math.sin(angle) * along + Math.sin(across) * off,
        size: SMEAR.from + ((SMEAR.to - SMEAR.from) * i) / (SMEAR.blobs - 1),
        at: born + i * SMEAR.ms,
      });
    }
    spray(at, angle, KILL);
  };

  const frame = (now: number) => {
    flights = flights.filter((f) => now - f.born < SPECK_MS);
    const specks = flights.map((f) => {
      const p = 1 - (1 - (now - f.born) / SPECK_MS) ** 2;
      return { x: f.x1 + (f.x2 - f.x1) * p, y: f.y1 + (f.y2 - f.y1) * p, size: f.size };
    });
    return { specks, splats: splats.filter((s) => now >= s.at) };
  };

  const clear = () => {
    flights = [];
    splats = [];
  };

  return { hit, kill, frame, clear };
};
