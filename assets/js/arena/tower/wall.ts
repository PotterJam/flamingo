import type { Model } from "./mesh";

const height = 43;
const plaster = 0xf2d9d0;
const chalk = 0xfff3dc;
const trim = 0xa76c51;
const cap = 0x493443;
const pine = 0xffbd78;
const wool = 0xf08a92;

type Corner = [x: number, z: number];

const slab = (m: Model, near: number, far: number, corners: Corner[]) => {
  const front = corners.map(([x, z]): [number, number, number] => [x, near, z]);
  const back = corners.map(([x, z]): [number, number, number] => [x, far, z]);

  for (let i = 2; i < corners.length; i++) {
    m.tri(front[0], front[i - 1], front[i], plaster);
    m.tri(back[0], back[i], back[i - 1], plaster);
  }
  for (let i = 0; i < corners.length; i++) {
    const next = (i + 1) % corners.length;
    const color = corners[i][1] === height && corners[next][1] === height ? trim : chalk;
    m.tri(front[i], back[i], back[next], color);
    m.tri(front[i], back[next], front[next], color);
  }
};

export const wall = (m: Model, w: number, h: number, damage: number) => {
  const skin = Math.min(2.4, h * .3);
  const hollow = h - 2 * skin;

  for (const side of [-1, 1]) {
    const near = side < 0 ? -h / 2 : h / 2 - skin;
    const seam = (z: number, ...offsets: number[]) => offsets.map((x): Corner => [x * w, z]);
    const foot = seam(0, -.5, -.3, .29, .5);
    const top = seam(height, -.5, side * .04 - .32, side * .05 + .31, .5);
    const crack: Corner[] = [[-w / 2, 25], [-.27 * w, 31], [.26 * w, 28], [w / 2, 22]];
    const notch: Corner = [side * .04 * w, 21];

    for (let i = 0; i < 3; i++) {
      const middle = i === 1;
      m.part(`foot${side}-${i}`, () => slab(m, near, near + skin, [
        foot[i], foot[i + 1], crack[i + 1], ...(middle ? [notch] : []), crack[i],
      ]));
      if (middle && damage) continue;
      m.part(`head${side}-${i}`, () => slab(m, near, near + skin, [
        crack[i], ...(middle ? [notch] : []), crack[i + 1], top[i + 1], top[i],
      ]));
    }
  }

  for (const x of [-.42, 0, .42]) {
    m.part(`stud${x}`, () => m.box(x * w, 0, 18.5, 2.6, hollow, 37, pine, .4));
  }
  for (const x of [-.2, .2]) {
    m.part(`wool${x}`, () => m.box(x * w, 0, 14, .3 * w, hollow, 28, wool, 1.2));
  }
  for (let i = 0; i < 3; i++) {
    if (i === 1 && damage) continue;
    const width = i === 1 ? .56 : .22;
    m.part(`cap-${i}`, () => m.box((i - 1) * .39 * w, 0, 40, width * w + .1, hollow, 4, cap));
  }
  for (let i = damage ? 4 : 0; i < 9; i++) {
    const size = 1.6 + i % 3 * .8;
    m.part(`crumb-${i}`, () => m.box((i * .618 % 1 - .5) * w * .8, 0, 34, size, Math.min(size, hollow), 1.6, i % 2 ? chalk : plaster, .3, i));
  }
};
