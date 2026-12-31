import type { Firearm, Frame, Input, World } from "./protocol";
import type { Position } from "./rules";
import { predictToss } from "./toss";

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
  let local: ReturnType<typeof predictToss> | undefined;

  const renderTick = () => (performance.now() - origin) / tickMs - DELAY_TICKS;

  const push = (frame: Frame) => {
    if (frames.at(-1)?.round !== frame.round) {
      frames.length = 0;
      presented = -1;
      local = undefined;
    }
    origin = Math.min(origin, performance.now() - frame.tick * tickMs);
    frames.push(frame);
    const now = renderTick();
    const expired = ({ tick }: Frame) => tick <= now - (tick > presented ? world.tick_rate : KEEP_SHOT_TICKS);
    while (frames.length > 2 && expired(frames[0])) frames.shift();
  };

  const pickups = (at: number, a: Frame, b?: Frame, t = 0) => {
    if (!local && !a.pickups.some((p) => "flight" in p && p.flight)) return a.pickups;

    const items = a.pickups.map((item) => {
      if (!("flight" in item) || !item.flight || !b) return item;
      const to = b.pickups.find((p) => "owner" in p && p.owner === item.owner && p.seq === item.seq);
      if (!to) return item;
      return { ...item, x: lerp(item.x, to.x, t), y: lerp(item.y, to.y, t), flight: item.flight - t };
    });

    if (!local) return items;
    const { seq } = local;
    const index = items.findIndex((p) => "flight" in p && p.owner === world.you && p.seq === seq && p.flight);
    if (index >= 0) items[index] = local.draw(at);
    else if (a.phase === "playing" && a.players.some((p) => p.id === world.you && p.seq < seq)) items.push(local.draw(at));
    else local = undefined;
    return items;
  };

  const snapshot = (at = renderTick()): Pick<Frame, "players" | "pickups"> & { phase?: Frame["phase"] } => {
    const next = frames.findIndex((frame) => frame.tick > at);
    if (next <= 0) {
      const frame = frames.at(next);
      if (!frame) return { players: [], pickups: [], phase: undefined };
      return { players: frame.players, pickups: pickups(at, frame), phase: frame.phase };
    }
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
    return { players, pickups: pickups(at, a, b, t), phase: a.phase };
  };

  const toss = (from: Position, input: Input, kind: Firearm, ammo: number) => {
    local = predictToss(world, from, input, kind, ammo, snapshot(input.view_tick).players);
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

  return { push, snapshot, shots, grenades, renderTick, toss };
};
