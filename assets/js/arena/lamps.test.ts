import { expect, test } from "bun:test";
import { createLamps } from "./lamps";

test("perimeter lights face the floor regardless of wall direction, and glass is not an emitter", () => {
  const wall = { w: 360, h: 30, material: "concrete" as const, hits: null };
  const lighting = createLamps({
    decals: [],
    floors: [{ texture: "carpet", points: [[0, 0], [360, 0], [360, 360], [0, 360]] }],
    pieces: [
      { ...wall, x: 180, y: 0, c: -1, s: 0 },
      { ...wall, x: 180, y: 360, c: -1, s: 0 },
      { ...wall, x: 0, y: 180, c: 0, s: 1 },
      { ...wall, x: 360, y: 180, c: 0, s: 1 },
      { ...wall, x: 180, y: 180, c: 1, s: 0, material: "glass", hits: 1 },
    ],
  });

  expect(lighting.lamps).toHaveLength(4);
  expect(lighting.at(180, 60).y).toBeCloseTo(-1);
  expect(lighting.at(180, 300).y).toBeCloseTo(1);
  expect(lighting.at(60, 180).x).toBeCloseTo(-1);
  expect(lighting.at(300, 180).x).toBeCloseTo(1);
  expect(lighting.at(180, 180).strength).toBe(0);
});

test("lamp light passes through glass and follows a breach in angled wood across rounds", () => {
  const lighting = createLamps({
    floors: [{ texture: "carpet", points: [[0, 0], [300, 0], [300, 240], [0, 240]] }],
    decals: [],
    pieces: [
      { x: 150, y: 15, w: 300, h: 30, c: 1, s: 0, material: "concrete", hits: null },
      { x: 150, y: 45, w: 120, h: 6, c: 1, s: 0, material: "glass", hits: 1 },
      { x: 170, y: 80, w: 30, h: 6, c: 0.8, s: 0.6, material: "wood", hits: 2 },
    ],
  });

  const shade = lighting.at(150, 230);
  const left = lighting.at(120, 130);
  expect(left.level).toBeGreaterThan(shade.level);
  expect(lighting.at(180, 130)).toEqual(shade);

  const breach = lighting.update(new Map([[2, 90]]))!;
  expect(breach.left).toBeLessThan(180);
  expect(breach.right).toBeGreaterThan(180);
  expect(breach.top).toBeLessThan(130);
  expect(breach.bottom).toBeGreaterThan(130);
  expect(lighting.update(new Map([[2, 90]]))).toBeUndefined();
  expect(lighting.at(180, 130).level).toBeCloseTo(left.level);
  expect(lighting.at(180, 130).x).toBeLessThan(0);

  expect(lighting.update(new Map())).toEqual(breach);
  expect(lighting.at(180, 130)).toEqual(shade);
});

test("authored lights replace automatic fixtures and follow the decal angle", () => {
  const lighting = createLamps({
    floors: [],
    pieces: [{ x: 250, y: 15, w: 240, h: 30, c: 1, s: 0, material: "concrete", hits: null }],
    decals: [
      { sprite: "sunlight", at: [60, 30], angle: 0, size: [150, 120], light: "warm" },
      { sprite: "sunlight", at: [480, 90], angle: 90, size: [150, 120], light: "cold" },
    ],
  });

  expect(lighting.lamps.map(({ light }) => light)).toEqual(["warm", "cold"]);
  expect(lighting.at(250, 90).level).toBeLessThan(lighting.at(60, 90).level);
  expect(lighting.at(420, 90).level).toEqual(lighting.at(60, 90).level);
  expect(lighting.at(420, 90).x).toBeCloseTo(1);
});

