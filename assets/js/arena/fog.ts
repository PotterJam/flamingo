import type { Piece, Player, World } from "./protocol";
import { sight, type Position } from "./rules";

const NUDGE = 0.0001;
const SECTORS = 64;
const TURN = Math.PI * 2;
const sector = (angle: number) => Math.floor((angle / TURN + 1) * SECTORS);

export const createFog = (world: World) => {
  const blockers = { pieces: world.pieces.filter((p) => p.blocks_view) };
  const walls = blockers.pieces.map((p) => {
    const corners: Position[] = [];
    for (const x of [-p.w / 2, p.w / 2])
      for (const y of [-p.h / 2, p.h / 2])
        corners.push({ x: p.x + x * p.c - y * p.s, y: p.y + x * p.s + y * p.c });
    return { p, corners };
  });

  const eyes = (at: Position) =>
    Array.from({ length: world.vision.eyes }, (_, i) => {
      const angle = (2 * Math.PI * i) / world.vision.eyes;
      const reach = world.radius * world.vision.reach;
      return { x: at.x + Math.cos(angle) * reach, y: at.y + Math.sin(angle) * reach };
    });

  const polygon = (from: Position, exposed?: Set<Piece>) => {
    const buckets = Array.from({ length: SECTORS }, () => ({ pieces: [] as Piece[] }));
    const angles: number[] = [];
    for (const { p, corners } of walls) {
      const centre = Math.atan2(p.y - from.y, p.x - from.x);
      let low = centre, high = centre;
      for (const corner of corners) {
        const a = Math.atan2(corner.y - from.y, corner.x - from.x);
        angles.push(a - NUDGE, a, a + NUDGE);
        const unwrapped = a + Math.round((centre - a) / TURN) * TURN;
        low = Math.min(low, unwrapped);
        high = Math.max(high, unwrapped);
      }
      for (let i = sector(low); i <= sector(high); i++) buckets[i % SECTORS].pieces.push(p);
    }
    return angles.sort((a, b) => a - b).map((angle) => {
      const dx = Math.cos(angle);
      const dy = Math.sin(angle);
      const reach = sight(from, dx, dy, buckets[sector(angle) % SECTORS], exposed);
      return { x: from.x + dx * reach, y: from.y + dy * reach };
    });
  };

  let last: Position | undefined;
  let origins: Position[] = [];
  let polygons: Position[][] = [];
  const view = (at: Position, opponents: Player[]) => {
    if (last?.x !== at.x || last.y !== at.y) {
      last = { x: at.x, y: at.y };
      origins = eyes(at);
      const exposed = new Set<Piece>();
      polygons = origins.map((origin) => polygon(origin, exposed));
      for (const { p, corners: [a, b, c, d] } of walls) {
        if (exposed.has(p)) polygons.push([a, b, d, c]);
      }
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
        samples.some((to) => sight(from, to.x - from.x, to.y - from.y, blockers) >= 1),
      );
      if (exposed) visible.push(other);
    }
    return { origins, polygons, sensed, visible };
  };
  return { view, polygon };
};
