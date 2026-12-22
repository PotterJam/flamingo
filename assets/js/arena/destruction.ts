import type { Frame, Piece, World } from "./protocol";

type Snapshot = Pick<Frame, "round" | "broken" | "damage" | "blasts">;
type Impact = { seq: number; id: number; direction: number };

export const createDestruction = (world: World) => {
  const pieces = world.pieces;
  const ids = new Map(pieces.map((piece, id) => [piece, id]));
  const displayed = { ...world };
  let pending: Impact[] = [];

  const timeline = (room: World) => {
    let frame: Snapshot;
    let acknowledged: number;
    let broken = new Map<number, number>();
    let damage: Frame["damage"] = {};
    const opens = new Map<number, number>();

    const update = (next = frame, seq = acknowledged) => {
      const reset = next.round !== frame?.round;
      frame = next;
      acknowledged = seq;
      const breaks = new Map(frame.broken);
      const hits = { ...frame.damage };
      opens.clear();
      for (const { id, direction, seq } of pending) {
        if (seq <= acknowledged || breaks.has(id)) continue;
        hits[id] = (hits[id] ?? 0) + 1;
        if (hits[id] === pieces[id].hits) {
          breaks.set(id, direction);
          opens.set(id, seq);
          delete hits[id];
        }
      }

      const changed = reset || breaks.size !== broken.size || [...breaks].some(([id, dir]) => broken.get(id) !== dir);
      const chipped = Object.keys(hits).map(Number).filter((id) => hits[id] !== damage[id]);
      if (!changed && !chipped.length && Object.keys(hits).length === Object.keys(damage).length) return;

      const audible = (id: number) => !broken.has(id) && !frame.blasts.some((blast) => blast.pieces.includes(id));
      const shattered = reset ? [] : [...breaks.keys()].filter(audible).map((id) => pieces[id]);
      const struck = reset ? [] : chipped.filter((id) => hits[id] > (damage[id] ?? 0) && audible(id)).map((id) => pieces[id]);
      if (changed) room.pieces = pieces.filter((_, id) => !breaks.has(id));
      broken = breaks;
      damage = hits;
      return { broken, damage, changed, shattered, struck };
    };

    const before = (seq: number) => {
      if (!opens.size) return room;
      return { ...room, pieces: pieces.filter((_, id) => !broken.has(id) || (opens.get(id) ?? -1) >= seq) };
    };

    return { update, before, round: () => frame?.round };
  };

  const simulation = timeline(world);
  const presentation = timeline(displayed);

  const receive = (frame: Snapshot, seq: number) => {
    const reset = simulation.round() !== frame.round;
    if (reset) pending = [];
    simulation.update(frame, seq);
    if (reset) return presentation.update(frame, seq);
  };

  const predict = (seq: number, rays: { impacts: Piece[]; aim: number }[]) => {
    for (const { impacts, aim } of rays) {
      const direction = Math.round(aim * 180 / Math.PI);
      for (const piece of impacts) pending.push({ seq, id: ids.get(piece)!, direction });
    }
    simulation.update();
    return presentation.update();
  };

  const present = (frame: Snapshot, seq: number) => {
    if (pending.length) pending = pending.filter((impact) => impact.seq > seq);
    return presentation.update(frame, seq);
  };

  return { receive, predict, present, displayed, before: simulation.before };
};
