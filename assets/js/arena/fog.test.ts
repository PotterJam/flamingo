import { expect, spyOn, test } from "bun:test";
import { createFog } from "./fog";
import { createEffects } from "./effects";
import { interpolate } from "./interpolation";
import { createDestruction } from "./destruction";
import { predict } from "./prediction";
import type { Frame, World } from "./protocol";
import { settle, shoot, sight } from "./rules";

const move = { contact: 3, length: 6, link: 10, lunge: [], area: { from: 26, to: 32, width: 12, angles: [0] }, spacing: 48, fist: 42 };
const world: World = {
  level: "office",
  width: 300,
  height: 240,
  view: { width: 300, height: 240 },
  floors: [],
  decals: [],
  pieces: [{ x: 150, y: 135, w: 60, h: 90, c: 1, s: 0, material: "concrete", hits: null, blocks_view: true }],
  vision: { eyes: 8, reach: 0.85, sense: 90 },
  radius: 14,
  hit_radius: 15,
  you: "observer",
  max_health: 100,
  speed: 240,
  tick_rate: 30,
  toss: { step: 50, flight: 6, radius: 6, hit_radius: 10, rebound: 25, clearance: 24 },
  grenade: { speed: 1960, momentum: 1, flight: 10, air: 0.9, bounce: 0.84, body: 0.3, slide: 0.8, fuse: 34, rest: 10 },
  dash: { ticks: 6, recharge: 36, boost: 3 },
  pistol: { magazine: 12, cooldown: 5, reload: 36, damage: 34, knockback: 10, range: 1e9, variation: Math.PI / 90, spread: [0] },
  shotgun: { magazine: 4, cooldown: 21, damage: 20, range: 255, variation: 0, spread: [-0.3, 0, 0.3] },
  fists: {
    magazine: 0,
    cooldown: 0,
    nearest: 36,
    slide: 8,
    moves: { jab: { ...move, next: "cross" }, cross: { ...move, next: "kick" }, kick: { ...move, next: "jab" }, bat: { ...move, contact: 6, length: 14, link: 0, next: "jab" } },
  },
  bat: { magazine: 4, cooldown: 0, dash: 0.8 },
};

const cat = {
  id: "other",
  animal: "cat",
  x: 200,
  y: 108,
  aim: Math.PI / 2,
  seq: 0,
  alive: true,
  death: null,
  health: 100,
  weapon: "pistol" as const,
  ammo: world.pistol.magazine,
  grenades: 1,
  stun: 0,
  dash: 0,
  heading: 0,
  strike: null,
  swing: 0,
  queued: false,
  cooldown: 0,
  reloading: 0,
};

test("a spread can hit a player beside cover while the centre stops at the wall", () => {
  const rays = shoot({ x: 60, y: 100 }, 0, [{ ...cat, y: 57 }], world, "shotgun", 1);
  expect(rays.map(({ hit }) => hit?.id)).toEqual([cat.id, undefined, undefined]);
  expect(rays[1].to).toEqual({ x: 120, y: 100 });
  const target = { ...cat, x: 245, y: 0 };
  const extended = shoot({ x: 0, y: 0 }, 0, [target], world, "shotgun", 1);
  expect(extended[1]).toMatchObject({ hit: target, expired: false });
  const misses = shoot({ x: 0, y: 0 }, 0, [{ ...target, x: 255 }], world, "shotgun", 2);
  expect(misses[1]).toMatchObject({ hit: null, expired: true, to: { x: 255, y: 0 } });
  expect(misses[0].aim).not.toBe(extended[0].aim);
});

test("prediction matches the server angles and keeps one flash per trigger pull", () => {
  const from = { x: 0, y: 0 };
  const [first] = shoot(from, 0, [], world, "pistol", 5);
  const [second] = shoot(from, 0, [], world, "pistol", 11);
  expect(first.flash).toBe("pistol");
  expect(first.aim).toBeCloseTo(0.0327614331, 9);
  expect(second.aim).toBeCloseTo(-0.0218097222, 9);

  const shotgun = { ...world.shotgun, variation: Math.PI / 180 };
  const straight = shoot(from, 0, [], world, "shotgun", 5);
  const fan = shoot(from, 0, [], { ...world, shotgun }, "shotgun", 5);
  expect(fan.map(ray => ray.flash)).toEqual([null, "shotgun", null]);
  fan.forEach((ray, i) => expect(ray.aim - straight[i].aim).toBeCloseTo(0.01638071655, 9));
});

