import type { World } from "../protocol";
import type { Scene } from "../scene";
import { model, stride, type Lamp, type Model } from "./mesh";
import { decor, partition, slab } from "./structure";
import { display, tableLamp } from "./office";
import { lounge } from "./lounge";
import type { Models } from "./parts";
import { prop } from "./props";
import { destruction } from "./destruction";
import { wall } from "./wall";

const lit = new Set(["bistro", "coffee-table"]);
const seating = new Set(["sofa", "terrace-seat"]);
const walls = new Set(["glass", "concrete"]);
const fittings = new Set(["bay-window", "sconce", "display", "display-off"]);

export const geometry = (gl: WebGL2RenderingContext, world: World, cover: Scene["cover"], models: Models) => {
  const build = (name: string, w: number, h: number, damage: number) => {
    const m = model();
    if (name === "slab") slab(m, world);
    else if (name === "wood") wall(m, w, h, damage);
    else if (walls.has(name)) partition(m, name, w, h);
    else if (seating.has(name)) lounge(m, models, name, damage);
    else if (name.startsWith("display")) display(m, name, w, h);
    else if (!prop(m, models, name, damage)) decor(m, name, w, h);
    if (lit.has(name)) tableLamp(m, damage > 0);
    return m;
  };

  const allocate = () => {
    const vao = gl.createVertexArray()!;
    const buffer = gl.createBuffer()!;
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    for (const i of [0, 1, 2]) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, i === 2 ? 2 : 3, gl.FLOAT, false, stride * Float32Array.BYTES_PER_ELEMENT, i * 12);
    }
    gl.bindVertexArray(null);
    return { vao, buffer };
  };

  const shapes = new Map<string, { vao: WebGLVertexArrayObject; count: number; parts: Model["parts"] }>();
  const mesh = (name: string, w: number, h: number, damage: number) => {
    const key = `${name}:${w}:${h}:${damage}`;
    const cached = shapes.get(key);
    if (cached) return cached;

    const m = build(name, w, h, damage);
    const { vao } = allocate();
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(m.data), gl.STATIC_DRAW);
    const shape = { vao, count: m.data.length / stride, parts: m.parts };
    shapes.set(key, shape);
    return shape;
  };

  const place = (name: string, x: number, y: number, c: number, s: number, w: number, h: number, damage = 0, id?: number) => ({
    id, x, y, c, s, radius: (w + h) / 2, shape: mesh(name, w, h, damage),
  });
  const ground = [place("slab", 0, 0, 1, 0, world.width, world.height)];
  const fixtures: typeof ground = [];
  for (const { sprite, at: [x, y], angle, size: [w, h] } of world.decals) {
    if (sprite === "globe" || sprite === "linear") continue;
    const t = angle * Math.PI / 180;
    const group = fittings.has(sprite) ? fixtures : ground;
    group.push(place(sprite, x, y, Math.cos(t), Math.sin(t), w, h));
  }

  const tiles = new Map(cover.props.tiles.map(tile => [tile.piece, tile]));
  for (const { piece: { sprite, material, w, h, hits } } of cover.props.tiles) {
    for (let stage = 0; stage < (hits ?? 1); stage++) mesh(sprite ?? material, w, h, stage / (hits ?? 1));
  }

  const furniture: typeof ground = [], partitions: typeof ground = [], casters: typeof ground = [];
  const lamps: Lamp[] = [];
  const update = () => {
    const before = new Map(casters.map(({ id, shape }) => [id, shape]));
    furniture.length = partitions.length = casters.length = lamps.length = 0;
    for (const [id, piece] of cover.pieces.entries()) {
      if (cover.broken.has(id)) continue;
      const { x, y, c, s, w, h, sprite, material, hits } = piece;
      const tile = tiles.get(piece);
      const item = place(sprite ?? material, x, y, c, s, w, h, (tile?.stage ?? 0) / (hits ?? 1), id);
      const layer = tile?.pass === "furniture" ? furniture : partitions;
      layer.push(item);
      if (!piece.inward && material !== "glass") casters.push(item);
    }
    partitions.push(...fixtures);
    for (const { shape, x, y, c, s } of [...ground, ...furniture, ...partitions]) {
      for (const { lamp } of shape.parts) {
        if (!lamp) continue;
        const [u, v, z] = lamp.at;
        lamps.push({ ...lamp, at: [x + c * u - s * v, y + s * u + c * v, z] });
      }
    }
    return casters.length !== before.size || casters.some(({ id, shape }) => before.get(id) !== shape);
  };

  return { ground, furniture, partitions, casters, lamps, update, ...destruction(gl, cover, build, allocate) };
};
