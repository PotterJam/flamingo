import type { Frame, World } from "./protocol";

const DELAY_TICKS = 2;

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export const interpolate = (world: World) => {
  const tickMs = 1000 / world.tick_rate;
  const frames: Frame[] = [];
  let origin = Infinity;

  const renderTick = () => (performance.now() - origin) / tickMs - DELAY_TICKS;

  const push = (frame: Frame) => {
    origin = Math.min(origin, performance.now() - frame.tick * tickMs);
    frames.push(frame);
    while (frames.length > 2 && frames[1].tick <= renderTick()) frames.shift();
  };

  const snapshot = (at = renderTick()) => {
    const next = frames.findIndex((frame) => frame.tick > at);
    if (next === -1) return frames.at(-1)?.players ?? [];
    if (next === 0) return frames[0].players;
    const a = frames[next - 1];
    const b = frames[next];
    const t = (at - a.tick) / (b.tick - a.tick);
    const before = new Map(a.players.map((player) => [player.id, player]));
    return b.players.map((player) => {
      if (player.id === world.you && player.status === "running") {
        const own = frames.at(-1)!.players.find((p) => p.id === world.you);
        if (own?.status === "out") return own;
      }
      const from = before.get(player.id);
      if (player.status === "out" && from?.status === "running") return player;
      return from ? { ...player, x: lerp(from.x, player.x, t), y: lerp(from.y, player.y, t) } : player;
    });
  };

  return { push, snapshot };
};
