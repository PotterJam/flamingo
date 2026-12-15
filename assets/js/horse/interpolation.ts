import type { Frame, Player, World } from "./protocol";

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export const interpolate = (world: World) => {
  let latest: Player[] = [];
  let trails = new Map<string, Player[]>();
  let delay = 2;

  const push = (frame: Frame, now: number) => {
    latest = frame.players;
    if (frame.phase !== "run") {
      trails = new Map();
      return;
    }
    let lag = 0;
    for (const p of frame.players) {
      const trail = trails.get(p.id) ?? [];
      if (trail.at(-1)?.seq === p.seq) trail[trail.length - 1] = p;
      else trail.push(p);
      if (trail.length > 40) trail.shift();
      trails.set(p.id, trail);
      const moving = p.status === "running" || (p.status === "out" && p.y < world.pit);
      if (p.id !== world.you && moving) lag = Math.max(lag, now - p.seq);
    }
    delay += (Math.min(10, lag + 1.5) - delay) * 0.1;
  };

  const snapshot = (at: number, seen: number) =>
    latest.map((p) => {
      const trail = trails.get(p.id);
      if (!trail) return p;
      const next = trail.findIndex((s) => s.seq > at);
      if (next === -1) return trail.at(-1)!;
      const doom = trail.find((s, i) => i >= next && s.status === "out");
      if (doom && doom.seq <= seen && trail[Math.max(0, next - 1)].status === "running") return doom;
      if (next === 0) return trail[0];
      const from = trail[next - 1];
      const to = trail[next];
      const t = (at - from.seq) / (to.seq - from.seq);
      return { ...from, x: lerp(from.x, to.x, t), y: lerp(from.y, to.y, t) };
    });

  return { push, snapshot, delay: () => delay };
};
