import type { Body, Input, Platform, Rect } from "./protocol";

const clamp = (n: number, low: number, high: number) => Math.max(low, Math.min(n, high));

const meets = (p: { x: number; y: number }, s: Rect) => p.x < s.x + s.w && p.x + 24 > s.x && p.y < s.y + s.h && p.y + 32 > s.y;

export const stream = (f: Platform) => ({ x: f.dir! > 0 ? f.x + 32 : f.x - 128, y: f.y, w: 128, h: 32 });

const pipe = (p: Body, s: Platform): Body | null => {
  const up = s.h > s.w;
  const near = { x: s.x, y: s.y, w: 32, h: 32 };
  const far = { x: s.x + s.w - 32, y: s.y + s.h - 32, w: 32, h: 32 };
  const out = { ...p, grounded: false, coyote: 0 };
  if (up && meets(p, far)) return { ...out, x: s.x + 4, y: s.y - 32, vy: -18, boosted: true };
  if (up && meets(p, near)) return { ...out, x: s.x + 4, y: s.y + s.h, vy: 6 };
  if (up) return null;
  if (meets(p, near)) return { ...out, x: s.x + s.w, y: s.y, vx: 12, vy: 0, lock: 4 };
  if (meets(p, far)) return { ...out, x: s.x - 24, y: s.y, vx: -12, vy: 0, lock: 4 };
  return null;
};

export const step = (from: Body, control: Input | "body", everything: Platform[], width: number) => {
  const fields = everything.filter((s) => s.kind === "ball" || s.kind === "ladder" || s.kind === "tube");
  const ledges = everything.filter((s) => s.kind === "catwalk");
  const solids = everything.filter((s) => !fields.includes(s) && !ledges.includes(s));
  const knock = fields.find((s) => s.kind === "ball" && meets(from, s));
  const knocked = knock
    ? { ...from, vx: knock.dir! * 14, vy: -12, lock: 8, grounded: false, coyote: 0, boosted: true }
    : from;
  let p = knocked;
  for (const s of fields) {
    const out = s.kind === "tube" ? pipe(knocked, s) : null;
    if (out && out.x >= 0 && out.x <= width - 24 && out.y >= 0 && !solids.some((b) => meets(out, b))) {
      p = out;
      break;
    }
  }
  const body = control === "body";
  const input = body ? { x: 0, jump: true, jump_pressed: false } : control;
  const buffer = body ? 0 : input.jump_pressed ? 3 : p.buffer;
  const side = solids.find((s) => p.y < s.y + s.h && p.y + 32 > s.y && (p.x + 24 === s.x || p.x === s.x + s.w));
  const wall = !side ? 0 : p.x + 24 === side.x ? 1 : -1;
  const kick = buffer > 0 && !p.grounded && !p.coyote && wall !== 0;
  const jump = buffer > 0 && (p.grounded || p.coyote > 0 || kick);
  const lift = solids.some(
    (s) => s.kind === "vent" && p.x < s.x + s.w && p.x + 24 > s.x && s.y - p.y >= 32 && s.y - p.y <= 128,
  );
  const climb = !body && input.jump && fields.some((s) => s.kind === "ladder" && meets(p, s));
  const boosted = lift || (p.boosted && p.vy < 0 && !jump);
  const accel = p.surface === "ice" ? 1 : p.grounded ? 12 : 5;
  let vx = p.vx;
  if (body) {
    if (p.grounded && p.surface !== "ice") vx = p.surface === "glue" ? 0 : vx - clamp(vx, -2, 2);
  } else if (kick) vx = -wall * 12;
  else if (!p.lock && !(p.surface === "ice" && !input.x)) vx += clamp(input.x * (p.surface === "glue" ? 4 : 12) - vx, -accel, accel);
  let vy = Math.min(24, p.vy + 3);
  if (lift) vy = -18;
  else if (jump) vy = p.surface === "glue" ? -13 : -22;
  else if (p.vy < 0 && !input.jump && !boosted) vy = Math.max(-6, p.vy + 2);
  else if (p.vy < 0) vy = p.vy + 2;
  else if (wall && input.x === wall) vy = Math.min(4, vy);
  if (climb) vy = Math.min(vy, -8);

  const wind = solids.reduce((sum, f) => (f.kind === "fan" && meets(p, stream(f)) ? sum + f.dir! * 6 : sum), 0);
  const dx = vx + wind + (p.surface === "belt" ? 5 : 0);
  let x = clamp(p.x + dx, 0, width - 24);
  const touches = (s: Platform, x: number, y: number) => x < s.x + s.w && x + 24 > s.x && y < s.y + s.h && y + 32 > s.y;
  for (const s of solids) if (touches(s, x, p.y) && !touches(s, p.x, p.y)) x = dx > 0 ? s.x - 24 : s.x + s.w;
  const at: Body = {
    x,
    y: Math.max(0, p.y + vy),
    vx: body && x !== p.x + dx ? 0 : vx,
    vy: p.y + vy < 0 ? 0 : vy,
    grounded: false,
    surface: null,
    boosted,
    lock: kick ? 3 : Math.max(0, p.lock - 1),
    buffer: jump ? 0 : Math.max(0, buffer - 1),
    coyote: jump ? 0 : p.grounded ? 3 : Math.max(0, p.coyote - 1),
  };
  const floors = [...solids, ...ledges.filter((l) => p.y + 32 <= l.y)];
  const s = floors.find((s) => touches(s, x, at.y) && (vy < 0 ? s.y + s.h <= p.y + 16 : s.y >= p.y + 16));
  if (!s) return body && p.surface === "belt" ? { ...at, vx: x - p.x } : at;
  if (vy < 0) {
    const edge = x < s.x ? s.x - 24 : s.x + s.w;
    if (Math.abs(edge - x) <= 4 && edge >= 0 && edge <= width - 24 && !solids.some((b) => touches(b, edge, at.y)))
      return { ...at, x: edge };
    return { ...at, y: s.y + s.h, vy: 0 };
  }
  at.y = s.y - 32;
  at.coyote = 0;
  if (s.kind === "spring") return { ...at, vy: -32, boosted: true, buffer: 0 };
  if (s.kind === "rubber" && vy >= 9)
    return { ...at, vy: -(buffer > 0 ? Math.min(28, vy + 9) : Math.trunc((vy * 3) / 4)), boosted: true, buffer: 0 };
  return { ...at, vy: 0, grounded: true, surface: s.kind, buffer };
};
