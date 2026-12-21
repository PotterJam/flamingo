import type { World } from "../protocol";
import { surface, type Model } from "./mesh";

const floors: Record<string, number> = {
  carpet: 0x605985, cedar: 0x955452, stone: 0x63678b, lagoon: 0x40738a, oat: 0x907992, tile: 0x92a5bc,
};

export const slab = (m: Model, world: World) => {
  const { width, height } = world;
  for (let index = world.floors.length - 1; index >= 0; index--) {
    const { texture, points } = world.floors[index];
    const z = index * .01;
    const finish = texture === "cedar" ? surface.timber : texture === "stone" || texture === "tile" ? surface.tile : surface.carpet;
    for (let i = 2; i < points.length; i++) {
      m.tri([...points[0], z], [...points[i - 1], z], [...points[i], z], floors[texture], finish);
    }
  }
  m.box(width / 2, height / 2, -80, width, height, 2, 0, 0, 0, surface.city);
};

export const partition = (m: Model, name: string, w: number, h: number, damage: number) => {
  if (name === "glass") {
    m.box(0, 0, 21, w, h, 42, 0x318eb5, .75, 0, .7);
    m.box(0, -1, 42, w, 1, .5, 0xafffff, 0, 0, 1);
    m.box(0, 0, 43, 2, h, .5, 0x5cdef6, 0, -.55, 1);
    return;
  }

  const concrete = name === "concrete";
  m.box(0, 0, 21, w + .3, h, 42, concrete ? 0x27283e : 0x493443);
  for (const side of [-1, 1]) {
    m.box(0, side * (h / 2 - 1.4), 42, w, 2, 2, concrete ? 0x565676 : 0xa76c51, .5);
  }
  if (!damage) return;
  m.box(2, -1, 43, 12, h - 3, 1, 0xe4a173, 0, .22);
  for (let i = -1; i <= 1; i++) m.box(i * 3, i, 44, 2, h, 1, 0x200e26, 0, -.4 + i * .2);
};

export const decor = (m: Model, name: string, w: number, h: number) => {
  if (name === "bay-window") {
    m.box(0, 0, 44, w, h, 3, 0x263458, 1, 0, .6);
    for (const y of [-12, 11]) {
      m.box(0, y, 47, w, 6, 4, 0x141632, 1);
      m.box(0, y + 1, 49, w, 1.4, 1, y > 0 ? 0xff90cd : 0x80cdff, 0, 0, .9);
    }
    m.box(0, 0, 47, w, 15, 1, 0, 0, 0, surface.city);
    m.box(-w / 2 + 2, 0, 48, 5, h, 5, 0x536084, 1);
  } else if (name === "sconce") {
    m.box(0, 0, 45, w, h, 4, 0xcb8952, 1);
    m.box(0, 1, 48, w - 6, h - 5, 2, 0xffeb97, 0, 0, 1);
  } else if (name === "terraces") {
    for (const radius of [192, 312, 432]) {
      for (let i = 0; i < 32; i++) {
        const t = (i + .5) * Math.PI / 64;
        m.box(-300 + radius * Math.sin(t), 277 - radius * Math.cos(t), 2, radius * .051, 10, 3, 0xffbc8a, 1, t);
      }
      m.box(-300 + radius, 319, 2, 10, 84, 3, 0xffbc8a, 1);
    }
  } else if (name === "elevators") {
    m.box(0, 0, 1, w, h, 1, 0x0b0a20);
    for (const x of [-172, 0, 172]) {
      for (const y of [65, 69, 73, 77]) m.box(x, y, 4, 144, 3, 4, 0x9292ac, .8);
      m.box(x, 72, 8, 2, 18, 2, 0x201930);
      m.box(x + 82, 72, 9, 5, 5, 3, 0xff9063, 0, 0, 1);
    }
  } else {
    const round = name === "round-weave";
    const shape = round ? m.oval : m.box;
    const blue = name === "tide" || name === "atrium";
    shape(0, 0, .6, w, h, .6, blue ? 0x28667f : 0x8d394b);
    shape(0, 0, 1, w - 10, h - 10, .4, 0xe5ae86);
    shape(0, 0, 1.3, w - 14, h - 14, .3, blue ? 0x439492 : 0xa44d58);
    if (!round) {
      for (const side of [-1, 1]) {
        m.oval(side * w * .25, 0, 1.6, w * .42, h * .72, .2, side > 0 ? 0xda7656 : 0x3a546b);
      }
    }
  }
};