test("a refreshed player keeps a five-tick cadence with three ticks of input lag", () => {
  const prediction = predict(world, () => world);
  const idle = { x: 0, y: 0, aim: 0, fire: false, throw: false, toss: false, dash: false, reload: false, view_tick: 0 };
  const fired = [];
  for (let tick = 1; tick <= 56; tick++) {
    const ack = Math.max(0, tick - 3);
    const ammo = 12 - Math.ceil(ack / 5);
    const cooldown = ack === 0 ? 0 : 5 - ((ack - 1) % 5);
    prediction.reconcile({ ...cat, seq: 500 + ack, ammo, cooldown }, "playing");

    const { input, event } = prediction.apply({ x: 0, y: 0, aim: 0, fire: true, throw: tick === 7, toss: false, dash: false, reload: false, view_tick: tick });
    expect(input.throw).toBe(tick === 7);
    expect(input.fire).toBe(event === "fired");
    if (input.fire) fired.push(input.seq);
  }
  expect(fired).toEqual([501, 506, 511, 516, 521, 526, 531, 536, 541, 546, 551, 556]);
  expect(prediction.gun()).toMatchObject({ weapon: "pistol", ammo: 0 });
  for (let i = 0; i < 4; i++) expect(prediction.apply(idle).event).toBeNull();
  expect(prediction.apply({ ...idle, fire: true }).event).toBe("dry");
  expect(prediction.gun()).toMatchObject({ weapon: "pistol", ammo: 0 });
});

test("infinite magazines reload an empty pistol by itself and a part-used one on R", () => {
  const prediction = predict({ ...world, magazines: "infinite" }, () => world);
  const idle = { x: 0, y: 0, aim: 0, fire: false, throw: false, toss: false, dash: false, reload: false, view_tick: 0 };
  const events = (ticks: number, action: Partial<typeof idle>) =>
    Array.from({ length: ticks }, () => prediction.apply({ ...idle, ...action }).event);

  prediction.reconcile({ ...cat, ammo: 1 }, "playing");
  expect(events(37, { fire: true })).toEqual(["fired", ...Array(35).fill("dry"), "fired"]);
  expect(prediction.gun()).toMatchObject({ ammo: 11, reloading: 0 });

  expect(events(1, { reload: true })).toEqual(["reloading"]);
  events(35, {});
  expect(prediction.gun()).toMatchObject({ ammo: 11, reloading: 1 });
  events(1, {});
  expect(prediction.gun()).toMatchObject({ ammo: 12, reloading: 0 });
  expect(events(1, { reload: true })).toEqual([null]);
});

test("clicks with a bat swing it again and again on the run, and only the server can break it", () => {
  const prediction = predict(world, () => world);
  const input = { x: 0, y: 0, aim: 0, fire: true, throw: false, toss: false, dash: false, reload: false, view_tick: 0 };
  prediction.reconcile({ ...cat, weapon: "bat", ammo: 1 }, "playing");
  const swings = Array.from({ length: 15 }, () => {
    expect(prediction.apply(input)).toMatchObject({ input: { fire: true, weapon: "bat" }, event: null });
    return prediction.position()!;
  });
  expect(swings.filter(({ swing }) => swing === 0).map(({ strike }) => strike)).toEqual(["bat", "bat"]);
  expect(prediction.gun()).toMatchObject({ weapon: "bat", ammo: 1 });

  const { x } = prediction.position()!;
  prediction.apply({ ...input, x: 1 });
  expect(prediction.position()!.x).toBeCloseTo(x + world.speed / world.tick_rate);

  prediction.reconcile({ ...cat, seq: 7, weapon: "fists", ammo: 0, strike: "bat", swing: 6 }, "playing");
  expect(prediction.gun()).toMatchObject({ weapon: "fists" });
  expect(prediction.position()).toMatchObject({ strike: null });
});

