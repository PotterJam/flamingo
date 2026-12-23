import type { Piece, Player, World } from "./protocol";
import { outline } from "./outline";
import { distance, sight, type Position } from "./rules";

const NUDGE = 0.0001;
const GRAZE = 0.00001;
const SECTORS = 64;
const TURN = Math.PI * 2;
const sector = (angle: number) => Math.floor((angle / TURN + 1) * SECTORS);

const blocked = (from: Position, dx: number, dy: number, { pieces }: Pick<World, "pieces">) =>
  pieces.some((p) => distance(from, dx, dy, p) < 1 - GRAZE);

export const createFog = (world: World) => {
  const blockers = { pieces: world.pieces.filter((p) => p.blocks_view) };
  const all = blockers.pieces.map((p) => {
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

  const outlines = outline(all);
  let walls: typeof all;
  let rims: typeof outlines;
  let last: Position | undefined;

  const arrange = () => {
    const standing = new Set(blockers.pieces);
    walls = all.filter(({ p }) => standing.has(p));
    rims = outlines.filter(({ of, inside }) => of.every((p) => standing.has(p)) && !inside.some((p) => standing.has(p)));
    last = undefined;
  };
  arrange();

  const update = (pieces: Piece[]) => {
    const next = pieces.filter((p) => p.blocks_view);
    if (next.length === blockers.pieces.length && next.every((p, i) => p === blockers.pieces[i])) return;

    blockers.pieces = next;
    arrange();
  };

  const polygon = (from: Position, exposed?: Set<Piece>) => {
    const buckets = Array.from({ length: SECTORS }, () => ({ pieces: [] as Piece[] }));
    for (const { p, corners } of walls) {
      const centre = Math.atan2(p.y - from.y, p.x - from.x);
      let low = centre, high = centre;
      for (const corner of corners) {
        const a = Math.atan2(corner.y - from.y, corner.x - from.x);
        const unwrapped = a + Math.round((centre - a) / TURN) * TURN;
        low = Math.min(low, unwrapped);
        high = Math.max(high, unwrapped);
      }
      for (let i = sector(low); i <= sector(high); i++) buckets[i % SECTORS].pieces.push(p);
    }

    const points: (Position & { angle: number })[] = [];
    const cast = (angle: number) => {
      const dx = Math.cos(angle);
      const dy = Math.sin(angle);
      const reach = sight(from, dx, dy, buckets[sector(angle) % SECTORS], exposed);
      points.push({ x: from.x + dx * reach, y: from.y + dy * reach, angle });
    };
    for (const { x, y } of rims) {
      const angle = Math.atan2(y - from.y, x - from.x);
      if (blocked(from, x - from.x, y - from.y, buckets[sector(angle) % SECTORS])) continue;

      cast(angle - NUDGE);
      points.push({ x, y, angle });
      cast(angle + NUDGE);
    }
    return points.sort((a, b) => a.angle - b.angle);
  };

  let origins: Position[] = [];
  const sees = ({ x, y }: Position) => origins.some((from) => !blocked(from, x - from.x, y - from.y, blockers));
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
        samples.some((to) => !blocked(from, to.x - from.x, to.y - from.y, blockers)),
      );
      if (exposed) visible.push(other);
    }
    return { origins, polygons, sensed, visible, sees };
  };
  return { update, view, polygon };
};
