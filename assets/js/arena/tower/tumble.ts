import type { Piece } from "../protocol";
import { distance, type Position } from "../rules";
import { stride } from "./mesh";

export const pack = (chunks: number[][]) => {
  let end = 0;
  const parts = chunks.map(vertices => {
    const start = end;
    end += vertices.length;
    let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity, low = Infinity, high = -Infinity;
    for (let i = 0; i < vertices.length; i += stride) {
      left = Math.min(left, vertices[i]);
      right = Math.max(right, vertices[i]);
      top = Math.min(top, vertices[i + 1]);
      bottom = Math.max(bottom, vertices[i + 1]);
      low = Math.min(low, vertices[i + 2]);
      high = Math.max(high, vertices[i + 2]);
    }
    return {
      start, end, low,
      x: (left + right) / 2, y: (top + bottom) / 2, z: (low + high) / 2,
      width: right - left, depth: bottom - top, height: high - low,
    };
  });
  return { vertices: new Float32Array(chunks.flat()), parts };
};

export const tumble = (debris: ReturnType<typeof pack>, piece: Piece, id: number, direction?: number, blast?: Position, standing: Piece[] = []) => {
  let seed = (id + 1) * 7919;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const glass = piece.material === "glass";
  const aim = direction === undefined ? random() * Math.PI * 2 : direction * Math.PI / 180 - Math.atan2(piece.s, piece.c);
  const hurl = (x: number, y: number, reach: number, blast: Position) => {
    const at = { x: piece.x + piece.c * x - piece.s * y, y: piece.y + piece.s * x + piece.c * y };
    const heading = Math.atan2(at.y - blast.y, at.x - blast.x) + (random() - .5) * .7;
    const normal = { x: 0, y: 0 };
    const clear = (u: number, v: number) => {
      let free = 1;
      for (const wall of standing) {
        const side = { x: 0, y: 0 };
        const t = distance(at, u, v, wall, 0, side);
        if (t < free) {
          free = t;
          Object.assign(normal, side);
        }
      }
      return free < 1 ? Math.max(0, free - 6 / Math.hypot(u, v)) : 1;
    };

    let u = Math.cos(heading) * reach, v = Math.sin(heading) * reach;
    const free = clear(u, v);
    if (free < 1) {
      const into = (u * normal.x + v * normal.y) * (1 - free);
      u -= into * normal.x;
      v -= into * normal.y;
      const slid = clear(u, v);
      u *= slid;
      v *= slid;
    }
    return [piece.c * u + piece.s * v, piece.c * v - piece.s * u];
  };
  const { vertices } = debris;
  const data = vertices.slice();

  const parts = debris.parts.map(({ start, end, low, x, y, z, width, depth, height: tall }) => {
    const topples = piece.material === "wood" && tall > depth;
    const heavy = topples || !glass && Math.max(width, depth) > 16;
    const angle = glass ? random() * Math.PI * 2 : Math.atan2(y, x) + random() - .5;
    const drift = direction === undefined ? 0 : (glass ? 48 : heavy ? 14 : 24) * (.3 + random());
    const spread = direction === undefined ? 46 : (glass ? 38 : 19) * (.35 + random());
    const [dx, dy] = blast
      ? hurl(x, y, (glass ? 230 : heavy ? 120 : 200) * (.4 + .6 * random()), blast)
      : [Math.cos(aim) * drift + Math.cos(angle) * spread, Math.sin(aim) * drift + Math.sin(angle) * spread];
    const spin = (random() - .5) * (heavy ? 3 : 11);
    const roll = (random() < .5 ? -1 : 1) * Math.PI * (glass ? 2.5 : 2);
    const lift = (heavy ? 8 : 19) * (.6 + random()) * (blast ? 1.5 : 1);
    const duration = (blast ? .55 : .42) + random() * (heavy ? .16 : .38);

    return (age: number) => {
      const t = Math.min(1, age / duration);
      const travel = 1 - (1 - t) ** (blast ? 3 : 2);
      const bounce = t >= .72;
      const arc = bounce ? (t - .72) / .28 : t / .72;
      const height = (bounce ? 0 : low * (1 - arc)) + 4 * lift * arc * (1 - arc) * (bounce ? .15 : 1);
      const turn = spin * travel;
      const tilt = topples ? -Math.sign(dy) * Math.PI / 2 * Math.min(1, t / .72) ** 2 : heavy ? roll * .2 * Math.sin(arc * Math.PI) * (bounce ? .12 : 1) : roll * (bounce ? 1 + .07 * arc * (1 - arc) : arc);
      const c = Math.cos(turn), s = Math.sin(turn), a = Math.cos(tilt), b = Math.sin(tilt);
      const lit = Number(t < 1 && Math.sin(age * 71) + Math.sin(age * 43) > .3);
      let floor = Infinity;
      for (let i = start; i < end; i += stride) {
        const u = vertices[i] - x, v = vertices[i + 1] - y, w = vertices[i + 2] - z;
        const ny = a * vertices[i + 4] - b * vertices[i + 5];
        data[i] = x + dx * travel + c * u - s * (a * v - b * w);
        data[i + 1] = y + dy * travel + s * u + c * (a * v - b * w);
        data[i + 2] = b * v + a * w;
        floor = Math.min(floor, data[i + 2]);
        data[i + 3] = c * vertices[i + 3] - s * ny;
        data[i + 4] = s * vertices[i + 3] + c * ny;
        data[i + 5] = b * vertices[i + 4] + a * vertices[i + 5];
        if (!glass && vertices[i + 7] === 1) data[i + 7] = lit;
      }
      for (let i = start + 2; i < end; i += stride) data[i] += height - floor;
      return t < 1;
    };
  });

  const pose = (age: number) => {
    let moving = false;
    for (const part of parts) if (part(age)) moving = true;
    return moving;
  };
  return { data, pose };
};