test("a toss predicts fists immediately and a stun cancels pending movement", () => {
  const prediction = predict(world, () => world);
  prediction.reconcile({ ...cat, weapon: "shotgun", ammo: 0, cooldown: 20 }, "playing");
  const action = { x: 1, y: 0, aim: 0, fire: true, throw: false, toss: true, dash: false, reload: false, view_tick: 0 };
  expect(prediction.apply(action).input).toMatchObject({ toss: true, fire: false });
  expect(prediction.gun()).toMatchObject({ weapon: "fists", ammo: 0 });
  expect(prediction.apply({ ...action, toss: false })).toMatchObject({ input: { fire: true }, event: null });
  expect(prediction.position()).toMatchObject({ weapon: "fists", strike: "jab", swing: 0 });
  prediction.reconcile({ ...cat, weapon: "shotgun", ammo: 0 }, "playing");
  expect(prediction.position()).toMatchObject({ weapon: "fists", strike: "jab", swing: 0 });
  prediction.reconcile({ ...cat, seq: 1, weapon: "shotgun", ammo: 4 }, "playing");
  expect(prediction.gun()).toMatchObject({ weapon: "shotgun", ammo: 4 });
  prediction.reconcile({ ...cat, seq: 1, stun: 1 }, "playing");
  expect(prediction.drawn(0.5)?.x).toBe(cat.x);
  expect(prediction.gun()?.ammo).toBe(cat.ammo);
});

test("a predicted dash holds its heading and stays put when the server confirms it", () => {
  const prediction = predict(world, () => world);
  const step = (x: number, y: number) =>
    prediction.apply({ x, y, aim: 0, fire: true, throw: true, toss: false, dash: true, reload: false, view_tick: 0 });

  prediction.reconcile({ ...cat, x: 40, y: 20 }, "playing");
  expect(step(1, 0).input).toMatchObject({ fire: false, throw: false });
  for (let i = 0; i < 5; i++) step(0, 1);
  expect(prediction.position()).toMatchObject({ x: 184, y: 20, dash: 37 });

  prediction.reconcile({ ...cat, seq: 2, x: 88, y: 20, dash: 41 }, "playing");
  expect(prediction.position()).toMatchObject({ x: 184, y: 20, dash: 37 });
  expect(step(0, 1).event).toBe("fired");
  expect(prediction.position()).toMatchObject({ x: 184, y: 28 });

  prediction.reconcile({ ...cat, seq: 9, x: 40, y: 20, weapon: "bat", ammo: 4 }, "playing");
  step(1, 0);
  for (let i = 0; i < 5; i++) step(0, 1);
  expect(prediction.position()!.x).toBeCloseTo(40 + 144 * 0.8);
  expect(prediction.position()).toMatchObject({ y: 20, dash: 37 });
});

test("a batched acknowledgment does not restart the cooldown or replay blocked clicks", () => {
  const prediction = predict(world, () => world);
  const click = (toss = false) => prediction.apply({ x: 0, y: 0, aim: 0, fire: true, throw: toss, toss: false, dash: false, reload: false, view_tick: 0 });

  prediction.reconcile(cat, "playing");
  expect(click().event).toBe("fired");
  expect(click(true).input).toMatchObject({ fire: false, throw: true, seq: 2 });
  prediction.reconcile({ ...cat, seq: 2, ammo: 11, cooldown: 5 }, "playing");
  for (let i = 3; i <= 5; i++) expect(click().event).toBeNull();
  expect(click().event).toBe("fired");
  prediction.reconcile({ ...cat, seq: 5, ammo: 11, cooldown: 2 }, "playing");
  expect(prediction.gun()?.ammo).toBe(10);
});

test("a tail beyond cover does not reveal a hidden body, but a partially exposed body does", () => {
  const fog = createFog(world);
  const observer = { x: 60, y: 108 };
  expect(fog.view(observer, [cat])).toMatchObject({ visible: [], sensed: [] });
  const exposed = { ...cat, y: 76 };
  expect(fog.view(observer, [exposed])).toMatchObject({ visible: [exposed], sensed: [] });
  expect(fog.view({ x: 60, y: 98 }, [{ ...cat, y: 98 }]).visible).toHaveLength(1);
});

