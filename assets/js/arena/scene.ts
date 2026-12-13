import { createCover } from "./cover";
import { office } from "./office";
import type { Level } from "./protocol";
import { createTextures } from "./textures";

const prepare = (world: Level) => {
  const art = createTextures();
  const room = office(world, art);
  const cover = createCover(world, room.lighting, art);
  return { level: world.level, room, cover, art };
};

export type Scene = ReturnType<typeof prepare>;
let pending: Scene | undefined;

export const takeScene = () => {
  const scene = pending;
  pending = undefined;
  return scene;
};

export const startScene = (world: Level, scene?: Scene) => {
  if (scene?.level !== world.level) {
    scene?.art.stop();
    scene = prepare(world);
  }

  scene.art.activate();
  return scene;
};

type Hook = { el: HTMLElement; stop: () => void };

export const ArenaPreload = {
  mounted(this: Hook) {
    takeScene()?.art.stop();
    let scene: Scene | undefined;
    const timer = window.setTimeout(() => {
      scene = prepare(JSON.parse(this.el.dataset.world!));
    }, 200);

    const handoff = (event: Event) => {
      const { kind, to } = (event as CustomEvent).detail;
      if (kind !== "redirect" || !new URL(to, location.href).pathname.endsWith("/arena")) return;
      pending = scene;
      scene = undefined;
    };
    window.addEventListener("phx:page-loading-start", handoff);

    this.stop = () => {
      clearTimeout(timer);
      window.removeEventListener("phx:page-loading-start", handoff);
      scene?.art.stop();
    };
  },

  destroyed(this: Hook) {
    this.stop();
  },
};
