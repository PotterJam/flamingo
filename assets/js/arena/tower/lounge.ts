import type { Model } from "./mesh";

type Point = [number, number, number];

function foliage(m: Model, name: string, w: number) {
  const palm = name === "palm";
  const agave = name === "agave";
  const rubber = name === "rubber-tree";
  const pot = w * (palm ? 0.62 : 0.8);
  const rim = rubber || palm ? 0xffe5bf : 0xef9457;
  m.oval(0, 0, 6, pot, pot, 12, rim, 1);
  m.oval(0, 0, 12, pot - 4, pot - 4, 1, 0x613c40);
  m.oval(0, 0, 15, 4, 4, 6, 0xa87a45);

  const count = palm ? 7 : agave ? 13 : 10;
  for (let i = 0; i < count; i++) {
    const upper = i >= 7;
    const angle = i * (upper ? 2.4 : 0.9) + 0.14 * Math.sin(i * 4) - 0.32;
    const length = w * (upper ? 0.32 : 0.49) * (1 - 0.09 * (i % 3));
    const cos = Math.cos(angle) * length;
    const sin = Math.sin(angle) * length;
    const p = (r: number, side: number, z: number): Point => [
      r * cos - side * sin,
      r * sin + side * cos,
      z,
    ];
    if (palm) {
      const arch = (r: number) => 18 + 14 * Math.sin(r * 3) + (i % 3);
      for (let j = 0; j < 5; j++) {
        const r = j * 0.16;
        const a = p(r, r * r * 0.16, arch(r));
        const b = p(r + 0.16, (r + 0.16) ** 2 * 0.16, arch(r + 0.16));
        const span = 0.13 + 0.13 * Math.sin(r * 5);
        for (const side of [-1, 1]) {
          const tip = p(r + 0.32, r * r * 0.16 + side * span, arch(r + 0.32) - 4);
          const leaf = side < 0 ? 0xa4ca51 : 0x50a464;
          m.tri(a, b, tip, j === 0 ? 0x347958 : leaf);
          m.tri(a, p(r + 0.24, side * span, arch(r + 0.24) - 4), tip, 0x398457);
        }
      }
      continue;
    }

    const peak = (upper ? 31 : 23) + (i % 3);
    const root = p(0, 0, 18);
    const ridge = p(0.53, 0, peak);
    const tip = p(1, 0.06, peak - (agave ? 1 : 6));
    for (const side of [-1, 1]) {
      const edge = p(agave ? 0.36 : 0.45, side * (agave ? 0.17 : 0.31), peak - 3);
      const shade = agave ? 0x499b94 : rubber ? 0x23795c : 0x5b9f43;
      const light = agave ? 0xb9e596 : rubber ? 0x70bd58 : 0xc5d95b;
      const color = side === (i % 2 ? 1 : -1) ? light : shade;
      m.tri(root, edge, ridge, color);
      if (agave) {
        m.tri(edge, ridge, tip, color);
      } else {
        const shoulder = p(0.77, side * 0.22, peak - 3);
        m.tri(edge, shoulder, ridge, color);
        m.tri(shoulder, ridge, tip, name === "plant" && side > 0 ? 0xe8e779 : color);
      }
    }
    m.tri(root, ridge, p(0.53, 0.05, peak), 0xe4dd84);
  }
}

function tear(m: Model, x: number, y: number, z: number) {
  const a: Point = [x - 5, y + 3, z + 0.3];
  const b: Point = [x + 4, y - 4, z + 0.4];
  m.tri(a, b, [x - 3, y - 2, z + 0.3], 0x442d40);
  m.tri(a, b, [x + 3, y + 2, z + 0.3], 0x744243);
  m.tri(a, [x + 3, y + 2, z + 0.3], [x + 1, y + 4, z + 3], 0xcd895d);
  m.oval(x, y, z + 1, 5, 3, 3, 0xffdf9a, 0.8, -0.6);
}