test("low furniture leaves both the visible floor and opponents unobstructed", () => {
  const at = { x: 60, y: 108 };
  const desk = { ...world.pieces[0], material: "desk" as const, hits: 3, blocks_view: false };
  const wall = { ...world.pieces[0], x: 270 };
  const view = createFog({ ...world, pieces: [desk, wall] }).view(at, [cat]);

  expect(view.visible).toEqual([cat]);
  expect(view.polygons).toEqual(createFog({ ...world, pieces: [wall] }).view(at, []).polygons);
});

test("walls that overlap close the corner between them, and breaking one opens it until it is restored", () => {
  const wall = { ...world.pieces[0], c: 1, s: 0, material: "wood" as const, hits: 2, blocks_view: true };
  const north = { ...wall, x: 200, y: 100, w: 300, h: 10 };
  const east = { ...wall, x: 340, y: 200, w: 10, h: 300 };
  const at = { x: 200, y: 200 };
  const hidden = { ...cat, x: 400, y: 200 };
  const fog = createFog({ ...world, pieces: [north, east] });

  const inner = { x: 335, y: 105 };
  const { polygons, visible } = fog.view(at, [hidden]);
  const nearest = polygons[0].map(({ x, y }) => Math.hypot(x - inner.x, y - inner.y)).sort((a, b) => a - b)[0];
  expect(nearest).toBeLessThan(0.01);
  expect(visible).toEqual([]);

  fog.update([north]);
  const opened = fog.view(at, [hidden]);
  expect(opened.visible).toEqual([hidden]);
  expect(opened.sees(hidden)).toBe(true);
  fog.update([north, east]);
  const restored = fog.view(at, [hidden]);
  expect(restored).toMatchObject({ polygons, visible: [] });
  expect(restored.sees(hidden)).toBe(false);
});

test("the near rack is visible but hides the rack and player behind it", () => {
  const rack = { ...world.pieces[0], material: "rack" as const, sprite: "rack", hits: 2 };
  const fog = createFog({ ...world, pieces: [rack, { ...rack, x: 240 }] });
  const view = fog.view({ x: 60, y: 135 }, [cat]);

  expect(view.visible).toEqual([]);
  expect(view.polygons.slice(world.vision.eyes)).toEqual([[
    { x: 120, y: 90 }, { x: 120, y: 180 }, { x: 180, y: 180 }, { x: 180, y: 90 },
  ]]);
});

test("nearby opponents are sensed through cover up to and including the sense radius", () => {
  const fog = createFog(world);
  const nearby = { ...cat, x: 195 };
  expect(fog.view({ x: 105, y: 108 }, [nearby])).toMatchObject({ visible: [], sensed: [nearby] });
  expect(fog.view({ x: 104, y: 108 }, [nearby])).toMatchObject({ visible: [], sensed: [] });
});

test("prediction sees and shoots through a pane but only crosses it once broken", () => {
  const room: World = { ...world, pieces: [{ x: 135, y: 75, w: 30, h: 6, c: 0, s: 1, material: "glass", hits: 1 }] };
  const observer = { x: 60, y: 75 };
  const target = { ...cat, y: 75 };
  expect(createFog(room).view(observer, [target]).visible).toEqual([target]);
  const [pane] = room.pieces;
  const beyond = { ...pane, x: 235 };
  room.pieces.push(beyond);
  const cover = createDestruction(room);
  const frame = { broken: [], damage: {}, round: 1, blasts: [] };
  cover.receive(frame, 0);
  const [shot] = shoot(observer, 0, [target], room, "pistol", 1);
  expect(shot.hit).toEqual(target);
  expect(settle({ x: 123, y: 75 }, room).x).toBe(118);
  expect(cover.predict(3, [shot])?.shattered).toEqual([pane]);
  expect(room.pieces).toEqual([beyond]);
  expect(settle({ x: 123, y: 75 }, room).x).toBe(123);
  cover.receive({ ...frame, broken: [[0, 0]] }, 3);
  expect(cover.present(frame, 2)).toBeUndefined();
  expect(cover.present({ ...frame, broken: [[0, 0]] }, 3)).toBeUndefined();
  cover.receive({ ...frame, round: 2 }, 4);
  expect(room.pieces).toEqual([pane, beyond]);
  expect(cover.displayed.pieces).toEqual([pane, beyond]);
});

