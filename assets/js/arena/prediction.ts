import type { Frame, Gun, Input, Player, World } from "./protocol";
import { advance, dashing, trigger, type Body, type Position } from "./rules";

export const predict = (world: World, before: (seq: number) => World) => {
  let pending: Input[] = [];
  let seq = 0;
  let lastShot: number | null = null;
  let position: Body | null = null;
  let previous: Position | null = null;
  let gun: Gun | null = null;

  const apply = (sample: Omit<Input, "seq">) => {
    const input = { ...sample, seq: ++seq };
    previous = position;
    position = advance(position!, input, world);
    if (dashing(position, world)) Object.assign(input, { fire: false, throw: false, toss: false });

    const pulled = trigger(gun!, input, world);
    if (gun!.weapon !== "fists") input.fire = pulled.event === "fired";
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
    const corrected = replay.reduce((at, input) => advance(at, input, before(input.seq)), {
      x: server.x,
      y: server.y,
      dash: server.dash,
      heading: server.heading,
      strike: server.strike,
      swing: server.swing,
      queued: server.queued,
      weapon: server.weapon,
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
      ...position,
      x: previous.x + (position.x - previous.x) * t,
      y: previous.y + (position.y - previous.y) * t,
    };
  };

  return { apply, reconcile, position: () => position, gun: () => gun, drawn };
};
