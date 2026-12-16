import type { Body, Input, Platform } from "./protocol";

const clamp = (n: number, low: number, high: number) => Math.max(low, Math.min(n, high));

export const step = (from: Body, control: Input | "body", everything: Platform[], width: number) => {
  const solids = everything.filter((s) => s.kind !== "ball");
  const knock = everything.find(
    (s) => s.kind === "ball" && from.x < s.x + s.w && from.x + 24 > s.x && from.y < s.y + s.h && from.y + 32 > s.y,
  );
  const p = knock
    ? { ...from, vx: knock.dir! * 14, vy: -12, lock: 8, grounded: false, coyote: 0, boosted: true }
    : from;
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

  const dx = vx + (p.surface === "belt" ? 5 : 0);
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
  const s = solids.find((s) => touches(s, x, at.y) && (vy < 0 ? s.y + s.h <= p.y + 16 : s.y >= p.y + 16));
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
  return { ...at, vy: 0, grounded: true, surface: s.kind, buffer };
};
