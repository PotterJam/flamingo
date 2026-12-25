import { afterEach, expect, spyOn, test } from "bun:test";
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
  const menu = Object.assign(new EventTarget(), { open: false });
  const input = trackInput(canvas as HTMLCanvasElement, menu as HTMLDialogElement);

  const pointer = (type: string, clientX: number, clientY: number) =>
    canvas.dispatchEvent(Object.assign(new Event(type), { clientX, clientY, button: 0 }));

  input.setView(player, { x: 372, y: 243 });

  return { input, pointer, canvas, box, menu };
};

test("opening the menu clears held inputs and leaves arrow keys to the volume slider", () => {
  const { input, menu } = mount();
  const press = (code: string) => window.dispatchEvent(Object.assign(new Event("keydown", { cancelable: true }), { code }));

  press("KeyW");
  press("KeyR");
  menu.open = true;
  menu.dispatchEvent(new Event("focusin"));
  expect(press("ArrowRight")).toBe(true);
  menu.open = false;

  expect(input.sample(player)).toMatchObject({ x: 0, y: 0, reload: false });
  press("ArrowRight");
  expect(input.sample(player).x).toBe(1);
  input.stop();
});

test("only fresh movement breaks follow, release stays free and Space resumes following", () => {
  const { input } = mount();
  const key = (type: string, code: string, repeat = false) =>
    window.dispatchEvent(Object.assign(new Event(type), { code, repeat }));

  key("keydown", "KeyW");
  expect(input.spectator(true).move).toBeNull();
  key("keydown", "KeyW", true);
  expect(input.spectator(true).move).toBeNull();
  key("keyup", "KeyW");

  key("keydown", "KeyD");
  expect(input.spectator(true).move).toEqual({ x: 1, y: 0 });
  key("keyup", "KeyD");
  expect(input.spectator(true).move).toEqual({ x: 0, y: 0 });
  key("keydown", "Space");
  expect(input.spectator(true).move).toBeNull();

  key("keydown", "ArrowLeft");
  expect(input.spectator(true).move).toEqual({ x: -1, y: 0 });
  input.spectator(false);
  expect(input.spectator(true).move).toBeNull();
  input.stop();
});

test("blur preserves free camera but a round reset follows even without a living frame", () => {
  const { input } = mount();
  input.spectator(true);
  window.dispatchEvent(Object.assign(new Event("keydown"), { code: "KeyD" }));
  window.dispatchEvent(new Event("blur"));
  expect(input.spectator(true).move).toEqual({ x: 0, y: 0 });

  input.reset();
  expect(input.spectator(true).move).toBeNull();
  input.stop();
});

test("Space dashes once per press while playing and leaves the spectator camera alone", () => {
  const { input } = mount();
  const press = (repeat: boolean) => window.dispatchEvent(Object.assign(new Event("keydown"), { code: "Space", repeat }));

  press(false);
  expect(input.sample(player).dash).toBe(true);
  press(true);
  expect(input.sample(player).dash).toBe(false);

  input.spectator(true);
  press(false);
  expect(input.sample(player).dash).toBe(false);
  input.stop();
});

test("F throws once per press even when held", () => {
  const { input } = mount();
  const press = (repeat: boolean) => window.dispatchEvent(Object.assign(new Event("keydown"), { code: "KeyF", repeat }));
  press(false);
  expect(input.sample(player).throw).toBe(true);
  expect(input.sample(player).throw).toBe(false);
  press(true);
  expect(input.sample(player).throw).toBe(false);
  input.stop();
});

test("F aims after a deliberate hold and releases once, unless the menu interrupted it", () => {
  const { input, menu } = mount();
  const clock = spyOn(performance, "now").mockReturnValue(1000);
  const key = (type: string, repeat = false) =>
    window.dispatchEvent(Object.assign(new Event(type), { code: "KeyF", repeat }));

  key("keydown");
  clock.mockReturnValue(1199);
  expect(input.aiming()).toBe(false);
  clock.mockReturnValue(1200);
  key("keydown", true);
  expect(input.aiming()).toBe(true);
  expect(input.sample(player).release).toBe(false);
  key("keyup");
  expect(input.aiming()).toBe(false);
  expect(input.sample(player).release).toBe(true);
  expect(input.sample(player).release).toBe(false);

  key("keydown");
  menu.dispatchEvent(new Event("focusin"));
  key("keydown", true);
  clock.mockReturnValue(2000);
  expect(input.aiming()).toBe(false);
  key("keyup");
  expect(input.sample(player).release).toBe(false);
  clock.mockRestore();
  input.stop();
});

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
  canvas.width = canvas.height = 2376;
  const view = viewport(world, box.width / box.height);
  input.updateMouse(view);

  expect(input.mouse).toEqual({ x: 420, y: 372 });

  const { follow } = createCamera();
  const offset = follow(world, view, player, input.mouse, 0, false);
  input.setView(player, offset);

  pointer("pointerdown", 640, 578);
  input.setView(player, { x: 520, y: 155 });

  const { shotAim } = input.sample(player);

  expect(shotAim!({ x: 908, y: 540 })).toBeCloseTo(Math.atan2(-24, 16), 8);
  expect(follow(world, view, player, input.mouse, 32, false)).toEqual(offset);

  input.stop();
});
