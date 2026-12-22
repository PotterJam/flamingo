import type { Piece } from "./protocol";
import type { Position } from "./rules";

const INSIDE = 0.01;

type Wall = { p: Piece; corners: Position[] };
type Rim = Position & { of: Piece[] };

export const outline = (walls: Wall[]) => {
  const rims = walls.flatMap(({ p, corners }) => corners.map((at): Rim => ({ ...at, of: [p] })));
  const boxes = walls.map(({ p, corners: [a, b, c, d] }) => ({
    edges: [[a, b], [b, d], [d, c], [c, a]],
    p,
    w: (Math.abs(p.c) * p.w + Math.abs(p.s) * p.h) / 2,
    h: (Math.abs(p.s) * p.w + Math.abs(p.c) * p.h) / 2,
  }));

  for (const [i, one] of boxes.entries()) {
    for (let j = i + 1; j < boxes.length; j++) {
      const two = boxes[j];
      if (Math.abs(one.p.x - two.p.x) > one.w + two.w || Math.abs(one.p.y - two.p.y) > one.h + two.h) continue;

      for (const [a, b] of one.edges) {
        const dx = b.x - a.x, dy = b.y - a.y;
        for (const [c, d] of two.edges) {
          const ex = d.x - c.x, ey = d.y - c.y;
          const cross = dx * ey - dy * ex;
          const t = ((c.x - a.x) * ey - (c.y - a.y) * ex) / cross;
          const u = ((c.x - a.x) * dy - (c.y - a.y) * dx) / cross;
          if (t > 0 && t < 1 && u > 0 && u < 1) rims.push({ x: a.x + dx * t, y: a.y + dy * t, of: [one.p, two.p] });
        }
      }
    }
  }
  return rims.map((rim) => ({
    ...rim,
    inside: walls.flatMap(({ p }) => {
      const x = Math.abs((rim.x - p.x) * p.c + (rim.y - p.y) * p.s);
      const y = Math.abs((rim.y - p.y) * p.c - (rim.x - p.x) * p.s);
      return x < p.w / 2 - INSIDE && y < p.h / 2 - INSIDE ? [p] : [];
    }),
  }));
};
