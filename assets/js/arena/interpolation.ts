import type { Frame, World } from "./protocol";

const DELAY_TICKS = 2;
const KEEP_SHOT_TICKS = 10;

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

const lerpAngle = (a: number, b: number, t: number) =>
  a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;

export const interpolate = (world: World) => {
  const tickMs = 1000 / world.tick_rate;
  const frames: Frame[] = [];
  let presented = -1;
  let origin = Infinity;

  const renderTick = () => (performance.now() - origin) / tickMs - DELAY_TICKS;

  const push = (frame: Frame) => {
    if (frames.at(-1)?.round !== frame.round) {
      frames.length = 0;
      presented = -1;
    }
    origin = Math.min(origin, performance.now() - frame.tick * tickMs);
    frames.push(frame);
    const oldest = renderTick() - KEEP_SHOT_TICKS;
    while (frames.length > 2 && frames[0].tick <= oldest) frames.shift();
  };

  const snapshot = (at = renderTick()) => {
    const next = frames.findIndex((frame) => frame.tick > at);
    if (next === -1) return frames.at(-1) ?? { players: [], pickups: [], phase: undefined };
    if (next === 0) return frames[0];
    const a = frames[next - 1];
    const b = frames[next];
    const t = (at - a.tick) / (b.tick - a.tick);
    const before = new Map(a.players.map((player) => [player.id, player]));
    const players = b.players.map((player) => {
      const from = before.get(player.id);
      if (!from || from.alive !== player.alive) return player;
      return {
        ...player,
        x: lerp(from.x, player.x, t),
        y: lerp(from.y, player.y, t),
        aim: lerpAngle(from.aim, player.aim, t),
      };
    });
    return { players, pickups: a.pickups, phase: a.phase };
  };

  const shots = (at = renderTick()) => {
    const visible = frames.filter(({ tick }) => tick <= at);
    const due = visible.filter(({ tick }) => tick > presented);
    presented = due.at(-1)?.tick ?? presented;
    const tracers = visible.flatMap(({ tick, shots }) => shots.map((shot) => ({ ...shot, age: at - tick })));
    return { due, tracers };
  };

  const grenades = () => {
    const at = renderTick();
    const index = frames.findLastIndex((frame) => frame.tick <= at);
    const current = frames[index];
    const next = frames[index + 1];
    return current?.grenades.map((g) => {
      const to = next?.grenades.find((other) => other.shooter === g.shooter && other.seq === g.seq);
      if (!to) return g;
      const t = (at - current.tick) / (next.tick - current.tick);
      return { ...g, x: lerp(g.x, to.x, t), y: lerp(g.y, to.y, t) };
    }) ?? [];
  };

  return { push, snapshot, shots, grenades, renderTick };
};
