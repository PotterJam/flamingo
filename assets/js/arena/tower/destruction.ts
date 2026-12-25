import type { Effects } from "../effects";
import type { Piece } from "../protocol";
import type { Scene } from "../scene";
import type { Position } from "../rules";
import { fracture } from "./fracture";
import { stride, type Model } from "./mesh";
import { pack, tumble } from "./tumble";

export const destruction = (
  gl: WebGL2RenderingContext,
  cover: Scene["cover"],
  build: (name: string, w: number, h: number, damage: number) => Model,
  allocate: () => { vao: WebGLVertexArrayObject; buffer: WebGLBuffer },
) => {
  const tiles = cover.props.tiles.filter(tile => tile.piece.hits);
  type Tile = typeof tiles[number];

  const fractures = new Map<string, ReturnType<typeof pack>>();
  const split = (piece: Piece, from: number, stage?: number) => {
    const { w, h, sprite, material, hits } = piece;
    const key = `${sprite ?? material}:${w}:${h}:${from}:${stage}`;
    const cached = fractures.get(key);
    if (cached) return cached;

    const at = (index: number) => build(sprite ?? material, w, h, index / (hits ?? 1));
    const debris = pack(fracture(piece, at(from), stage === undefined ? undefined : at(stage)));
    fractures.set(key, debris);
    return debris;
  };
  for (const { piece } of tiles) {
    for (let stage = 0; stage < piece.hits!; stage++) {
      split(piece, stage);
      for (let from = 0; from < stage; from++) split(piece, from, stage);
    }
  }

  const scatter = (tile: Tile, from: number, stage: number, born: number, direction?: number, blast?: Position) => {
    const { id, piece } = tile;
    const { x, y, c, s, w, h } = piece;
    const debris = split(piece, from, direction === undefined ? stage : undefined);
    const radius = (w + h) / 2 + (blast ? 300 : 120);
    const nearby = (other: Piece) => Math.hypot(other.x - x, other.y - y) < radius + (other.w + other.h) / 2;
    const standing = blast ? cover.pieces.filter((other, i) => i !== id && !cover.broken.has(i) && nearby(other)) : [];
    const flight = tumble(debris, piece, id * 4 + stage, direction, blast, standing);
    const { vao, buffer } = allocate();
    const shape = { vao, count: flight.data.length / stride, parts: [] };
    return { id, tile, x, y, c, s, radius, shape, buffer, stage, direction, born, flight };
  };

  type Burst = Omit<ReturnType<typeof scatter>, "flight"> & { flight?: ReturnType<typeof tumble> };
  const wreckage: Burst[] = [];
  let previous: Map<number, number> | undefined;
  let revision = -1;
  let advanced = -Infinity;

  const reconcile = (time: number, blasts: Effects["blasts"]) => {
    const launched = new Map<number, number>();
    for (let i = wreckage.length - 1; i >= 0; i--) {
      const { id, tile, stage, direction, born, shape, buffer } = wreckage[i];
      const keep = direction === undefined ? cover.broken.has(id) || tile.stage >= stage : cover.broken.get(id) === direction;
      if (keep) continue;

      if (direction !== undefined && cover.broken.has(id)) launched.set(id, born);
      wreckage.splice(i, 1);
      gl.deleteVertexArray(shape.vao);
      gl.deleteBuffer(buffer);
    }

    for (const tile of tiles) {
      const { id, piece } = tile;
      const direction = cover.broken.get(id);
      const stage = direction === undefined ? tile.stage : piece.hits ?? 1;
      if (!stage) continue;
      const from = wreckage.findLast(burst => burst.id === id)?.stage ?? 0;
      const born = launched.get(id) ?? (previous ? time : -Infinity);
      if (stage > from) wreckage.push(scatter(tile, from, stage, born, direction, blasts.find(blast => blast.pieces.includes(id))));
    }
    previous = cover.broken;
    revision = cover.revision;
  };

  const advance = (time: number, blasts: Effects["blasts"] = []) => {
    if (previous !== cover.broken || revision !== cover.revision) {
      reconcile(time, blasts.filter(({ born }) => born / 1000 > advanced));
    }
    advanced = time;
    for (const burst of wreckage) {
      if (!burst.flight) continue;
      const moving = burst.flight.pose(time - burst.born);
      gl.bindBuffer(gl.ARRAY_BUFFER, burst.buffer);
      gl.bufferData(gl.ARRAY_BUFFER, burst.flight.data, moving ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
      if (!moving) delete burst.flight;
    }
  };
  return { advance, wreckage };
};
