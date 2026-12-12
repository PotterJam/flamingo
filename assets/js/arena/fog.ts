import type { Player, World } from "./protocol";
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

  let last: Position | undefined;
  let origins: Position[] = [];
  let polygons: Position[][] = [];
  const view = (at: Position, opponents: Player[]) => {
    if (last?.x !== at.x || last.y !== at.y) {
      last = { x: at.x, y: at.y };
      origins = eyes(at);
      polygons = origins.map(polygon);
    }
    const sensed: Player[] = [];
    const visible: Player[] = [];
    for (const other of opponents) {
      if ((other.x - at.x) ** 2 + (other.y - at.y) ** 2 <= world.vision.sense ** 2) {
        sensed.push(other);
        continue;
      }
      const samples = eyes(other);
      const exposed = origins.some((from) =>
        samples.some((to) => sight(from, to.x - from.x, to.y - from.y, world) >= 1),
      );
      if (exposed) visible.push(other);
    }
    return { polygons, sensed, visible };
  };
  return { view };
};
