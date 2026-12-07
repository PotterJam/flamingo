import type { World } from "./protocol";
import { sight, solid, type Position } from "./rules";

const NUDGE = 0.0001;

export const createFog = (world: World) => {
  const corners: Position[] = [];
  for (let y = 0; y <= world.walls.length; y++)
    for (let x = 0; x <= world.walls[0].length; x++) {
      const around = [solid(world, x - 1, y - 1), solid(world, x, y - 1), solid(world, x, y), solid(world, x - 1, y)];
      const count = around.filter(Boolean).length;
      const straight = count === 2 && around[0] !== around[2];
      if (count > 0 && count < 4 && !straight) corners.push({ x: x * world.cell, y: y * world.cell });
    }

  const eyes = (at: Position) =>
    Array.from({ length: world.vision.eyes }, (_, i) => {
      const angle = (2 * Math.PI * i) / world.vision.eyes;
      const reach = world.radius * world.vision.reach;
      return { x: at.x + Math.cos(angle) * reach, y: at.y + Math.sin(angle) * reach };
    });

  const polygon = (from: Position) =>
    corners
      .flatMap((corner) => {
        const towards = Math.atan2(corner.y - from.y, corner.x - from.x);
        return [towards - NUDGE, towards, towards + NUDGE];
      })
      .sort((a, b) => a - b)
      .map((angle) => {
        const dx = Math.cos(angle);
        const dy = Math.sin(angle);
        const reach = sight(from, dx, dy, world);
        return { x: from.x + dx * reach, y: from.y + dy * reach };
      });

  const visible = (at: Position) => eyes(at).map(polygon);

  const sensed = (at: Position, other: Position) =>
    (other.x - at.x) ** 2 + (other.y - at.y) ** 2 <= world.vision.sense ** 2;

  return { visible, sensed };
};
