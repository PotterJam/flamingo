import { FLIGHT, reactionPose, SLAM } from "./choreography";
import type { Player, Shot, Strike, World } from "./protocol";
import type { Position } from "./rules";
import { ahead, slide } from "./strikes";

export type Blow = {
  strike: Strike;
  heading: number;
  contact: Position;
  from: Position;
  seq: number;
  at: number;
  confirmed?: { at: number; to: Player; broke?: boolean };
};

type Shove = Position & { id: string; seq: number; tick?: number };

const SHOVE_TICKS = 4;
const FLIGHT_TICKS = 9;
const BOUNCE = 0.11;

const out = (t: number) => 1 - (1 - Math.min(1, Math.max(0, t))) ** 3;

export const createBlows = (world: World) => {
  const blows = new Map<string, Blow>();
  let shoves: Shove[] = [];
  const { moves, nearest } = world.fists;
  const ticks = (since: number, now: number) => Math.max(0, ((now - since) * world.tick_rate) / 1000);

  const show = (id: string, strike: Strike, attacker: Position, heading: number, along: number, seq: number, now: number) => {
    blows.set(id, {
      strike,
      seq,
      heading,
      contact: ahead(attacker, heading, moves[strike].fist),
      from: ahead(attacker, heading, Math.max(along, nearest)),
      at: now,
    });
  };

  const add = (target: Player, strike: Strike, attacker: Position, heading: number, along: number, seq: number, walls: World, now: number) => {
    const struck = slide(target, ahead(attacker, heading, Math.max(along, nearest)), walls);
    const to = slide(struck, ahead(attacker, heading, Math.max(along, moves[strike].spacing)), walls);
    shoves.push({ id: target.id, seq, x: to.x - target.x, y: to.y - target.y });
    show(target.id, strike, attacker, heading, along, seq, now);
  };

  const confirm = ({ shooter, strike, broke, seq, x1, y1, x2, y2 }: Shot, to: Player, tick: number, now: number) => {
    const mine = shooter === world.you;
    for (const shove of shoves) if (mine && shove.id === to.id && shove.seq === seq) shove.tick = tick;

    const known = blows.get(to.id);
    const predicted = mine && !known?.confirmed ? known : undefined;
    if (predicted && predicted.seq > seq! && to.alive) return;
    if (predicted?.seq !== seq) {
      show(to.id, strike!, { x: x1, y: y1 }, Math.atan2(y2 - y1, x2 - x1), moves[strike!].fist, seq!, now);
    }
    blows.get(to.id)!.confirmed = { at: now, to, broke };
  };

  const shoved = (player: Player, view: number) => {
    let { x, y } = player;
    for (const { id, tick, ...push } of shoves) {
      if (id !== player.id) continue;
      const due = Math.min(1, Math.max(0, (tick ?? Infinity) - view));
      x += push.x * due;
      y += push.y * due;
    }
    return { ...player, x, y };
  };

  const pose = (player: Player, view: number, now: number): Player | undefined => {
    const blow = blows.get(player.id);
    if (!blow) return;

    const { strike, heading, from, at, confirmed } = blow;
    const fatal = !!confirmed && !confirmed.to.alive;
    const elapsed = confirmed ? ticks(confirmed.at, now) : 0;
    const frame = reactionPose(player.animal, strike, fatal, fatal ? elapsed : ticks(at, now));
    if (frame === undefined) return;

    const to = fatal ? confirmed.to : shoved(player, view);
    const flown = (1 - BOUNCE) * out((elapsed - FLIGHT) / FLIGHT_TICKS) + BOUNCE * out((elapsed - SLAM - 3) / 5);
    const t = fatal ? flown : out(ticks(at, now) / SHOVE_TICKS);
    const x = from.x + (to.x - from.x) * t;
    const y = from.y + (to.y - from.y) * t;
    return { ...player, x, y, aim: heading + Math.PI, alive: true, death: null, pose: frame };
  };

  return {
    add,
    confirm,
    pose,
    shoved,
    acknowledge(seq: number, view: number) {
      shoves = shoves.filter((shove) => (shove.tick === undefined ? shove.seq > seq : shove.tick > view));
      for (const [id, blow] of blows) if (!blow.confirmed && blow.seq <= seq) blows.delete(id);
    },
    all: () => [...blows.values()],
    revive({ id, alive }: Player) {
      if (!alive || blows.get(id)?.confirmed?.to.alive !== false) return;
      blows.delete(id);
      shoves = shoves.filter((shove) => shove.id !== id);
    },
    clear() {
      blows.clear();
      shoves = [];
    },
  };
};
