import { createCover } from "./cover";
import { office } from "./office";
import type { Level } from "./protocol";

const prepare = (world: Level) => {
  const room = office(world);
  const cover = createCover(world, room.lighting);
  return { level: world.level, room, cover };
};

let pending: ReturnType<typeof prepare> | undefined;

export const takeScene = (world: Level) => {
  const scene = pending;
  pending = undefined;
  if (scene?.level === world.level) return scene;

  scene?.room.stop();
  return prepare(world);
};

type Hook = { el: HTMLElement; timer: number };

export const ArenaPreload = {
  mounted(this: Hook) {
    this.timer = window.setTimeout(() => {
      pending?.room.stop();
      pending = prepare(JSON.parse(this.el.dataset.world!));
    }, 200);
  },

  destroyed(this: Hook) {
    clearTimeout(this.timer);
    const scene = pending;
    if (!scene) return;

    window.setTimeout(() => {
      if (pending !== scene) return;
      scene.room.stop();
      pending = undefined;
    }, 5000);
  },
};
