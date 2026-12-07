import type { Position } from "./rules";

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

export const trackInput = (canvas: HTMLCanvasElement) => {
  const held = new Set<string>();
  const mouse = { x: 0, y: 0 };

  const onKey = (event: KeyboardEvent) => {
    if (!(event.code in KEYS)) return;
    event.preventDefault();
    if (event.type === "keydown") held.add(event.code);
    else held.delete(event.code);
  };

  const onPointer = (event: PointerEvent) => {
    const box = canvas.getBoundingClientRect();
    mouse.x = ((event.clientX - box.left) / box.width) * canvas.width;
    mouse.y = ((event.clientY - box.top) / box.height) * canvas.height;
  };

  let firing = false;

  const onButton = (event: PointerEvent) => {
    if (event.button === 0) firing = event.type === "pointerdown";
  };

  const onBlur = () => {
    held.clear();
    firing = false;
  };

  window.addEventListener("keydown", onKey);
  window.addEventListener("keyup", onKey);
  window.addEventListener("pointermove", onPointer);
  window.addEventListener("pointerdown", onButton);
  window.addEventListener("pointerup", onButton);
  window.addEventListener("blur", onBlur);

  const aimFrom = (player: Position) => Math.atan2(mouse.y - player.y, mouse.x - player.x);

  const sample = (player: Position) => {
    let x = 0;
    let y = 0;
    held.forEach((code) => {
      x += KEYS[code][0];
      y += KEYS[code][1];
    });
    return { x: Math.sign(x), y: Math.sign(y), aim: aimFrom(player), fire: firing };
  };

  const stop = () => {
    window.removeEventListener("keydown", onKey);
    window.removeEventListener("keyup", onKey);
    window.removeEventListener("pointermove", onPointer);
    window.removeEventListener("pointerdown", onButton);
    window.removeEventListener("pointerup", onButton);
    window.removeEventListener("blur", onBlur);
  };

  return { mouse, aimFrom, sample, stop };
};
