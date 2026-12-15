import type { Input, Pickup, Player, World } from "./protocol";
import { distance, type Position } from "./rules";

export const predictToss = (world: World, from: Position, input: Input, ammo: number, players: Player[]) => {
  const { step, flight, radius } = world.toss;
  const dx = Math.cos(input.aim);
  const dy = Math.sin(input.aim);
  let reach = step * flight;

  for (const piece of world.pieces) {
    reach = Math.min(reach, distance(from, dx, dy, piece, radius));
  }

  const contact = world.radius + radius;
  for (const player of players) {
    if (!player.alive || player.id === world.you) continue;
    const x = player.x - from.x;
    const y = player.y - from.y;
    const along = x * dx + y * dy;
    const across = x * dy - y * dx;
    if (along < 0 || Math.abs(across) > contact) continue;
    reach = Math.min(reach, Math.max(0, along - Math.sqrt(contact ** 2 - across ** 2)));
  }

  const draw = (tick: number): Pickup => {
    const age = tick - input.view_tick;
    const hand = world.radius + radius;
    const travel = Math.min(reach, hand + age * (step - hand / flight));

    return {
      kind: "shotgun", ammo, flight: travel < reach ? flight - age : 0,
      x: from.x + dx * travel, y: from.y + dy * travel,
    };
  };

  return { seq: input.seq, draw };
};
