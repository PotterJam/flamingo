import { afterEach, expect, test } from "bun:test";
import { createCamera, viewport } from "./camera";
import { trackInput } from "./input";

const player = { x: 900, y: 540 };
const world = { width: 1800, height: 1080, view: { width: 1056, height: 594 } };
const originalWindow = globalThis.window;

afterEach(() => {
  globalThis.window = originalWindow;
});

const mount = () => {
  globalThis.window = new EventTarget() as Window & typeof globalThis;

  const box = { left: 10, top: 20, width: 1056, height: 594 };
  const canvas = Object.assign(new EventTarget(), world.view, { getBoundingClientRect: () => box });
  const input = trackInput(canvas as HTMLCanvasElement);

  const pointer = (type: string, clientX: number, clientY: number) =>
    canvas.dispatchEvent(Object.assign(new Event(type), { clientX, clientY, button: 0 }));

  input.setView(player, { x: 372, y: 243 });

  return { input, pointer, canvas, box };
};

test("passing or landing on the click preserves the direction shown when pressed", () => {
  const { input, pointer } = mount();

  pointer("pointerdown", 542, 317);
  pointer("pointermove", 300, 200);

  const { shotAim } = input.sample({ x: 905, y: 540 });

  expect(shotAim!({ x: 913, y: 540 })).toBe(0);
  expect(input.sample(player).shotAim).toBeNull();

  pointer("pointerdown", 538, 309);

  expect(input.sample(player).shotAim!({ x: 900, y: 532 })).toBe(-Math.PI / 2);

  input.stop();
});

test("resizing remaps the resting cursor and a distant click stays on its world point after movement", () => {
  const { input, pointer, canvas, box } = mount();

  pointer("pointermove", 640, 578);

  box.width = box.height = 1188;
  Object.assign(canvas, viewport(world, box.width / box.height));
  input.updateMouse();

  expect(input.mouse).toEqual({ x: 420, y: 372 });

  const { follow } = createCamera();
  const offset = follow(world, canvas, player, input.mouse, 0, false);
  input.setView(player, offset);

  pointer("pointerdown", 640, 578);
  input.setView(player, { x: 520, y: 155 });

  const { shotAim } = input.sample(player);

  expect(shotAim!({ x: 908, y: 540 })).toBeCloseTo(Math.atan2(-24, 16), 8);
  expect(follow(world, canvas, player, input.mouse, 32, false)).toEqual(offset);

  input.stop();
});