test("only moon-facing perimeter windows project parallel light", () => {
  const wall = { w: 300, h: 30, c: -1, s: 0, material: "concrete" as const, hits: null };
  const lighting = createLamps({
    level: "twilight_tower",
    floors: [],
    pieces: [
      { ...wall, x: 150, y: 15, inward: -1 },
      { ...wall, x: 510, y: 15 },
      { ...wall, x: 150, y: 360, inward: 1 },
    ],
    decals: [
      { sprite: "bay-window", at: [150, 15], angle: 0, size: [121, 30] },
      { sprite: "bay-window", at: [510, 15], angle: 0, size: [121, 30] },
      { sprite: "bay-window", at: [150, 360], angle: 180, size: [121, 30] },
    ],
  });

  expect(lighting.at(60, 111).x).toBeCloseTo(0.6);
  expect(lighting.at(120, 111).y).toBeCloseTo(-0.8);
  expect(lighting.at(180, 111).strength).toBe(0);
  expect(lighting.at(420, 111).strength).toBe(0);
  expect(lighting.at(150, 310).strength).toBe(0);
});

test("a display lights only the space in front of the screen", () => {
  const lighting = createLamps({
    level: "twilight_tower",
    floors: [],
    pieces: [],
    decals: [{ sprite: "display", at: [100, 100], angle: 90, size: [108, 14] }],
  });

  expect(lighting.at(80, 100).x).toBeCloseTo(1);
  expect(lighting.at(120, 100).strength).toBe(0);
});

test("ceiling shadows shorten to zero directly under the light", () => {
  const lighting = createLamps({
    level: "twilight_tower",
    floors: [],
    pieces: [],
    decals: [
      { sprite: "globe", at: [100, 100], angle: 0, size: [18, 18] },
      { sprite: "linear", at: [400, 100], angle: 90, size: [112, 7] },
    ],
  });

  for (const x of [100, 400]) {
    expect(lighting.at(x, 100)).toMatchObject({ x: 0, y: 0 });
    const near = lighting.at(x - 12, 100).x;
    expect(near).toBeGreaterThan(0);
    expect(near).toBeLessThan(lighting.at(x - 48, 100).x);
    expect(lighting.at(x + 12, 100).x).toBeCloseTo(-near);
  }
});

test("globe spill surrounds its source but stops at a partition", () => {
  const lighting = createLamps({
    floors: [],
    pieces: [{ x: 100, y: 130, w: 120, h: 12, c: 1, s: 0, material: "wood", hits: 2 }],
    decals: [{ sprite: "globe", at: [100, 100], angle: 0, size: [18, 18], light: "warm" }],
  });

  expect(lighting.at(100, 40).strength).toBeGreaterThan(0);
  expect(lighting.at(100, 160).strength).toBe(0);
  lighting.update(new Map([[0, 0]]));
  expect(lighting.at(100, 160).strength).toEqual(lighting.at(40, 100).strength);
});

test("editor props light the grotto without explicit colours and respect overrides", () => {
  const lighting = createLamps({
    level: "santas_grotto",
    floors: [], pieces: [],
    decals: [
      { sprite: "hearth", at: [10, 20], angle: 0, size: [80, 32] },
      { sprite: "dresser", at: [100, 40], angle: 90, size: [96, 36] },
      { sprite: "garland", at: [300, 40], angle: 0, size: [100, 24] },
      { sprite: "striplight", at: [400, 40], angle: 0, size: [100, 7] },
      { sprite: "linear", at: [500, 40], angle: 0, size: [112, 7] },
      { sprite: "linear", at: [750, 40], angle: 0, size: [112, 7], light: "warm" },
    ],
  });

  expect(lighting.lamps.map(lamp => lamp.light)).toEqual(["warm", "warm", "warm", "cold", "cold", "warm"]);
  expect(lighting.lamps[1]).toMatchObject({ x: 112, y: 72 });
});

test("linear pendants follow the table axis and stop at walls", () => {
  const lighting = createLamps({
    floors: [],
    pieces: [{ x: 120, y: 180, w: 100, h: 12, c: 1, s: 0, material: "concrete", hits: null }],
    decals: [{ sprite: "linear", at: [120, 120], angle: 90, size: [112, 7] }],
  });

  expect(lighting.at(120, 20).strength).toBeGreaterThan(0);
  expect(lighting.at(20, 120).strength).toBe(0);
  expect(lighting.at(120, 220).strength).toBe(0);
});
