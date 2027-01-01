import type { Frame, Gun, Input, Player, World } from "./protocol";
import { advance, dashing, trigger, type Body, type Position } from "./rules";
import { drop, melee } from "./strikes";

const hold = (body: Body, { weapon }: Gun): Body => (body.weapon === weapon ? body : drop({ ...body, weapon }));

export const predict = (world: World, before: (seq: number) => World) => {
  let pending: Input[] = [];
  let seq = 0;
  let lastShot: number | null = null;
  let position: Body | null = null;
  let previous: Position | null = null;
  let gun: Gun | null = null;

  const apply = (sample: Omit<Input, "seq" | "weapon">) => {
    const input = { ...sample, seq: ++seq, weapon: gun!.weapon };
    previous = position;
    position = advance(position!, input, world);
    if (dashing(position, world)) Object.assign(input, { fire: false, throw: false, toss: false });

    const pulled = trigger(gun!, input, world);
    if (!melee(gun!)) input.fire = pulled.event === "fired";
    if (input.toss && gun!.weapon !== "fists") input.throw = false;
    pending.push(input);
    gun = pulled.gun;
    position = hold(position, gun);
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
    const cooldown = lastShot === null ? server.cooldown : Math.max(0, lastShot + world[server.weapon].cooldown - server.seq);
    gun = { weapon: server.weapon, ammo: server.ammo, cooldown, reloading: server.reloading };
    let corrected: Body = {
      x: server.x,
      y: server.y,
      dash: server.dash,
      heading: server.heading,
      strike: server.strike,
      swing: server.swing,
      queued: server.queued,
      weapon: server.weapon,
    };
    for (const sent of replay) {
      const input = sent.weapon === gun.weapon ? sent : { ...sent, fire: false, toss: false };
      corrected = advance(corrected, input, before(input.seq));
      gun = trigger(gun, input, world).gun;
      corrected = hold(corrected, gun);
    }
    previous =
      phase === "playing" && !server.stun && previous && position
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
      ...position,
      x: previous.x + (position.x - previous.x) * t,
      y: previous.y + (position.y - previous.y) * t,
    };
  };

  return { apply, reconcile, position: () => position, gun: () => gun, drawn };
};
