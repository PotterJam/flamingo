import { expect, test } from "bun:test";
import { blocked, flightPreview, predictStep, type World } from "./spell_rules";

const world: World = {
  width: 300,
  height: 110,
  water_level: 104,
  wind: 3,
  physics: { dt: 0.04, gravity: 38, max_speed: 78, wind_accel: 1.6, playback_speed: 2.2, place_range: 70, max_climb: 2 },
  solid: (x, y) => x >= 0 && x < 300 && y < 110 && ((y > 80 && !(x >= 90 && x <= 92 && y <= 85)) || ((x === 120 || x === 121) && y >= 78 && y <= 80)),
};
const caster = { x: 100, y: 80, kind: "wizard" };
const units = [caster, { x: 140, y: 80, kind: "wizard" }, { x: 80, y: 80, kind: "wizard" }];
const mudPie = { speed: 1, wind: 1, gravity: 1 };
const beachBall = { speed: 1, wind: 0.3, gravity: 1 };
const quill = { speed: 1.6, wind: 0, gravity: 0 };

const FLIGHTS: [typeof mudPie, number, number, number, [number, number][]][] = [
  [mudPie, 45, 60, 44, [[101.8314, 76.7371], [133.0649, 64.3356], [166.3462, 79.949]]],
  [mudPie, 170, 35.5, 12, [[99.4169, 77.8685], [93.0796, 78.3561], [88.0098, 80.4344]]],
  [beachBall, 20, 80, 30, [[102.8478, 77.2071], [138.3409, 72.6099], [171.9355, 80.6615]]],
  [quill, 0, 100, 3, [[105.492, 78], [110.484, 78], [115.476, 78]]],
  [quill, 180, 100, 3, [[95.508, 78], [90.516, 78], [85.524, 78]]],
];

test("the aiming arc is the flight the server flies", () => {
  for (const [spell, angle, power, count, [first, middle, last]] of FLIGHTS) {
    const points = flightPreview(world, units, caster, spell, angle, power, 450);
    expect(points.length).toBe(count);
    for (const [point, expected] of [[points[0], first], [points[count >> 1], middle], [points[count - 1], last]]) {
      expect(point[0]).toBeCloseTo(expected[0], 3);
      expect(point[1]).toBeCloseTo(expected[1], 3);
    }
  }
});

test("the arc shows no more steps than asked for", () => {
  expect(flightPreview(world, units, caster, mudPie, 45, 60, 15).length).toBe(15);
});

test("a step climbs two cells, stops at three, and at the map's sides", () => {
  expect(predictStep(world, { x: 100, y: 80 }, 1, false)).toEqual({ x: 101, y: 80 });
  expect(predictStep(world, { x: 119, y: 80 }, 1, false)).toBeNull();
  expect(predictStep(world, { x: 122, y: 80 }, -1, false)).toBeNull();
  expect(predictStep(world, { x: 0, y: 80 }, -1, false)).toBeNull();
  expect(predictStep(world, { x: 299, y: 80 }, 1, false)).toBeNull();
  const ledge: World = { ...world, solid: (x, y) => y > 80 || (x >= 110 && y > 78) };
  expect(predictStep(ledge, { x: 109, y: 80 }, 1, false)).toEqual({ x: 110, y: 78 });
  expect(predictStep(ledge, { x: 110, y: 78 }, -1, false)).toEqual({ x: 109, y: 80 });
});

test("a step off a drop stops at its edge and leaves the fall to the server", () => {
  expect(predictStep(world, { x: 89, y: 80 }, 1, false)).toEqual({ x: 90, y: 80, drop: true });
  expect(predictStep(world, { x: 93, y: 80 }, -1, false)).toEqual({ x: 92, y: 80, drop: true });
});

test("in flight a step clears a wall up to six high and never drops", () => {
  expect(predictStep(world, { x: 119, y: 80 }, 1, true)).toEqual({ x: 120, y: 77 });
  expect(predictStep(world, { x: 89, y: 80 }, 1, true)).toEqual({ x: 90, y: 80 });
  const tower: World = { ...world, solid: (x, y) => y > 80 || (x === 120 && y > 73) };
  expect(predictStep(tower, { x: 119, y: 80 }, 1, true)).toBeNull();
});

test("a flamingo needs three clear cells to stand in", () => {
  const roof: World = { ...world, solid: (x, y) => y > 80 || (x === 50 && y === 78) };
  expect(blocked(roof, 50, 80)).toBe(true);
  expect(blocked(roof, 50, 77)).toBe(false);
  expect(blocked(roof, 49, 80)).toBe(false);
  expect(blocked(roof, -1, 80)).toBe(true);
  expect(blocked(roof, 300, 80)).toBe(true);
});
