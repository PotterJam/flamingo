import { expect, test } from "bun:test";
import { turnHips } from "./hips";

const walk = (hips: { angle: number; reversed: boolean }, across: number, forward: number) =>
  Array.from({ length: 20 }, () => {
    turnHips(hips, across, forward, 1 / 60);
    return Math.abs(hips.angle);
  });

test("backing up from rest or a forward run keeps the hips facing the gun", () => {
  const hips = { angle: 0, reversed: false };

  expect(Math.max(...walk(hips, 0, -1))).toBeCloseTo(0);
  expect(Math.max(...walk(hips, 0, 1))).toBeCloseTo(0);
  expect(Math.max(...walk(hips, 0, -1))).toBeCloseTo(0);
});

test("a sideways run that drops back swaps to the opposite leg instead of twisting round", () => {
  const hips = { angle: 0, reversed: false };
  walk(hips, -1, -0.1);
  expect(hips.angle).toBeGreaterThan(1.5);

  turnHips(hips, -1, -0.5, 1 / 60);
  expect(hips.reversed).toBe(true);
  expect(hips.angle).toBeLessThan(-0.9);
});
