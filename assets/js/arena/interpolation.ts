import type { Frame, Player, Shot, World } from "./protocol";

const DELAY_TICKS = 2;
const KEEP_SHOT_TICKS = 10;

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

const lerpAngle = (a: number, b: number, t: number) =>
  a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;

export const interpolate = (world: World) => {
  const tickMs = 1000 / world.tick_rate;
  const frames: Frame[] = [];
  let recent: { tick: number; shot: Shot }[] = [];
  let origin = Infinity;

  const renderTick = () => (performance.now() - origin) / tickMs - DELAY_TICKS;

  const push = (frame: Frame) => {
    origin = Math.min(origin, performance.now() - frame.tick * tickMs);
    frames.push(frame);
    while (frames.length > 2 && frames[1].tick <= renderTick()) frames.shift();
    const at = renderTick();
    recent = recent.filter(({ tick }) => tick > at - KEEP_SHOT_TICKS);
    frame.shots.forEach((shot) => recent.push({ tick: frame.tick, shot }));
  };

  const players = (): Player[] => {
    const at = renderTick();
    const next = frames.findIndex((frame) => frame.tick > at);
    if (next === -1) return frames[frames.length - 1]?.players ?? [];
    if (next === 0) return frames[0].players;
    const a = frames[next - 1];
    const b = frames[next];
    const t = (at - a.tick) / (b.tick - a.tick);
    const before = new Map(a.players.map((player) => [player.id, player]));
    return b.players.map((player) => {
      const from = before.get(player.id);
      if (!from || from.alive !== player.alive) return player;
      return {
        ...player,
        x: lerp(from.x, player.x, t),
        y: lerp(from.y, player.y, t),
        aim: lerpAngle(from.aim, player.aim, t),
      };
    });
  };

  const shots = () => {
    const at = renderTick();
    return recent
      .filter(({ tick }) => tick <= at)
      .map(({ tick, shot }) => ({ ...shot, age: at - tick }));
  };

  return { push, players, shots, renderTick };
};
