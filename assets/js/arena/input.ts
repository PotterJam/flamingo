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

export const trackInput = (canvas: HTMLCanvasElement, menu: HTMLDialogElement) => {
  const held = new Set<string>();
  const mouse = { x: 0, y: 0 };
  let camera: Position = { x: 0, y: 0 };
  let displayed: Position | null = null;

  let pointer: PointerEvent | null = null;
  let shotAim: ((from: Position) => number) | null = null;
  let reloading = false;
  let shift = false;

  const onKey = (event: KeyboardEvent) => {
    if (menu.open) return;
    if (event.code === "Escape" && event.type === "keydown" && !event.repeat) {
      event.preventDefault();
      menu.showModal();
      return;
    }

    shift = event.shiftKey;
    if (event.code === "KeyR" && event.type === "keydown") reloading = true;
    if (!(event.code in KEYS)) return;
    event.preventDefault();
    if (event.type === "keydown") held.add(event.code);
    else held.delete(event.code);
  };

  const updateMouse = () => {
    const box = canvas.getBoundingClientRect();
    mouse.x = pointer ? ((pointer.clientX - box.left) / box.width) * canvas.width : canvas.width / 2;
    mouse.y = pointer ? ((pointer.clientY - box.top) / box.height) * canvas.height : canvas.height / 2;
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
    shift = false;
    shotAim = null;
    reloading = false;
  };

  window.addEventListener("keydown", onKey);
  window.addEventListener("keyup", onKey);
  menu.addEventListener("focusin", onBlur);
  canvas.addEventListener("pointermove", onPointer);
  canvas.addEventListener("pointerdown", onPointer);
  window.addEventListener("blur", onBlur);

  const aimFrom = (player: Position) =>
    Math.atan2(mouse.y + camera.y - player.y, mouse.x + camera.x - player.x);

  const setView = (player: Position, offset: Position) => {
    displayed = player;
    camera = offset;
  };

  const sample = (player: Position) => {
    let x = 0;
    let y = 0;
    held.forEach((code) => {
      x += KEYS[code][0];
      y += KEYS[code][1];
    });
    const sampled = { x: Math.sign(x), y: Math.sign(y), aim: aimFrom(player), shotAim, reload: reloading };
    shotAim = null;
    reloading = false;
    return sampled;
  };

  const stop = () => {
    window.removeEventListener("keydown", onKey);
    window.removeEventListener("keyup", onKey);
    menu.removeEventListener("focusin", onBlur);
    canvas.removeEventListener("pointermove", onPointer);
    canvas.removeEventListener("pointerdown", onPointer);
    window.removeEventListener("blur", onBlur);
  };

  return { mouse, setView, aimFrom, sample, updateMouse, peeking: () => shift, stop };
};