test("the last step stops at impact and cannot replay at the next spawn", () => {
  const prediction = predict(world, () => world);
  prediction.reconcile(cat, "playing");

  const step = (attack = false) => prediction.apply({ x: 1, y: 0, aim: 0, fire: attack, throw: attack, toss: false, dash: false, reload: false, view_tick: 0 });
  step();
  step(true);
  expect(prediction.drawn(0.5)?.x).toBe(212);
  expect(prediction.gun()?.ammo).toBe(cat.ammo - 1);

  prediction.reconcile({ ...cat, seq: 1, x: 208 }, "impact");
  expect(prediction.drawn(0)?.x).toBe(208);
  expect(prediction.drawn(0.9)?.x).toBe(208);
  expect(prediction.gun()?.ammo).toBe(cat.ammo);

  const winner = { ...cat, seq: 2, x: 208 };
  prediction.reconcile(winner, "impact");
  expect(prediction.drawn(0.5)?.x).toBe(208);
  prediction.reconcile(winner, "round_over");
  expect(prediction.drawn(0)?.x).toBe(208);

  prediction.reconcile({ ...winner, x: 50 }, "playing");
  expect(prediction.drawn(0)?.x).toBe(50);
  expect(prediction.position()?.x).toBe(50);
  expect(prediction.gun()?.ammo).toBe(cat.ammo);
  expect(step().input).toMatchObject({ seq: 3, throw: false, fire: false });
  expect(prediction.drawn(0.5)?.x).toBe(54);
});

test("only movement after the breaking input crosses the pane during replay", () => {
  const pane = { x: 135, y: 75, w: 30, h: 6, c: 0, s: 1, material: "glass" as const, hits: 1 };
  const room = { ...world, pieces: [pane] };
  const cover = createDestruction(room);
  const prediction = predict(room, cover.before);
  const frame = { broken: [], damage: {}, round: 1, blasts: [] };
  const player = { ...cat, x: 118, y: 75 };
  cover.receive(frame, 0);
  prediction.reconcile(player, "playing");
  for (const seq of [1, 2, 3, 4]) {
    prediction.apply({ x: 1, y: 0, aim: 0, fire: seq === 3, reload: false, throw: false, toss: false, dash: false, view_tick: 0 });
    if (seq === 3) cover.predict(seq, [{ impacts: [pane], aim: 0 }]);
  }
  expect(prediction.position()?.x).toBe(126);
  for (const seq of [0, 2, 3]) {
    cover.receive(seq === 3 ? { ...frame, broken: [[0, 0]] } : frame, seq);
    prediction.reconcile({ ...player, seq }, "playing");
    expect(prediction.position()?.x).toBe(126);
  }
});

test("a local throw predicts the rebound before acknowledgement and yields to the confirmed drop", () => {
  const view = interpolate(world);
  const me = { ...cat, id: world.you, x: 30, y: 108 };
  const frame: Frame = {
    tick: 10, round: 1, phase: "playing", players: [me], winner: null, wins: {},
    shots: [], broken: [], damage: {}, pickups: [], collected: [], pings: [], grenades: [], blasts: [],
  };
  view.push(frame);
  const input = { x: 0, y: 0, aim: 0, seq: 1, fire: false, throw: false, toss: true, dash: false, reload: false, weapon: "shotgun", view_tick: 10 } as const;
  view.toss(me, input, "shotgun", 0);
  expect(view.snapshot(10).pickups).toMatchObject([{ x: 55, ammo: 0 }]);
  expect(view.snapshot(10.5).pickups[0].x).toBeGreaterThan(55);

  const gun = { kind: "shotgun" as const, owner: me.id, seq: 1, ammo: 0, x: 80, y: 108 };
  const ack = { ...frame, tick: 11, players: [{ ...me, seq: 1 }], pickups: [{ ...gun, flight: 5 }] };
  view.push(ack);
  expect(view.snapshot(12).pickups).toMatchObject([{ x: 114, flight: 4 }]);
  expect(view.snapshot(13).pickups).toMatchObject([{ x: 89, flight: 3 }]);
  expect(view.snapshot(16).pickups).toMatchObject([{ x: 14, flight: 0 }]);
  const landed = { ...ack, tick: 16, pickups: [{ ...gun, x: 18 }] };
  view.push(landed);
  expect(view.snapshot(16).pickups).toEqual(landed.pickups);

  const spectator = interpolate({ ...world, you: cat.id });
  spectator.push(ack);
  spectator.push({ ...ack, tick: 12, pickups: [{ ...gun, flight: 4, x: 114 }] });
  expect(spectator.snapshot(11.5).pickups).toMatchObject([{ x: 97, flight: 4.5 }]);
});

