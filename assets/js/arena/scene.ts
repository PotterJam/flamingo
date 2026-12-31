import { createCover } from "./cover";
import { equipment } from "./equipment";
import { office } from "./office";
import type { Level } from "./protocol";
import { preloadSounds } from "./sound";
import { createTextures } from "./textures";

const prepare = (world: Level) => {
  const art = createTextures();
  const room = office(world, art);
  const cover = createCover(world, room.lighting, art);
  const fallbackGrenade = art.image("grenade.svg");
  const grenade = equipment(art, "grenade");
  const pistol = equipment(art, "pistol");
  const shotgun = equipment(art, "shotgun");
  const bat = equipment(art, "bat");
  const held = {
    pistol: equipment(art, "held"),
    shotgun: equipment(art, "shotgun-held"),
    bat: equipment(art, "bat-held"),
    fists: () => undefined,
  };
  const medkit = art.image("medkit.webp");
  const blast = art.image("blast.webp");
  return { level: world.level, room, cover, art, fallbackGrenade, grenade, pistol, shotgun, bat, held, medkit, blast };
};

export type Scene = ReturnType<typeof prepare>;
type LobbyScene = Scene & { sounds: ReturnType<typeof preloadSounds> };
let pending: LobbyScene | undefined;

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
    let scene: LobbyScene | undefined;
    const timer = window.setTimeout(() => {
      const level = prepare(JSON.parse(this.el.dataset.world!));
      scene = { ...level, sounds: preloadSounds(level.art) };
    }, 300);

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
