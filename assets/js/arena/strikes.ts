import type { Input, Piece, Player, Strike, World } from "./protocol";
import { distance, settle, type Body, type Position } from "./rules";

export const melee = ({ weapon }: Pick<Player, "weapon">) => weapon === "fists" || weapon === "bat";

const rested = { strike: null, swing: 0, queued: false };

export const ahead = (at: Position, angle: number, far: number) => ({
  x: at.x + Math.cos(angle) * far,
  y: at.y + Math.sin(angle) * far,
});

export const planted = ({ strike, swing }: Pick<Player, "strike" | "swing">, { x, y }: Input, world: World) =>
  strike !== null && (strike === "cross" || strike === "kick" || (!x && !y)) && swing < world.fists.moves[strike].length;

export const swing = (body: Body, input: Input, world: World): Body => {
  const start = (strike: Strike) => ({ ...body, strike: body.weapon === "bat" ? "bat" : strike, swing: 0, queued: false, heading: input.aim });
  if (!body.strike) return input.fire ? start("jab") : body;

  const { length, link, next } = world.fists.moves[body.strike];
  const finisher = body.strike === "kick";
  const elapsed = body.swing + 1;
  if (elapsed < length) return { ...body, swing: elapsed, queued: body.queued || (input.fire && !finisher) };
  if (body.queued || input.fire) return start(next);

  const walkedOff = finisher && (input.x !== 0 || input.y !== 0);
  return elapsed === length + link || walkedOff ? { ...body, ...rested } : { ...body, swing: elapsed };
};

export const drop = (body: Body): Body => ({ ...body, ...rested });

export const lunge = (body: Body, world: World): Body => {
  const step = world.fists.moves[body.strike!].lunge[body.swing] ?? 0;
  return { ...body, ...settle(ahead(body, body.heading, step), world) };
};

export const slide = (from: Position, to: Position, world: World) => {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const steps = Math.ceil(Math.sqrt(dx * dx + dy * dy) / world.fists.slide);
  let at: Position = { x: from.x, y: from.y };
  for (let i = 0; i < steps; i++) at = settle({ x: at.x + dx / steps, y: at.y + dy / steps }, world);
  return at;
};

const nearest = (at: Position, p: Piece) => {
  const x = Math.max(-p.w / 2, Math.min((at.x - p.x) * p.c + (at.y - p.y) * p.s, p.w / 2));
  const y = Math.max(-p.h / 2, Math.min((at.y - p.y) * p.c - (at.x - p.x) * p.s, p.h / 2));
  return { x: p.x + x * p.c - y * p.s, y: p.y + x * p.s + y * p.c };
};

export const land = (body: Body, players: Player[], world: World) => {
  const { from, to, width, angles } = world.fists.moves[body.strike!].area;
  const sweeps = angles.length > 1;
  const spokes = angles.map((angle) => ({ x: Math.cos(body.heading + angle), y: Math.sin(body.heading + angle) }));
  const open = (at: Position) =>
    world.pieces.every((piece) => distance(body, at.x - body.x, at.y - body.y, piece) >= 0.98);
  const away = (at: Position) => Math.sqrt((at.x - body.x) ** 2 + (at.y - body.y) ** 2);

  const people = players.flatMap((target) => {
    const x = target.x - body.x;
    const y = target.y - body.y;
    const brushed = spokes.some((spoke) => {
      const along = Math.min(Math.max(x * spoke.x + y * spoke.y, from), to);
      return (x - spoke.x * along) ** 2 + (y - spoke.y * along) ** 2 <= (width + world.radius) ** 2;
    });
    if (!brushed || !open(target)) return [];
    const heading = sweeps ? Math.atan2(y, x) : body.heading;
    const along = x * Math.cos(heading) + y * Math.sin(heading);
    return [{ gap: away(target) - world.radius, person: { target, heading, along }, piece: undefined }];
  });
  const pieces = world.pieces.flatMap((piece) => {
    if (!piece.hits || (piece.material !== "glass" && !piece.sprite)) return [];
    const struck = spokes.some(({ x, y }) =>
      distance({ x: body.x + x * from, y: body.y + y * from }, x, y, piece, width) <= to - from);
    if (!struck) return [];
    const near = nearest(body, piece);
    return open(near) ? [{ gap: away(near), person: undefined, piece }] : [];
  });

  const touched = [...people, ...pieces].sort((a, b) => a.gap - b.gap);
  const struck = sweeps ? touched : touched.slice(0, 1);
  return {
    people: struck.flatMap(({ person }) => person ?? []),
    pieces: struck.flatMap(({ piece }) => piece ?? []),
  };
};
