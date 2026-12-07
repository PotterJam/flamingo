import type { Gun, Input, Player, World } from "./protocol";

export type Position = { x: number; y: number };

const clamp = (value: number, low: number, high: number) => Math.min(Math.max(value, low), high);

const FAR = 1e9;

export const solid = (world: World, x: number, y: number) => world.walls[y]?.[x] === "#";

const cellOf = (at: Position, world: World) => [Math.floor(at.x / world.cell), Math.floor(at.y / world.cell)];

export const settle = (point: Position, world: World) => {
  const [x0, y0] = cellOf({ x: point.x - world.radius, y: point.y - world.radius }, world);
  const [x1, y1] = cellOf({ x: point.x + world.radius, y: point.y + world.radius }, world);
  let at = point;
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      if (!solid(world, x, y)) continue;
      const dx = at.x - clamp(at.x, x * world.cell, (x + 1) * world.cell);
      const dy = at.y - clamp(at.y, y * world.cell, (y + 1) * world.cell);
      const d2 = dx * dx + dy * dy;
      if (d2 > 0 && d2 < world.radius * world.radius) {
        const d = Math.sqrt(d2);
        const k = (world.radius - d) / d;
        at = { x: at.x + dx * k, y: at.y + dy * k };
      }
    }
  return at;
};

export const move = (at: Position, input: Input, world: World): Position => {
  if (input.x === 0 && input.y === 0) return at;
  const step = world.speed / world.tick_rate / Math.sqrt(input.x * input.x + input.y * input.y);
  return settle({ x: at.x + input.x * step, y: at.y + input.y * step }, world);
};

const axis = (p: number, at: number, d: number, cell: number) =>
  d > 0 ? [1, ((at + 1) * cell - p) / d, cell / d] : d < 0 ? [-1, (at * cell - p) / d, -cell / d] : [0, FAR, FAR];

export const sight = (from: Position, dx: number, dy: number, world: World) => {
  let [cx, cy] = cellOf(from, world);
  const [sx, tx0, ddx] = axis(from.x, cx, dx, world.cell);
  const [sy, ty0, ddy] = axis(from.y, cy, dy, world.cell);
  let tx = tx0;
  let ty = ty0;
  for (;;) {
    if (tx < ty) {
      cx += sx;
      if (solid(world, cx, cy)) return tx;
      tx += ddx;
    } else {
      cy += sy;
      if (solid(world, cx, cy)) return ty;
      ty += ddy;
    }
  }
};

export type Trigger = "fired" | "reloading" | "dry" | null;

export const trigger = (gun: Gun, input: Input, world: World): { gun: Gun; event: Trigger } => {
  const pistol = world.pistol;
  const cooldown = Math.max(gun.cooldown - 1, 0);
  const done = gun.reloading === 1;
  const ammo = done ? pistol.magazine : gun.ammo;
  const reloading = Math.max(gun.reloading - 1, 0);
  const held = { ammo, cooldown, reloading };
  if (reloading > 0) return { gun: held, event: input.fire ? "dry" : null };
  if (input.fire && cooldown === 0 && ammo > 0) {
    const left = ammo - 1;
    const gun = { ammo: left, cooldown: pistol.cooldown, reloading: left === 0 ? pistol.reload : 0 };
    return { gun, event: "fired" };
  }
  if (input.reload && ammo < pistol.magazine)
    return { gun: { ...held, reloading: pistol.reload }, event: "reloading" };
  return { gun: held, event: null };
};

export const shoot = (from: Position, aim: number, targets: Player[], world: World) => {
  const dx = Math.cos(aim);
  const dy = Math.sin(aim);
  const wall = sight(from, dx, dy, world);
  const hits = targets.flatMap((target) => {
    const ox = target.x - from.x;
    const oy = target.y - from.y;
    const t = ox * dx + oy * dy;
    const crosses = t > 0 && t < wall && ox * ox + oy * oy - t * t <= world.radius * world.radius;
    return crosses ? [{ target, t }] : [];
  });
  const nearest = hits.sort((a, b) => a.t - b.t)[0];
  if (!nearest) return { hit: null, to: { x: from.x + dx * wall, y: from.y + dy * wall } };
  return { hit: nearest.target, to: { x: from.x + dx * nearest.t, y: from.y + dy * nearest.t } };
};
