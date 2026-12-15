import type { Body, Fired, Platform, Rect, World } from "./protocol";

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

const overlaps = (a: Rect, b: Rect) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

const saw = (w: number, t: number) => {
  const travel = w - 32;
  const s = (t * 4) % (2 * travel);
  return s <= travel ? s : 2 * travel - s;
};

export const finished = (world: World, at: { x: number; y: number }) =>
  overlaps({ x: at.x, y: at.y, w: 24, h: 32 }, world.finish);

export const hit = (world: World, pieces: Platform[], at: { x: number; y: number }, t: number, fired: Fired) => {
  const hurt = { x: at.x + 4, y: at.y + 4, w: 16, h: 24 };
  const trap = pieces.find((p) => {
    if (p.kind === "spikes") return overlaps(hurt, { x: p.x + 3, y: p.y + 6, w: p.w - 6, h: 26 });
    if (p.kind === "pulse") return (t % 90 >= 60 || active(fired, p, t, 30)) && overlaps(hurt, p);
    if (p.kind === "saw") return overlaps(hurt, { x: p.x + saw(p.w, t) + 4, y: p.y + 4, w: 24, h: 24 });
    if (p.kind === "flamer")
      return (t % 120 >= 90 || active(fired, p, t, 30)) && overlaps(hurt, { x: p.x + 6, y: p.y - 96, w: 20, h: 112 });
    return false;
  });
  if (trap) return trap;
  const front = world.id === "station" ? train(t) : null;
  if (front && overlaps(hurt, front)) return { kind: "train" as const };
  if (world.id === "tower" && hurt.y + hurt.h > mulcher(t, fired) + 8) return { kind: "mulcher" as const };
  return null;
};

export const knock = <B extends Body>(at: B, by: NonNullable<ReturnType<typeof hit>>) =>
  "x" in by
    ? { ...at, vx: 2 * at.x + 24 < 2 * by.x + by.w ? -10 : 10, vy: -14, grounded: false }
    : { ...at, vy: Math.min(at.vy, -14), grounded: false };

export const shove = <B extends Body>(world: World, p: B, t: number, fired: Fired, around: Platform[]) => {
  if (world.id === "tower") {
    const top = mulcher(t, fired);
    return p.y + 32 > top ? { ...p, y: top - 32, vy: Math.min(p.vy, 0), grounded: p.vy >= 0 } : p;
  }
  const front = world.id === "station" ? train(t) : null;
  const box = { x: p.x, y: p.y, w: 24, h: 32 };
  if (!front || !overlaps(box, front)) return p;
  const x = front.x + front.w;
  const blocked = x > 936 || around.some((s) => s.kind !== "ball" && overlaps({ ...box, x }, s));
  if (!blocked && x - p.x <= p.y + 32 - front.y)
    return { ...p, x, vx: Math.max(p.vx, 20), vy: Math.min(p.vy, -12), grounded: false };
  return { ...p, y: front.y - 32, vy: 0, grounded: true, surface: "base" as const };
};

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
