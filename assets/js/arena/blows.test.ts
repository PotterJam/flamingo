import { expect, test } from "bun:test";
import { createBlows } from "./blows";
import type { Player, Shot, World } from "./protocol";

const area = { from: 26, to: 32, width: 12, angles: [0] };
const move = { contact: 3, length: 6, link: 10, lunge: [0], area, spacing: 48, fist: 42 };
const world = {
  you: "me",
  tick_rate: 30,
  radius: 14,
  pieces: [] as World["pieces"],
  fists: {
    magazine: 0,
    cooldown: 0,
    nearest: 36,
    slide: 8,
    moves: { jab: { ...move, next: "cross" as const }, cross: { ...move, next: "kick" as const }, kick: { ...move, next: "jab" as const }, bat: { ...move, next: "jab" as const } },
  },
} as World;

const target = { id: "other", animal: "flamingo", x: 40, y: 0, alive: true, health: 100 } as Player;
const shot = (strike: Shot["strike"], seq: number): Shot =>
  ({ shooter: "me", strike, seq, hit: "other", lethal: false, damage: 34, x1: 0, y1: 0, x2: 42, y2: 0 });

test("a shove follows the opponent on screen until the frame that already includes it", () => {
  const blows = createBlows(world);
  blows.add(target, "jab", { x: 0, y: 0 }, 0, 40, 4, world, 0);
  expect(blows.shoved({ ...target, y: 6 }, 90)).toMatchObject({ x: 48, y: 6 });

  blows.confirm(shot("jab", 4), { ...target, x: 48 }, 100, 60);
  expect([99, 99.5, 100].map((view) => blows.shoved(target, view).x)).toEqual([48, 44, 40]);
});

test("a late confirmation leaves the newer predicted hit showing", () => {
  const blows = createBlows(world);
  blows.add(target, "jab", { x: 0, y: 0 }, 0, 40, 4, world, 0);
  blows.add({ ...target, x: 48 }, "cross", { x: 5, y: 0 }, 0, 43, 11, world, 230);
  blows.confirm(shot("jab", 4), { ...target, x: 48 }, 100, 300);
  expect(blows.all()).toMatchObject([{ strike: "cross", seq: 11, at: 230 }]);

  blows.confirm(shot("cross", 11), { ...target, x: 53 }, 107, 500);
  expect(blows.all()).toMatchObject([{ strike: "cross", seq: 11, at: 230, confirmed: { at: 500 } }]);
});

test("a predicted hit the server never confirms is taken back once it has answered", () => {
  const blows = createBlows(world);
  blows.add(target, "jab", { x: 0, y: 0 }, 0, 40, 4, world, 0);
  blows.acknowledge(3, 0);
  expect(blows.pose(target, 0, 33)).toBeDefined();
  blows.acknowledge(4, 0);
  expect(blows.pose(target, 0, 33)).toBeUndefined();
  expect(blows.shoved(target, 0)).toMatchObject({ x: 40, y: 0 });
});
