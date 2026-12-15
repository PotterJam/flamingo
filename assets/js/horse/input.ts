const LEFT = new Set(["KeyA", "ArrowLeft"]);
const RIGHT = new Set(["KeyD", "ArrowRight"]);
const JUMP = new Set(["KeyW", "ArrowUp", "Space"]);

export const trackInput = () => {
  const held = new Set<string>();
  let pressed = false;

  const press = (code: string) => {
    if (JUMP.has(code)) pressed = true;
    held.add(code);
  };
  const release = (code: string) => held.delete(code);

  const onKey = (event: KeyboardEvent) => {
    const { code } = event;
    if (!LEFT.has(code) && !RIGHT.has(code) && !JUMP.has(code)) return;
    event.preventDefault();
    if (event.type === "keyup") return release(code);
    if (!event.repeat) press(code);
  };

  const onBlur = () => {
    held.clear();
    pressed = false;
  };

  window.addEventListener("keydown", onKey);
  window.addEventListener("keyup", onKey);
  window.addEventListener("blur", onBlur);

  const any = (keys: Set<string>) => [...keys].some((code) => held.has(code));

  const sample = () => {
    const sampled = { x: Number(any(RIGHT)) - Number(any(LEFT)), jump: any(JUMP), jump_pressed: pressed };
    pressed = false;
    return sampled;
  };

  const stop = () => {
    window.removeEventListener("keydown", onKey);
    window.removeEventListener("keyup", onKey);
    window.removeEventListener("blur", onBlur);
  };

  return { sample, stop, press, release };
};
