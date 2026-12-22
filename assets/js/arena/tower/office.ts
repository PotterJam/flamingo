import type { Model } from "./mesh";

const ink = 0x2c2940;
const steel = 0x78859a;
const ivory = 0xffecd1;
const brass = 0xe4a45a;
const enamel = 0xe85c43;

function cup(m: Model, x: number, y: number, z: number) {
  m.oval(x, y, z + 0.5, 11, 11, 1, 0xd6af88, 1);
  m.box(x + 4, y, z + 4, 3, 3, 2, ivory, 0.6);
  m.oval(x, y, z + 3.5, 8, 8, 5, ivory);
  m.oval(x, y, z + 6.15, 6, 6, 0, 0x592834);
}

export function tableLamp(m: Model, damaged: boolean) {
  m.oval(0, 0, 21, 12, 12, 2, 0x653831, 0.8);
  m.oval(0, 0, 26, 3, 3, 8, brass);
  if (damaged) return;
  m.part("cup", () => cup(m, -8, 17, 20));
  m.part("shade", () => {
    m.oval(0, 0, 29, 23, 23, 2, 0xa45128, 0.7);
    m.oval(0, 0, 31, 20, 20, 4, 0xffb743, 1.8, 0, 1);
    m.oval(0, 0, 33, 15, 15, 3, 0xffef9c, 1.4, 0, 1);
    m.oval(0, 0, 34.5, 4, 4, 1, brass, 0.4);
  }, { at: [0, 0, 52], color: [1, .55, .21], radius: 132, power: 1.28 });
}

export function display(m: Model, name: string, w: number, h: number) {
  const on = name === "display";
  m.box(0, -3, 15, w / 2, 8, 30, steel, 1);
  m.box(0, 1, 20, w, h - 3, 28, ink, 1.5);
  m.box(0, 3, 34, w - 6, 4, 1, on ? 0x9bdeff : 0x45475a, 0, 0, on ? 1 : 0);
  m.box(w / 2 - 6, 5.5, 34, 2, 1, 0.6, on ? 0x71efc8 : enamel, 0, 0, 1);
}
