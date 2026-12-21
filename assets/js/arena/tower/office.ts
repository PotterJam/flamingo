import type { Model } from "./mesh";
import bistro from "./models/bistro";
import { parts } from "./parts";

const ink = 0x2c2940;
const steel = 0x78859a;
const chrome = 0xc4d3dc;
const ivory = 0xffecd1;
const brass = 0xe4a45a;
const walnut = 0x884638;
const enamel = 0xe85c43;

function cup(m: Model, x: number, y: number, z: number) {
  m.oval(x, y, z + 0.5, 11, 11, 1, 0xd6af88, 1);
  m.box(x + 4, y, z + 4, 3, 3, 2, ivory, 0.6);
  m.oval(x, y, z + 3.5, 8, 8, 5, ivory);
  m.oval(x, y, z + 6.15, 6, 6, 0, 0x592834);
}

function terminal(m: Model, w: number, h: number, damage: number) {
  const y = 4 - h / 4;
  const broken = damage > 0.5;
  m.box(0, y, 24, 25, 12, 8, steel, 1);
  m.box(0, y, 30, w - 27, h - 10, 8, 0x434455, 2);
  m.box(0, y, 34, w - 31, h - 14, 1, 0x16353c, 0.4);
  m.part("screen", () => {
    m.box(0, y, 34.6, w - 34, h - 17, 0.6, broken ? ink : 0x82fbb6, 0.25, 0, broken ? 0 : 1);
  }, broken ? undefined : { at: [0, 0, 52], color: [.19, 1, .68], radius: 91, power: .91 });
  if (damage > 0) {
    m.tri([-10, y - 5, 35], [-3, y, 35], [-12, y + 3, 35], 0x274549);
    m.tri([-5, y, 35.1], [9, y + 4, 35.1], [-4, y - 2, 35.1], 0x569981);
  } else {
    m.box(-6, y - 2, 35, 10, 1, 0.2, 0xc7ffdb, 0, 0, 1);
    m.box(-10, y + 1, 35, 2, 1, 0.2, 0x409b79, 0, 0, 1);
  }
  m.box(0, 8, 21, 29, 8, 2, ink, 0.8);
  for (const row of [6, 8, 10]) m.box(0, row, 22, row === 10 ? 13 : 25, 1.3, 0.7, chrome);
  m.box(20, 7, 21.5, 5, 7, 3, 0x5d6271, 1.4);
}