test("a pickup stays visible until the remote player reaches the collection tick", () => {
  const remote = interpolate(world);
  const frame: Frame = {
    tick: 10, round: 1, phase: "playing", countdown: null, players: [{ ...cat, grenades: 0 }], winner: null, wins: {},
    shots: [], broken: [], damage: {}, pickups: [{ kind: "grenade", x: 234, y: 108 }], collected: [], pings: [], grenades: [], blasts: [],
  };
  remote.push(frame);
  remote.push({ ...frame, tick: 11, phase: "impact", players: [{ ...cat, x: 208 }], pickups: [] });
  expect(remote.snapshot(10.5).players[0].x).toBe(204);
  expect(remote.snapshot(10.5).phase).toBe("playing");
  expect(remote.snapshot(11).phase).toBe("impact");
  expect(remote.snapshot(10.5).pickups).toEqual(frame.pickups);
  expect(remote.snapshot(11).pickups).toEqual([]);
  remote.push({ ...frame, round: 2, tick: 12 });
  expect(remote.snapshot(11.5).pickups).toEqual(frame.pickups);
});

test("a blast survives a stalled screen, while a hidden tab keeps only the last second", () => {
  const clock = spyOn(performance, "now");
  const received = (ticks: number, blastAt: number) => {
    const remote = interpolate(world);
    for (let tick = 0; tick <= ticks; tick++) {
      clock.mockReturnValue(tick * 1000 / world.tick_rate);
      remote.push({
        tick, round: 1, phase: "playing", countdown: null, players: [], winner: null, wins: {}, shots: [], broken: [], damage: {},
        pickups: [], collected: [], pings: [], grenades: [], blasts: tick === blastAt ? [{ x: 0, y: 0, hits: [], pieces: [] }] : [],
      });
      if (tick < 20) remote.shots();
    }
    return remote.shots().due;
  };

  expect(received(20 + world.tick_rate * 0.7, 21).flatMap((frame) => frame.blasts).length).toBe(1);
  expect(received(20 + world.tick_rate * 60, 21).length).toBeLessThanOrEqual(world.tick_rate);
  clock.mockRestore();
});

