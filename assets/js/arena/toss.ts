import type { Firearm, Input, Pickup, Player, World } from "./protocol";
import { distance, settle, type Position } from "./rules";

export const predictToss = (world: World, from: Position, input: Input, kind: Firearm, ammo: number, players: Player[]) => {
  const { step, flight, radius, rebound, clearance } = world.toss;
  const contact = world.hit_radius + world.toss.hit_radius;
  let dx = Math.cos(input.aim);
  let dy = Math.sin(input.aim);
  const path = [from];
  let remaining = flight;

  for (const speed of [step, rebound]) {
    const start = path.at(-1)!;
    let reach = speed * remaining;
    let wall: Position | undefined;
    const normal = { x: 0, y: 0 };

    for (const piece of world.pieces) {
      const d = distance(start, dx, dy, piece, radius, normal);
      if (d > reach) continue;
      reach = d;
      wall = { ...normal };
    }

    for (const player of players) {
      if (!player.alive || player.id === world.you) continue;
      const x = player.x - start.x;
      const y = player.y - start.y;
      const along = x * dx + y * dy;
      const across = x * dy - y * dx;
      if (along < 0 || Math.abs(across) > contact) continue;
      const d = Math.max(0, along - Math.sqrt(contact ** 2 - across ** 2));
      if (d >= reach) continue;
      reach = d;
      wall = undefined;
    }

    const ticks = Math.max(1, Math.ceil(reach / speed));
    for (let i = 1; i <= ticks; i++) {
      const d = Math.min(reach, i * speed);
      path.push({ x: start.x + dx * d, y: start.y + dy * d });
    }

    if (!wall) break;
    const dot = dx * wall.x + dy * wall.y;
    dx -= 2 * dot * wall.x;
    dy -= 2 * dot * wall.y;
    remaining = Math.max(2, remaining - ticks);
  }

  const end = path.length - 1;
  path[end] = settle(path[end], { pieces: world.pieces, radius: clearance });

  const draw = (tick: number): Pickup => {
    const age = Math.max(0, tick - input.view_tick);
    if (age >= end) return { kind, ammo, flight: 0, ...path[end] };
    const i = Math.floor(age);
    const a = path[i];
    const b = path[i + 1];
    const t = i === 0 ? age + (1 - age) * contact / step : age - i;

    return {
      kind, ammo, flight: Math.max(flight, end) - age,
      x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t,
    };
  };

  return { seq: input.seq, draw };
};
