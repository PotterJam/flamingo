import type { Input, World } from "./protocol";

export type Position = { x: number; y: number };

const clamp = (value: number, low: number, high: number) => Math.min(Math.max(value, low), high);

export const move = (at: Position, input: Input, world: World): Position => {
  if (input.x === 0 && input.y === 0) return at;
  const step = world.speed / world.tick_rate / Math.sqrt(input.x * input.x + input.y * input.y);
  return {
    x: clamp(at.x + input.x * step, world.radius, world.width - world.radius),
    y: clamp(at.y + input.y * step, world.radius, world.height - world.radius),
  };
};

export const reload = (left: number, fire: boolean, world: World) => {
  const next = Math.max(left - 1, 0);
  return fire && next === 0 ? { left: world.reload, fired: true } : { left: next, fired: false };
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