test("a remote break and lethal spray arrive once with the tracer, even when rendering skips a tick", () => {
  const pane = { ...world.pieces[0], material: "glass" as const, hits: 1 };
  const room = { ...world, pieces: [pane] };
  const remote = interpolate(room);
  const cover = createDestruction(room);
  const observer = createEffects();
  const victim = createEffects();
  cover.receive({ round: 1, broken: [], damage: {}, blasts: [] }, 0);
  const shot = { shooter: cat.id, hit: "victim", lethal: true, damage: 34, x1: 200, y1: 108, x2: 60, y2: 108 };
  const frame: Frame = {
    tick: 10, round: 1, phase: "playing", countdown: null, players: [cat], winner: null, wins: {},
    shots: [shot], broken: [[0, 180]], damage: {}, pickups: [], collected: [], pings: [], grenades: [], blasts: [],
  };
  remote.push(frame);
  cover.receive(frame, 1);
  observer.confirm(frame.shots, room.you);
  victim.confirm(frame.shots, shot.hit);
  expect(observer.frame(performance.now(), room.you).splats).toEqual([]);
  expect(victim.frame(performance.now(), shot.hit).splats.length).toBeGreaterThan(0);
  expect(room.pieces).toEqual([]);
  expect(cover.displayed.pieces).toEqual([pane]);
  expect(remote.shots(9.9)).toEqual({ due: [], tracers: [] });
  const visible = remote.shots(11);
  expect(visible).toEqual({ due: [frame], tracers: [{ ...shot, age: 1 }] });
  for (const due of visible.due[0].shots) {
    observer.present(due, room.you);
    victim.present(due, shot.hit);
  }
  const landed = performance.now() + 1000;
  const count = victim.frame(landed, shot.hit).splats.length;
  expect(observer.frame(landed, room.you).splats).toHaveLength(count);
  expect(cover.present(visible.due[0], 1)?.shattered).toEqual([pane]);
  expect(cover.displayed.pieces).toEqual([]);
  expect(remote.shots(12)).toEqual({ due: [], tracers: [{ ...shot, age: 2 }] });
  remote.push({ ...frame, round: 2, tick: 13, shots: [], broken: [] });
  expect(remote.shots(12.5)).toEqual({ due: [], tracers: [] });
});

test("the bang replaces only its own debris sounds, even when another pane breaks on the same tick", () => {
  const pane = { ...world.pieces[0], material: "glass" as const, hits: 1 };
  const other = { ...pane, x: 280 };
  const cover = createDestruction({ ...world, pieces: [pane, other] });
  cover.receive({ round: 1, broken: [], damage: {}, blasts: [] }, 0);

  const blast = { x: 45, y: 135, hits: [], pieces: [0] };
  const change = cover.present({ round: 1, broken: [[0, 0], [1, 0]], damage: {}, blasts: [blast] }, 1);
  expect(change?.shattered).toEqual([other]);
  expect(cover.displayed.pieces).toEqual([]);
});

test("two local hits open wood before either acknowledgement and a correction restores it", () => {
  const wood = { ...world.pieces[0], material: "wood" as const, hits: 2 };
  const room = { ...world, pieces: [wood] };
  const cover = createDestruction(room);
  const frame = { broken: [], damage: {}, round: 1, blasts: [] };
  cover.receive(frame, 0);
  const fire = (seq: number, aim: number) => cover.predict(seq, [{ impacts: [wood], aim }]);
  expect(fire(1, 0)?.struck).toEqual([wood]);
  expect(room.pieces).toEqual([wood]);
  const broken = fire(5, -Math.PI / 4);
  expect(broken?.shattered).toEqual([wood]);
  expect(broken?.broken.get(0)).toBe(-45);
  expect(room.pieces).toEqual([]);
  const damaged = { ...frame, damage: { 0: 1 } };
  cover.receive(damaged, 1);
  expect(cover.present(damaged, 1)).toBeUndefined();
  cover.receive(damaged, 5);
  expect(cover.present(damaged, 5)?.shattered).toEqual([]);
  expect(room.pieces).toEqual([wood]);
});

test("one spread breaks and chips every wall it hits in a single change, each in its own pellet's direction", () => {
  const near = { ...world.pieces[0], material: "wood" as const, hits: 2 };
  const far = { ...near, x: 300 };
  const cover = createDestruction({ ...world, pieces: [near, far] });
  cover.receive({ broken: [], damage: {}, round: 1, blasts: [] }, 0);

  const change = cover.predict(1, [
    { impacts: [near], aim: 0 }, { impacts: [far], aim: Math.PI / 4 }, { impacts: [near], aim: Math.PI / 2 },
  ]);
  expect(change).toMatchObject({ shattered: [near], struck: [far], broken: new Map([[0, 90]]), damage: { 1: 1 } });
});

test("a diagonal partition stops a ray and pushes a player along its normal", () => {
  const room: World = { ...world, pieces: [{ x: 100, y: 100, w: 30, h: 12, c: 0.8, s: 0.6, material: "wood", hits: 1 }] };
  expect(sight({ x: 50, y: 100 }, 1, 0, room)).toBeCloseTo(40);
  expect(settle({ x: 94, y: 108 }, room)).toEqual({ x: 88, y: 116 });
});
