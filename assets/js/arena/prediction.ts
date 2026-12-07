import type { Input, Player, World } from "./protocol";
import { move, reload, type Position } from "./rules";

export const predict = (world: World) => {
  let pending: Input[] = [];
  let position: Position | null = null;
  let left = 0;

  const apply = (input: Input) => {
    pending.push(input);
    if (position) position = move(position, input, world);
    const next = reload(left, input.fire, world);
    left = next.left;
    return next.fired;
  };

  const reconcile = (server: Player) => {
    pending = pending.filter((input) => input.seq > server.seq);
    position = pending.reduce((at, input) => move(at, input, world), {
      x: server.x,
      y: server.y,
    });
  };

  return { apply, reconcile, position: () => position };
};
