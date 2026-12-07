import type { Gun, Input, Player, World } from "./protocol";

export type Position = { x: number; y: number };

const clamp = (value: number, low: number, high: number) => Math.min(Math.max(value, low), high);

export const inside = (at: Position, world: World) => ({
  x: clamp(at.x, world.radius, world.width - world.radius),
  y: clamp(at.y, world.radius, world.height - world.radius),
});

export const move = (at: Position, input: Input, world: World): Position => {
  if (input.x === 0 && input.y === 0) return at;
  const step = world.speed / world.tick_rate / Math.sqrt(input.x * input.x + input.y * input.y);
  return {
    x: clamp(at.x + input.x * step, world.radius, world.width - world.radius),
    y: clamp(at.y + input.y * step, world.radius, world.height - world.radius),
  };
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
  const hits = targets.flatMap((target) => {
    const ox = target.x - from.x;
    const oy = target.y - from.y;
    const t = ox * dx + oy * dy;
    return t > 0 && ox * ox + oy * oy - t * t <= world.radius * world.radius ? [{ target, t }] : [];
  });
  const nearest = hits.sort((a, b) => a.t - b.t)[0];
  if (!nearest) return { hit: null, to: edge(from, aim, world) };
  return { hit: nearest.target, to: { x: from.x + dx * nearest.t, y: from.y + dy * nearest.t } };
};

export const edge = (from: Position, aim: number, world: World) => {
  const dx = Math.cos(aim);
  const dy = Math.sin(aim);
  const length = Math.min(
    dx > 0 ? (world.width - from.x) / dx : dx < 0 ? -from.x / dx : Infinity,
    dy > 0 ? (world.height - from.y) / dy : dy < 0 ? -from.y / dy : Infinity,
  );
  return { x: from.x + dx * length, y: from.y + dy * length };
};
