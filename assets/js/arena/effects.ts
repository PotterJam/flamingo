import type { Position } from "./rules";
import type { Shot } from "./protocol";
import { PULSE_MS } from "./pulse";

const SPECK_MS = 210;
const DEATH = { release: 333, end: 500, fade: 1300 };
const FINISH = { release: 150, end: 200 };
const MAX_SPLATS = 800;
const HIT = { count: 9, reach: 60, size: 2, spread: 0.65 };
const KILL = { count: 16, reach: 112, size: 2.6, spread: 0.55 };
const SMEAR = { blobs: 10, step: 6, from: 9, to: 2.5, jitter: 2, ms: 12 };

type Speck = Position & { size: number; angle: number };
type Flight = Speck & { distance: number; born: number };
type Splat = Speck & { at: number };

export const createEffects = (reduced: Pick<MediaQueryList, "matches">) => {
  let impact: (Position & { id: string; angle: number; born: number }) | null = null;
  let nextFlash = 0;
  let flights: Flight[] = [];
  let blasts: (Position & { born: number; light: Position[] })[] = [];
  let splats: Splat[] = [];
  let pulses: (Position & { born: number })[] = [];

  const spray = (at: Position, angle: number, { count, reach, size, spread }: typeof HIT) => {
    const born = performance.now();
    for (let i = 0; i < count; i++) {
      const a = angle + (Math.random() * 2 - 1) * spread;
      const d = reach * (0.3 + Math.random() * 0.7) * (reduced.matches ? 0.55 : 1);
      const s = size * (0.4 + Math.random() ** 2);
      const x2 = at.x + Math.cos(a) * d;
      const y2 = at.y + Math.sin(a) * d;
      if (!reduced.matches) flights.push({ x: at.x, y: at.y, angle: a, distance: d, size: s, born });
      splats.push({ x: x2, y: y2, angle: a, size: s, at: born + (reduced.matches ? 0 : SPECK_MS) });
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
        angle,
        size: SMEAR.from + ((SMEAR.to - SMEAR.from) * i) / (SMEAR.blobs - 1),
        at: born + (reduced.matches ? 0 : i * SMEAR.ms),
      });
    }
    spray(at, angle, KILL);
  };

  const impactCel = (now: number, you: string) => {
    if (!impact) return null;
    const { born } = impact;
    const timing = impact.id === you ? DEATH : FINISH;
    const end = born + (reduced.matches ? 67 : timing.end);
    if (now >= end) return null;

    const cel = reduced.matches ? "ink" : now < born + 67 ? "silhouette" : now < born + timing.release ? "strike" : "release";
    const strength = impact.id === you && cel === "release" ? (end - now) / (timing.end - timing.release) : 1;
    return { ...impact, cel, strength } as const;
  };

  const frame = (now: number, you: string) => {
    flights = flights.filter((f) => now - f.born < SPECK_MS);
    const specks = flights.map((f) => {
      const t = Math.max(0, now - f.born) / SPECK_MS;
      const d = f.distance * (1 - (1 - t) ** 3);
      return {
        x: f.x + Math.cos(f.angle) * d,
        y: f.y + Math.sin(f.angle) * d,
        angle: f.angle,
        size: f.size,
        tail: Math.min(d, f.distance * 0.8 * (1 - t) ** 2),
      };
    });

    let grayscale = 0;
    if (impact?.id === you && !reduced.matches) {
      const t = Math.min(1, Math.max(0, (now - impact.born - DEATH.end) / DEATH.fade));
      grayscale = 1 - t * t * (3 - 2 * t);
    }

    for (const blast of blasts) {
      if (now - blast.born >= 400) blast.light.length = 0;
    }

    pulses = pulses.filter(({ born }) => now - born < PULSE_MS);

    return {
      blasts,
      specks,
      splats: splats.filter((s) => now >= s.at),
      pulses: pulses.map(({ x, y, born }) => ({ x, y, age: (now - born) / PULSE_MS })),
      impact: impactCel(now, you),
      grayscale,
      reduced: reduced.matches,
    };
  };

  const clear = () => {
    impact = null;
    nextFlash = 0;
    flights = [];
    blasts = [];
    splats = [];
    pulses = [];
  };

  const confirm = (shots: Shot[], you: string) => {
    let cue: "death" | "kill" | undefined;
    for (const shot of shots) {
      if (!shot.lethal || !shot.hit) continue;
      const death = shot.hit === you;
      if (!death && shot.shooter !== you) continue;

      const angle = Math.atan2(shot.y2 - shot.y1, shot.x2 - shot.x1);
      const at = { x: shot.x2, y: shot.y2 };
      kill(at, angle);
      if (cue === "death") continue;
      cue = death ? "death" : "kill";
      const born = performance.now();
      if (!death && (impact?.id === you || born < nextFlash)) continue;
      impact = { id: shot.hit, ...at, angle, born };
      nextFlash = born + 400;
    }
    return cue;
  };

  const present = (shot: Shot, you: string) => {
    if (!shot.hit) return;
    const at = { x: shot.x2, y: shot.y2 };
    const angle = Math.atan2(shot.y2 - shot.y1, shot.x2 - shot.x1);
    hit(at, angle);
    if (shot.lethal && shot.hit !== you) kill(at, angle);
  };

  const explode = ({ x, y }: Position, born: number, light: Position[]) => blasts.push({ x, y, born, light });

  const pulse = ({ x, y }: Position, born: number) => pulses.push({ x, y, born });

  return { hit, confirm, present, explode, pulse, frame, clear };
};

export type Effects = ReturnType<ReturnType<typeof createEffects>["frame"]>;