function roundTable(m: Model, name: string, w: number, h: number, damaged: boolean) {
  if (name === "bistro") {
    parts(m, bistro);
  } else {
    m.oval(0, 0, 1, 30, 30, 2, ink, 0.8);
    m.oval(0, 0, 9, 9, 9, 16, walnut);
    m.oval(0, 0, 17, w, h, 4, walnut, 1);
    m.oval(0, 0, 19, w - 2, h - 2, 2, name === "lunch-table" ? 0xedd3b9 : 0xd38852, 0.8);
  }

  if (name === "chess-table") {
    m.box(0, 0, 21, 36, 36, 2, 0x563435, 0.8);
    m.box(0, 0, 22, 32, 32, 0.4, 0x456063);
    for (let x = -14; x <= 14; x += 4) {
      for (let y = -14; y <= 14; y += 4) {
        if ((x + y) % 8 === 0) m.box(x, y, 22.3, 4, 4, 0, 0xf5c684);
      }
    }
    for (const side of [-1, 1]) {
      if (damaged && side === 1) continue;
      for (const [x, y] of [[-14, 14], [-6, 10], [2, 14], [6, 6], [10, 10], [14, 14]]) {
        m.box(x * side, y * side, 24, 3.5, 3.5, x === 2 ? 6 : 4, side === 1 ? ivory : ink, 1.2, 0.4);
      }
    }
  } else if (name === "lunch-table") {
    m.oval(-5, 2, 21, 32, 32, 2, ivory, 0.9);
    m.oval(-5, 2, 22, 26, 26, 2, 0x557134);
    for (const [x, y, color] of [[-10, 6, brass], [-5, -4, 0xa4bc44], [-11, -2, enamel], [1, 2, enamel], [-3, 8, ivory]]) {
      m.oval(x, y, 23, 7, 6, 3, color, 1);
    }
    for (const x of [15, 19]) m.box(x, 6, 20.6, 1.4, 18, 1.2, ink);
    if (!damaged) m.oval(13, -11, 25, 10, 10, 10, 0xff952d, 1);
  } else {
    if (name === "coffee-table") {
      m.box(-14, -6, 21, 14, 20, 2, ink, 0.5, 0.38);
      m.box(-14, -6, 22, 13, 19, 1, enamel, 0, 0.38);
      m.box(-16, 0, 22.6, 10, 2, 0.3, ivory, 0, 0.38);
      cup(m, 18, 3, 20);
    }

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
}

function desk(m: Model, name: string, w: number, h: number, damage: number) {
  const pale = name === "hotdesk" || name === "conference-hub" || name === "workstation";
  for (const side of [-1, 1]) m.box(side * (w / 2 - 6), 0, 8, 5, h - 5, 16, pale ? steel : walnut, 1);
  m.box(0, 0, 16, w - 1, h - 1, 3, pale ? steel : walnut);
  m.box(0, 0, 18.5, w, h, 3, pale ? 0xe1d4bf : 0xd89358, 1.3);
  if (damage > 0) {
    m.tri([-w / 2, 9, 20.2], [-18, 3, 20.2], [-w / 2, 4, 20.2], walnut);
    if (damage > 0.5) m.tri([-26, 6, 20.3], [-15, h / 2 - 1, 20.3], [-23, 5, 20.3], ink);
  }
  switch (name) {
    case "desk":
    case "workstation":
    case "studio":
      terminal(m, w, h, damage);
      if (!damage) m.box(-22, 6, 20.6, 8, 7, 1.2, 0xff9174, 0, -0.16);
      cup(m, w / 2 - 7, -6, 20);
      if (name === "studio") m.box(-23, -6, 21, 10, 14, 2, ivory, 0.6, -0.15);
      break;
    case "hotdesk":
      m.box(0, 0, 20.4, 24, 9, 1, steel, 0.4);
      m.box(0, 0, 21, 22, 7, 0.5, ink);
      for (const x of [-6, 6]) m.oval(x, 0, 21.3, 5, 5, 0.3, 0x575263);
      break;
    case "conference-hub":
      m.oval(-3, 0, 22, 27, 27, 4, ink, 1);
      m.oval(-3, 0, 24, 24, 24, 1, 0x74ffdf, 0, 0, damage ? 0 : 0.8);
      m.oval(-3, 0, 25, 22, 22, 2, 0x434555, 0.7);
      m.oval(-3, 0, 26, 6, 6, 2, chrome, 0.6);
      m.box(20, 0, 21, 9, 17, 2, ink, 0.8);
      m.box(20, -1, 22, 7, 12, 0.5, 0x416993);
      break;
    case "drafting-table":
      m.box(-6, 0, 20.3, 38, 26, 0.6, 0x346697);
      for (const y of [-9, 5]) m.box(-7, y, 20.7, 29, 0.7, 0.3, chrome);
      for (const x of [-21, -8, 7]) m.box(x, -2, 20.7, 0.7, 14, 0.3, chrome);
      m.box(-5, 12, 21, 36, 3, 0.8, chrome);
      m.tri([-4, 10, 21.5], [11, -2, 21.5], [11, 10, 21.5], brass);
      m.tri([3, 8, 21.6], [9, 3, 21.6], [9, 8, 21.6], 0x346697);
      if (damage < 0.5) {
        m.oval(21, -7, 24, 10, 10, 8, walnut);
        for (const x of [18, 21, 24]) m.box(x, -7, 29, 2, 2, x - 14, x === 21 ? enamel : brass);
      }
      break;
    case "coffee-station":
      m.box(0, 0, 20.5, 55, 29, 1, 0x513036);
      for (const y of [-7, 7]) {
        cup(m, -20, y, 21);
        if (!damage) cup(m, -6, y, 21);
        for (const x of [8, 21]) {
          if (damage > 0.5 && x === 21) continue;
          m.box(x, y, 24, 11, 12, 6, x === 8 ? 0x56897c : enamel, 1);
          m.box(x, y, 27, 7, 2, 0.4, brass);
        }
      }
  }
}

export function office(m: Model, name: string, w: number, h: number, damage: number) {
  switch (name) {
    case "desk":
    case "workstation":
    case "studio":
    case "hotdesk":
    case "conference-hub":
    case "drafting-table":
    case "coffee-station":
      return desk(m, name, w, h, damage);
    case "coffee-table":
    case "bistro":
    case "chess-table":
    case "lunch-table":
      return roundTable(m, name, w, h, damage > 0);
    case "display":
    case "display-off": {
      const on = name === "display";
      m.box(0, -3, 15, w / 2, 8, 30, steel, 1);
      m.box(0, 1, 20, w, h - 3, 28, ink, 1.5);
      m.box(0, 3, 34, w - 6, 4, 1, on ? 0x9bdeff : 0x45475a, 0, 0, on ? 1 : 0);
      m.box(w / 2 - 6, 5.5, 34, 2, 1, 0.6, on ? 0x71efc8 : enamel, 0, 0, 1);
      break;
    }
    case "toilet":
      m.oval(0, 5, 6, 20, 28, 12, chrome, 2);
      m.oval(0, 5, 13, 29, 33, 7, ivory, 2);
      m.oval(0, 5, 16.5, 21, 23, 1, 0x839aaa);
      m.oval(0, 6, 17, 17, 18, 0.5, 0x84bfd4);
      m.box(0, -16, 12, w - 2, 11, 24, chrome, 1);
      if (!damage) {
        m.box(0, -16, 25, w, 12, 3, ivory, 1.3);
        m.oval(0, -16, 26.6, 10, 4, 0.6, steel);
      } else m.box(0, -16, 24, 25, 7, 1, 0x445467);
      break;
    case "basin":
      m.box(0, -3, 10, w - 6, h - 8, 20, steel, 2);
      m.box(0, 0, 21, w, h, 5, 0xe7cfbb, 2);
      m.oval(-3, 2, 24, 46, 24, 3, ivory, 1.4);
      m.oval(-3, 2, 25.5, 40, 19, 0.5, chrome);
      m.oval(-3, 3, 26, 5, 5, 1, ink);
      m.oval(-3, -13, 27, 7, 7, 8, steel, 1);
      if (!damage) {
        m.box(-3, -8, 32, 4, 16, 3, chrome, 1);
        m.oval(23, -10, 27, 8, 8, 8, 0x54a28b, 1);
        m.box(21, -10, 32, 6, 2, 2, brass);
      }
      break;
    case "espresso":
      m.box(0, 0, 7, w - 3, h, 14, ink, 2);
      m.box(0, 11, 15, 29, 18, 2, chrome, 0.8);
      for (let y = 6; y <= 18; y += 3) m.box(0, y, 16, 25, 1.3, 0.4, steel);
      m.box(0, -8, 21, w, 26, 20, 0xd4b99a, 3);
      m.oval(-7, -10, 32, 16, 16, 5, steel, 1);
      m.oval(-7, -10, 34.5, 13, 13, 1, 0x513431);
      for (const x of [6, 12]) m.oval(x, 0, 31, 4, 4, 2, x === 6 ? enamel : ink, 0.7);
      if (!damage) cup(m, 0, 12, 16);
      break;
    case "copier":
      m.box(0, 0, 12, w - 4, h - 2, 24, steel, 1);
      m.box(0, 0, 23, w - 2, h, 4, ink, 1);
      m.box(0, -3, 27, w, h - 6, 6, 0xd5cbbe, 1.5);
      m.box(0, -6, 30, 19, 24, 2, 0x48495c);
      m.box(-10, -6, 32, 6, 26, 5, chrome, 1);
      if (damage < 0.5) m.box(0, -6, 32, 14, 20, 2, ivory, 0.5, damage ? 0.35 : 0);
      m.box(7, 13, 29, 19, 10, 4, ink, 1);
      m.box(5, 13, 31, 10, 6, 0.5, damage ? steel : 0x64d5ff, 0, 0, damage ? 0 : 1);
      m.oval(13, 13, 31, 3, 3, 1, enamel);
      break;
    case "bookcase": {
      m.box(0, 0, 15, w, h, 30, walnut, 1);
      m.box(0, 0, 30, w - 4, h - 4, 1, 0x472638);
      const covers = [enamel, brass, 0x637285, 0x41847a, ivory, walnut];
      for (let i = 0; i < 16; i++) {
        if (damage && i >= 3 && i < 3 + damage * 10) continue;
        const x = (i - 7.5) * 5;
        const z = 34 - (i % 3);
        m.box(x, 0, z - 2, 4.7, 18 - (i % 4), 4, covers[i % covers.length], 0.6);
        if (i % 3 !== 1) m.box(x, 5, z, 4, 1, 0.3, brass);
      }
      break;
    }
    case "aquarium":
      m.box(0, 0, 16, w, h, 32, 0x244667, 1);
      m.part("water", () => {
        m.box(0, 0, 32, w - 4, h - 4, 1, 0x2289a0, 0, 0, 0.5);
      }, { at: [0, 0, 52], color: [.19, 1, .68], radius: 110, power: .67 });
      for (const [x, y] of [[-30, -3], [-22, 4], [-18, -5]]) {
        m.oval(x, y, 33, 13, 10, 2, 0x276373);
        m.oval(x, y, 34, 8, 6, 2, 0xdf6b71, 0.8);
      }
      for (const [x, y] of [[-6, 2], [2, -6], [10, 6], [19, -2], [29, 5]]) {
        if (damage && x > 30 - damage * 50) continue;
        m.oval(x, y, 33, 7, 3, 1, 0xffbe49, 0, -0.3, 0.6);
        m.tri([x - 6, y, 33], [x - 2, y + 1, 33], [x - 5, y + 4, 33], enamel);
      }
      m.box(17, -11, 33, 35, 1, 0.5, 0x94faff, 0, 0, 1);
  }
}
