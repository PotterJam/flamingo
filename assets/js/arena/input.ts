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

const AIM_MS = 200;

export const trackInput = (canvas: HTMLCanvasElement, menu: HTMLDialogElement) => {
  const held = new Set<string>();
  const mouse = { x: 0, y: 0 };
  let camera: Position = { x: 0, y: 0 };
  let displayed: Position | null = null;

  let pointer: PointerEvent | null = null;
  let shotAim: ((from: Position) => number) | null = null;
  let reloading = false;
  let throwing = false;
  let gripped: number | null = null;
  let releasing = false;
  let tossing = false;
  let dashing = false;
  let shift = false;
  let wheel = 0;
  let mode: "playing" | "following" | "free" = "playing";
  let selected: string | undefined;

  const onClick = (event: MouseEvent) => {
    if (mode === "playing" || !(event.target instanceof HTMLButtonElement)) return;
    if (event.target.disabled || !event.target.dataset.watch) return;

    selected = event.target.dataset.watch;
    if (event.detail) event.target.blur();
    mode = "following";
  };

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
    if (event.type === "keydown" && !event.repeat) {
      if (mode !== "playing" && event.code in KEYS) mode = "free";
      if (event.code === "Space" && (event.target === window || event.target === document.body)) {
        event.preventDefault();
        if (mode === "playing") dashing = true;
        else mode = "following";
      }
    }

    if (event.code === "KeyF" && event.type === "keydown" && !event.repeat) {
      throwing = true;
      gripped = performance.now();
    }
    if (event.code === "KeyF" && event.type === "keyup") {
      releasing = gripped !== null;
      gripped = null;
    }
    if (event.code === "KeyQ" && event.type === "keydown" && !event.repeat) tossing = true;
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
    gripped = null;
    releasing = false;
    tossing = false;
    dashing = false;
    shotAim = null;
    reloading = false;
  };

  const reset = () => {
    onBlur();
    mode = "playing";
    selected = undefined;
  };

  window.addEventListener("keydown", onKey);
  window.addEventListener("keyup", onKey);
  window.addEventListener("click", onClick);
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

  const spectator = (active: boolean) => {
    if (!active) mode = "playing";
    else if (mode === "playing") mode = "following";

    const controls = { wheel, selected, move: mode === "free" ? movement() : null };
    wheel = 0;
    selected = undefined;
    return controls;
  };

  const sample = (player: Position) => {
    const actions = { reload: reloading, throw: throwing, release: releasing, toss: tossing, dash: dashing };
    const sampled = { ...movement(), aim: aimFrom(player), shotAim, ...actions };
    throwing = false;
    releasing = false;
    tossing = false;
    dashing = false;
    shotAim = null;
    reloading = false;
    return sampled;
  };

  const stop = () => {
    window.removeEventListener("keydown", onKey);
    window.removeEventListener("keyup", onKey);
    window.removeEventListener("click", onClick);
    menu.removeEventListener("focusin", onBlur);
    window.removeEventListener("wheel", onWheel);
    canvas.removeEventListener("pointermove", onPointer);
    canvas.removeEventListener("pointerdown", onPointer);
    window.removeEventListener("blur", onBlur);
  };

  const aiming = () => gripped !== null && performance.now() - gripped >= AIM_MS;

  return { mouse, setView, aimFrom, sample, spectator, updateMouse, peeking: () => shift, aiming, reset, stop };
};
