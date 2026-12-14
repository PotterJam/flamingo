import type { Position } from "./rules";
import type { World } from "./protocol";

const KEYS: Record<string, [number, number]> = {
  KeyW: [0, -1],
  ArrowUp: [0, -1],
  KeyS: [0, 1],
  ArrowDown: [0, 1],
  KeyA: [-1, 0],
  ArrowLeft: [-1, 0],
  KeyD: [1, 0],
  ArrowRight: [1, 0],
};

export const trackInput = (canvas: HTMLCanvasElement, menu: HTMLDialogElement) => {
  const held = new Set<string>();
  const mouse = { x: 0, y: 0 };
  let camera: Position = { x: 0, y: 0 };
  let displayed: Position | null = null;

  let pointer: PointerEvent | null = null;
  let shotAim: ((from: Position) => number) | null = null;
  let reloading = false;
  let throwing = false;
  let shift = false;
  let wheel = 0;

  const onWheel = (event: WheelEvent) => {
    if (menu.open || event.ctrlKey) return;
    event.preventDefault();
    wheel += event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? canvas.clientHeight : 1);
  };

  const onKey = (event: KeyboardEvent) => {
    if (menu.open) return;
    if (event.code === "Escape" && event.type === "keydown" && !event.repeat) {
      event.preventDefault();
      menu.showModal();
      return;
    }

    shift = event.shiftKey;
    if (event.code === "KeyF" && event.type === "keydown" && !event.repeat) throwing = true;
    if (event.code === "KeyR" && event.type === "keydown") reloading = true;
    if (!(event.code in KEYS)) return;
    event.preventDefault();
    if (event.type === "keydown") held.add(event.code);
    else held.delete(event.code);
  };

  let view: World["view"] = canvas;

  const updateMouse = (size = view) => {
    view = size;
    const box = canvas.getBoundingClientRect();
    mouse.x = pointer ? ((pointer.clientX - box.left) / box.width) * view.width : view.width / 2;
    mouse.y = pointer ? ((pointer.clientY - box.top) / box.height) * view.height : view.height / 2;
  };

  const onPointer = (event: PointerEvent) => {
    pointer = event;
    updateMouse();
    if (event.type !== "pointerdown" || event.button !== 0 || !displayed) return;
    const x = mouse.x + camera.x;
    const y = mouse.y + camera.y;
    const dx = x - displayed.x;
    const dy = y - displayed.y;
    shotAim = (from) => {
      const remainingX = x - from.x;
      const remainingY = y - from.y;
      return dx * remainingX + dy * remainingY <= 0 ? Math.atan2(dy, dx) : Math.atan2(remainingY, remainingX);
    };
  };

  const onBlur = () => {
    held.clear();
    wheel = 0;
    shift = false;
    throwing = false;
    shotAim = null;
    reloading = false;
  };

  window.addEventListener("keydown", onKey);
  window.addEventListener("keyup", onKey);
  menu.addEventListener("focusin", onBlur);
  window.addEventListener("wheel", onWheel, { passive: false });
  canvas.addEventListener("pointermove", onPointer);
  canvas.addEventListener("pointerdown", onPointer);
  window.addEventListener("blur", onBlur);

  const aimFrom = (player: Position) =>
    Math.atan2(mouse.y + camera.y - player.y, mouse.x + camera.x - player.x);

  const setView = (player: Position, offset: Position) => {
    displayed = player;
    camera = offset;
  };

  const movement = () => {
    let x = 0;
    let y = 0;
    held.forEach((code) => {
      x += KEYS[code][0];
      y += KEYS[code][1];
    });
    return { x: Math.sign(x), y: Math.sign(y) };
  };

  const scroll = () => {
    const delta = wheel;
    wheel = 0;
    return delta;
  };

  const sample = (player: Position) => {
    const sampled = { ...movement(), aim: aimFrom(player), shotAim, reload: reloading, throw: throwing };
    throwing = false;
    shotAim = null;
    reloading = false;
    return sampled;
  };

  const stop = () => {
    window.removeEventListener("keydown", onKey);
    window.removeEventListener("keyup", onKey);
    menu.removeEventListener("focusin", onBlur);
    window.removeEventListener("wheel", onWheel);
    canvas.removeEventListener("pointermove", onPointer);
    canvas.removeEventListener("pointerdown", onPointer);
    window.removeEventListener("blur", onBlur);
  };

  return { mouse, setView, aimFrom, sample, movement, scroll, updateMouse, peeking: () => shift, reset: onBlur, stop };
};
