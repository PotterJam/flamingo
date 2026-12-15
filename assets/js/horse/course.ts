import type { Fired, Platform, Rect, World } from "./protocol";

const open = ["spikes", "pulse", "saw", "flamer", "tripwire"];
const wired = ["trapdoor", "pulse", "flamer"];

export const lift = (t: number) => {
  const phase = t % 120;
  return phase < 60 ? Math.floor((phase * 32) / 15) : Math.floor(((120 - phase) * 32) / 15);
};

export const ball = (px: number, py: number, length: number, period: number, swing: number, t: number): Platform => {
  const phase = (2 * Math.PI * (t % period)) / period;
  const a = swing * Math.sin(phase);
  const x = Math.floor(px + length * Math.sin(a));
  const y = Math.floor(py + length * Math.cos(a));
  return { kind: "ball", x: x - 18, y: y - 18, w: 36, h: 36, dir: Math.cos(phase) >= 0 ? 1 : -1 };
};

export const bridge = (t: number, fired: Fired) => {
  const flips = fired.flips ?? 0;
  const [from, to] = flips % 2 === 1 ? [320, 160] : [160, 320];
  const f = fired.bridge;
  return f === undefined ? 320 : from + Math.trunc(((to - from) * Math.min(24, Math.max(0, t - f))) / 24);
};

export const mulcher = (t: number, fired: Fired) => {
  const panic = fired.panic === undefined ? 0 : Math.min(64, Math.max(0, t - fired.panic) * 8);
  return 448 - Math.floor((Math.max(0, t - 60) * 6) / 5) - panic;
};

export const train = (t: number) => {
  const phase = t % 240;
  return phase >= 150 && phase < 230 ? { x: -260 + (phase - 150) * 16, y: 368, w: 250, h: 64 } : null;
};

export const active = (fired: Fired, p: Platform, t: number, span: number) => {
  const at = fired[String(p.id)];
  return at !== undefined && t >= at && t < at + span;
};

export const target = (pieces: Platform[], sensor: Rect) =>
  pieces
    .filter((p) => wired.includes(p.kind))
    .map((p) => {
      const dx = p.x * 2 + p.w - sensor.x * 2 - sensor.w;
      const dy = p.y * 2 + p.h - sensor.y * 2 - sensor.h;
      return { p, d: dx * dx + dy * dy };
    })
    .sort((a, b) => a.d - b.d || a.p.id! - b.p.id!)[0]?.p;

function levelSolids(world: World, t: number, fired: Fired): Platform[] {
  if (world.id === "canal") return [{ kind: "bridge", x: 448, y: bridge(t, fired), w: 128, h: 32 }];
  if (world.id === "demolition")
    return [...(t < 180 ? [{ kind: "landing" as const, x: 256, y: 256, w: 352, h: 32 }] : []), ball(620, 28, 170, 90, 0.9, t)];
  return [];
}

export const solids = (world: World, pieces: Platform[], t: number, fired: Fired) => [
  ...levelSolids(world, t, fired),
  ...world.bases,
  ...pieces.flatMap((p): Platform[] => {
    if (open.includes(p.kind)) return [];
    if (p.kind === "lift") return [{ ...p, y: p.y - lift(t) }];
    if (p.kind === "swing") return [p, ball(p.x + 16, p.y + 32, 64, 60, 1.2, t)];
    if (p.kind === "trapdoor") return active(fired, p, t, 45) ? [] : [p];
    if (p.kind === "crumble") {
      const at = fired[String(p.id)];
      return at !== undefined && t >= at + 18 ? [] : [p];
    }
    return [p];
  }),
];