export function lounge(m: Model, name: string, w: number, h: number, damage: number) {
  if (name === "chair") {
    m.oval(0, 0, 6, 13, 13, 12, 0x37364c, 1);
    m.box(0, -2, 13, w - 6, h - 8, 7, 0x7685a4, 2.6);
    m.box(0, 10, 20, 18, 7, 17, 0x505c7a, 2);
    m.box(0, 11.5, 28.5, 13, 1, 0.6, 0xbdd4df);
    for (const x of [-10, 10]) {
      m.box(x, 0, 17, 3.5, 10, 9, 0x424b66, 1);
    }
    return;
  }

  if (name === "pouf") {
    m.oval(0, 0, 8, w, h, 16, 0x9e493b, 2);
    m.oval(0, 0, 16, w - 2, h - 2, 9, 0xf58144, 4);
    for (let i = 0; i < 9; i++) {
      const r = i === 8 ? 0 : i % 2 ? 11 : 16;
      const x = r * Math.cos(i * Math.PI / 4);
      const y = r * Math.sin(i * Math.PI / 4);
      for (const side of [-1, 1]) {
        const a: Point = [x - 6, y + side * 6, 20.6];
        const b: Point = [x + 6, y - side * 6, 20.6];
        m.tri(a, b, [x, y + side * 2, 20.8], 0xaf4932);
        m.tri(a, b, [x, y - side * 2, 20.8], 0xffac59);
      }
      m.box(x, y, 21, 2, 2, 1, 0xffd486, 0.4, 0.78);
    }
    return;
  }

  if (name === "beanbag" || name === "sofa") {
    const round = name === "beanbag";
    if (round) {
      m.oval(0, 0, 9, w, h, 18, 0x38868b, 5);
      m.oval(0, 5, 16, 36, 38, 6, 0x51a2a0, 2);
    } else {
      m.box(0, 0, 7, w, h, 14, 0x255c68, 3);
      for (const x of [-15, 15]) m.box(x, 5, 15, 30, 33, 8, 0x519c99, 3);
    }
    m.box(0, -h / 2 + 6, 20, w - 12, 12, 21, 0x61b2a7, 3);
    for (const side of [-1, 1]) {
      m.box(side * (w / 2 - 7), -3, 19, 12, h - 10, 19, 0x67bcb0, 3.5);
    }
    if (round) return;
    if (damage > 0) tear(m, -15, 6, 19);
    if (damage > 0.5) tear(m, -6, -16, 30.5);
  } else if (name === "banquette" || name === "terrace-seat") {
    const terrace = name === "terrace-seat";
    const curve = terrace ? -1 : 1;
    for (let i = -2; i <= 2; i++) {
      const x = i * 16;
      const y = curve * (1.05 * i * i - 3);
      const angle = curve * i * 0.13;
      const split = damage > 0.5 && i === -1;
      m.box(x, y, 6, 18, 31, 12, terrace ? 0x816872 : 0x914039, 1, angle);
      m.box(x - angle * 5, y + 5, 15, 17 - curve, 21, 8, terrace ? 0xffdfc3 : 0xf97b41, 2, angle);
      m.box(x + angle * 10, y - 10, split ? 11 : 19, 17 + curve, 11, 20, terrace ? 0xffefd6 : 0xff9257, 2.5, angle);
      if (damage > 0 && i === -1) tear(m, x, y + 5, 19);
      if (split) tear(m, x, y - 10, 21);
    }
    if (!terrace) return;
  } else {
    return foliage(m, name, w);
  }

  const x = name === "sofa" ? 18 : 25;
  m.box(x, 2, 22, 20, 16, 7, 0xffbb56, 3, 0.3);
  m.tri([x - 7, -5, 25.6], [x, 2, 25.7], [x - 2, 2, 25.7], 0xd47742);
  m.tri([x + 7, 9, 25.6], [x, 2, 25.7], [x + 3, 3, 25.7], 0xffdf8b);
}
