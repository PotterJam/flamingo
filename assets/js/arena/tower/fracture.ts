import type { Piece } from "../protocol";
import { stride, type Model } from "./mesh";

const shattering = new Set<Piece["material"]>([
  "glass", "wood", "bistro", "terrace-seat", "desk", "workstation", "studio", "hotdesk", "conference-hub",
  "sofa", "chair", "bookcase", "copier", "coffee-table",
]);
const carcass = new Set(["marble", "plinth", "worktop", "frame"]);

export const physical = ({ material }: Piece) => shattering.has(material);

const split = (data: number[], distance: (x: number, y: number, z: number) => number, glint = false) => {
  const sides: [number[], number[]] = [[], []];
  for (let i = 0; i < data.length; i += 3 * stride) {
    const polygons: number[][] = [[], []];
    const edge: number[] = [];
    for (let j = 0; j < 3; j++) {
      const a = i + j * stride, b = i + (j + 1) % 3 * stride;
      const u = distance(data[a], data[a + 1], data[a + 2]);
      const v = distance(data[b], data[b + 1], data[b + 2]);
      polygons[u > 0 ? 1 : 0].push(...data.slice(a, a + stride));
      if ((u > 0) === (v > 0)) continue;
      const cut = data.slice(a, a + stride);
      for (let k = 0; k < 3; k++) cut[k] += (data[b + k] - data[a + k]) * u / (u - v);
      polygons[0].push(...cut);
      polygons[1].push(...cut);
      if (glint) edge.push(...cut);
    }
    for (const [side, polygon] of polygons.entries()) {
      for (let j = stride; j < polygon.length - stride; j += stride) {
        sides[side].push(...polygon.slice(0, stride), ...polygon.slice(j, j + 2 * stride));
      }
    }
    if (edge.length && Math.abs(data[i + 4]) > .9) {
      edge.push(...edge.slice(0, stride));
      edge[2 * stride + 2] -= .85;
      for (let j = 0; j < edge.length; j += stride) {
        edge[j + 1] += edge[j + 4] * .05;
        edge[j + 6] = 0xafffff;
        edge[j + 7] = 1;
      }
      sides[0].push(...edge);
    }
  }
  return sides;
};

export const fracture = (piece: Piece, before: Model, after?: Model) => {
  const chunks: number[][] = [];
  const body: number[] = [];
  let offset = 0;
  for (const { name, first, count } of before.parts) {
    if (carcass.has(name)) continue;
    if (!after) body.push(...before.data.slice(offset, first * stride));
    offset = (first + count) * stride;
    if (!after?.parts.some(part => part.name === name)) chunks.push(before.data.slice(first * stride, offset));
  }
  if (after) return chunks;

  body.push(...before.data.slice(offset));
  const glass = piece.material === "glass";
  const columns = glass ? Math.ceil(piece.w / 6) : 3;
  let rest = body;
  for (let i = 1; i <= columns; i++) {
    const end = piece.w * (i / columns - .5);
    const lean = i % 2 ? .24 : -.19;
    const [strip, tail] = i === columns ? [rest, []] : split(rest, (x, y, z) => x - end + lean * (glass ? z - 21 : y));
    rest = tail;
    if (glass) {
      const [low, high] = split(strip, (x, _, z) => z - 20 + lean * 4 * (x - end), true);
      chunks.push(...split(low, (x, _, z) => z - 9 - lean * 2 * (x - end), true));
      chunks.push(...split(high, (x, _, z) => z - 32 - lean * 3 * (x - end), true));
    } else {
      chunks.push(...split(strip, (x, y) => y + lean * x));
    }
  }
  return chunks.filter(chunk => chunk.length);
};
