import type { Input, Player, World } from "./protocol";
import { move, reload, type Position } from "./rules";

export const predict = (world: World) => {
  let pending: Input[] = [];
  let position: Position | null = null;
  let previous: Position | null = null;
  let left = 0;

  const apply = (input: Input) => {
    pending.push(input);
    if (position) {
      previous = position;
      position = move(position, input, world);
    }
    const next = reload(left, input.fire, world);
    left = next.left;
    return next.fired;
  };

  const reconcile = (server: Player) => {
    pending = pending.filter((input) => input.seq > server.seq);
    const corrected = pending.reduce((at, input) => move(at, input, world), {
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
  };

  const drawn = (t: number) => {
    if (!position || !previous) return position;
    return {
      x: previous.x + (position.x - previous.x) * t,
      y: previous.y + (position.y - previous.y) * t,
    };
  };

  return { apply, reconcile, position: () => position, drawn };
};
