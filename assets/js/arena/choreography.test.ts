import { expect, test } from "bun:test";
import { divePose } from "./choreography";
import type { World } from "./protocol";

const world = {
  dash: { ticks: 6, recharge: 36, boost: 3 },
  pistol: { cooldown: 5 },
  shotgun: { cooldown: 21 },
} as World;

const poses = (cooldowns: number[]) =>
  cooldowns.map((cooldown, tick) => divePose("flamingo", world, { dash: 42 - tick, weapon: "pistol", cooldown })?.frame);

test("a dash dives and gets up over ten ticks, even right after a shot", () => {
  const whole = [61, 62, 63, 63, 64, 64, 65, 65, 66, 66, undefined];

  expect(poses(Array(11).fill(0))).toEqual(whole);
  expect(poses([4, 3, 2, 1, 0, 0, 0, 0, 0, 0, 0])).toEqual(whole);
});

test("the first shot after a dash cuts the getting-up poses so the gun points at the aim", () => {
  expect(poses([0, 0, 0, 0, 0, 0, 5, 4, 3, 2]).slice(5)).toEqual([64, undefined, undefined, undefined, undefined]);
});
