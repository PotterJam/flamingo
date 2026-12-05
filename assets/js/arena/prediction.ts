import type { Input, Player, World } from "./protocol";
import { move, type Position } from "./rules";

export const predict = (world: World) => {
  let pending: Input[] = [];
  let position: Position | null = null;

  const apply = (input: Input) => {
    pending.push(input);
    if (position) position = move(position, input, world);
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
