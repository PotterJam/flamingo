import type { Frame, Gun, Input, Player, World } from "./protocol";
import { move, trigger, type Position } from "./rules";

export const predict = (world: World, before: (seq: number) => World) => {
  let pending: Input[] = [];
  let seq = 0;
  let lastShot: number | null = null;
  let position: Position | null = null;
  let previous: Position | null = null;
  let gun: Gun | null = null;

  const apply = (sample: Omit<Input, "seq">) => {
    const input = { ...sample, seq: ++seq };
    previous = position;
    position = move(position!, input, world);
    const pulled = trigger(gun!, input, world);
    input.fire = pulled.event === "fired";
    if (input.toss && gun!.weapon === "shotgun") input.throw = false;
    pending.push(input);
    gun = pulled.gun;
    return { input, event: pulled.event };
  };

  const reconcile = (server: Player, phase: Frame["phase"]) => {
    seq = Math.max(seq, server.seq);
    for (const input of pending) {
      if (input.seq > server.seq) break;
      if (input.fire) lastShot = input.seq;
    }
    if (!server.cooldown || server.weapon !== gun?.weapon || server.stun) lastShot = null;
    pending = pending.filter((input) => input.seq > server.seq);

    const replay = phase === "playing" && !server.stun ? pending : [];
    const corrected = replay.reduce((at, input) => move(at, input, before(input.seq)), {
      x: server.x,
      y: server.y,
    });
    previous =
      phase === "playing" && !server.stun && previous && position
        ? {
            x: previous.x + corrected.x - position.x,
            y: previous.y + corrected.y - position.y,
          }
        : corrected;
    position = corrected;
    const cooldown = lastShot === null ? server.cooldown : Math.max(0, lastShot + world[server.weapon].cooldown - server.seq);
    gun = replay.reduce((at, input) => trigger(at, input, world).gun, {
      weapon: server.weapon,
      ammo: server.ammo,
      cooldown,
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
