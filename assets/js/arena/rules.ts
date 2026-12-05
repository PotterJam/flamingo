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
