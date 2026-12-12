import type { Gun, Input, Player, World } from "./protocol";
import { move, trigger, type Position, type Trigger } from "./rules";

export const predict = (world: World, before: (seq: number) => World) => {
  let pending: Input[] = [];
  let position: Position | null = null;
  let previous: Position | null = null;
  let gun: Gun | null = null;

  const apply = (input: Input): Trigger => {
    pending.push(input);
    if (!position || !gun) return null;
    previous = position;
    position = move(position, input, world);
    const pulled = trigger(gun, input, world);
    gun = pulled.gun;
    return pulled.event;
  };

  const reconcile = (server: Player) => {
    pending = pending.filter((input) => input.seq > server.seq);
    const corrected = pending.reduce((at, input) => move(at, input, before(input.seq)), {
      x: server.x,
      y: server.y,
    });
    previous =
      previous && position
        ? {
            x: previous.x + corrected.x - position.x,
            y: previous.y + corrected.y - position.y,
          }
        : corrected;
    position = corrected;
    gun = pending.reduce((at, input) => trigger(at, input, world).gun, {
      ammo: server.ammo,
      cooldown: server.cooldown,
      reloading: server.reloading,
    });
  };

  const drawn = (t: number) => {
    if (!position || !previous) return position;
    return {
      x: previous.x + (position.x - previous.x) * t,
      y: previous.y + (position.y - previous.y) * t,
    };
  };

  return { apply, reconcile, position: () => position, gun: () => gun, drawn };
};
