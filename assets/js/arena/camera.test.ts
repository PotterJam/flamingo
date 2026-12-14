import { expect, test } from "bun:test";
import { createCamera, renderSize, viewport } from "./camera";

const view = { width: 960, height: 540 };
const world = { width: 1800, height: 1080, view };
const player = { x: 900, y: 540 };
const centre = { x: 480, y: 270 };

test("free movement starts at the clamped death view and zoom keeps the centre", () => {
  const { roam, listener } = createCamera();
  const right = { x: 1, y: 0 };
  const still = { x: 0, y: 0 };
  const corner = { x: 30, y: 40 };

  expect(listener()).toBeNull();
  expect(roam(world, view, corner, right, 0, 0)).toEqual({ ...view, x: 0, y: 0 });
  expect(listener()).toEqual(centre);
  expect(roam(world, view, corner, right, 0, 100).x).toBe(54);
  expect(roam(world, view, corner, still, -2000, 200)).toEqual({ width: 480, height: 270, x: 294, y: 135 });
  expect(listener()).toEqual({ x: 534, y: 270 });
  expect(roam(world, view, corner, right, 0, 300).x).toBe(321);
  expect(roam(world, view, corner, still, 2000, 400)).toEqual({ width: 1800, height: 1012, x: 0, y: 0 });
});

test("rendering follows display pixels up to a 4K frame without stretching ultrawide displays", () => {
  expect(renderSize(3440, 1440, 1)).toEqual({ width: 3440, height: 1440 });
  expect(renderSize(1440, 900, 2)).toEqual({ width: 2880, height: 1800 });
  expect(renderSize(3840, 2160, 2)).toEqual({ width: 3840, height: 2160 });
  expect(renderSize(3840, 960, 2)).toEqual({ width: 5760, height: 1440 });
});

test("the view fits the display without increasing visible area on wide screens", () => {
  expect(viewport(world, 16 / 9)).toEqual(view);

  expect(viewport(world, 1)).toEqual({ width: 720, height: 720 });

  expect(viewport(world, 4)).toEqual({ width: 1440, height: 360 });

  expect(viewport(world, 1 / 3)).toEqual({ width: 360, height: 1080 });
});

test("aiming near the centre leaves the camera still until the cursor clears the circular dead zone", () => {
  const { follow } = createCamera();
  follow(world, view, player, centre, 0, false);

  expect(follow(world, view, player, { x: 540, y: 330 }, 200, false)).toEqual({ x: 420, y: 270 });

  const outside = follow(world, view, player, { x: 564, y: 354 }, 400, false);

  expect(outside.x).toBeGreaterThan(420);
  expect(outside.y).toBeGreaterThan(270);
});

test("cursor lead eases at the same rate across frame rates and extends only while peeking", () => {
  const { follow } = createCamera();
  const right = { x: 960, y: 270 };
  const slow = createCamera();

  for (const step of [follow, slow.follow]) step(world, view, player, centre, 0, false);

  const first = follow(world, view, player, right, 16, false);
  const second = follow(world, view, player, right, 32, false);

  expect(second.x).toBeGreaterThan(first.x);
  expect(second).toEqual(slow.follow(world, view, player, right, 32, false));

  const settled = follow(world, view, player, right, 232, false);
  expect(settled.x).toBeGreaterThan(second.x);

  const peek = follow(world, view, player, right, 432, true);

  expect(peek.x).toBeGreaterThan(settled.x);
  expect(peek.x).toBeLessThan(570);

  expect(follow(world, view, player, right, 1432, true)).toEqual(peek);
  expect(follow(world, view, player, right, 1632, false)).toEqual(settled);
});

test("a sustained run leads slightly, then settles back when stopped", () => {
  const { follow } = createCamera();

  for (let t = 0; t < 500; t += 20) follow(world, view, { x: 780 + t * 0.24, y: 540 }, centre, t, false);

  const running = follow(world, view, player, centre, 500, false);

  expect(running.x).toBeGreaterThan(420);
  expect(running.x).toBeLessThan(440);

  for (let t = 520; t < 1100; t += 20) follow(world, view, player, centre, t, false);

  expect(follow(world, view, player, centre, 1100, false)).toEqual({ x: 420, y: 270 });
});

test("taking damage nudges the view briefly unless reduced motion is enabled", () => {
  const { follow, hit } = createCamera();
  follow(world, view, player, centre, 0, false);

  hit(Math.PI / 2, 16);

  expect(follow(world, view, player, centre, 16, false).y).toBeGreaterThan(270);
  expect(follow(world, view, player, centre, 160, false).y).toBe(270);

  hit(0, 192);

  expect(follow(world, view, { x: 904, y: 540 }, null, 192, true)).toEqual({ x: 424, y: 270 });
});

test("looking into opposite corners never shows beyond the map", () => {
  const { follow } = createCamera();

  expect(follow(world, view, { x: 470, y: 260 }, { x: 0, y: 0 }, 1000, true)).toEqual({ x: 0, y: 0 });

  expect(follow(world, view, { x: 1330, y: 820 }, { x: 960, y: 540 }, 2000, true)).toEqual({ x: 840, y: 540 });
});
