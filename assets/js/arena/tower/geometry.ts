import type { World } from "../protocol";
import type { Scene } from "../scene";
import { model } from "./mesh";
import { decor, partition, slab } from "./structure";
import { office } from "./office";
import { lounge } from "./lounge";

const seating = new Set(["chair", "sofa", "terrace-seat", "banquette", "beanbag", "pouf", "agave", "plant", "rubber-tree", "palm"]);
const walls = new Set(["wood", "glass", "concrete"]);
const fittings = new Set(["bay-window", "sconce", "display", "display-off"]);

export const geometry = (gl: WebGL2RenderingContext, world: World, cover: Scene["cover"]) => {
  const shapes = new Map<string, { vao: WebGLVertexArrayObject; count: number }>();
  const mesh = (name: string, w: number, h: number, damage: number) => {
    const key = `${name}:${w}:${h}:${damage}`;
    const cached = shapes.get(key);
    if (cached) return cached;

    const m = model();
    if (name === "slab") slab(m, world);
    else if (walls.has(name)) partition(m, name, w, h, damage);
    else if (seating.has(name)) lounge(m, name, w, h, damage);
    else {
      office(m, name, w, h, damage);
      if (!m.data.length) decor(m, name, w, h);
    }

    const vao = gl.createVertexArray()!;
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(m.data), gl.STATIC_DRAW);
    for (const i of [0, 1, 2]) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, i === 2 ? 2 : 3, gl.FLOAT, false, 32, i * 12);
    }
    gl.bindVertexArray(null);
    const shape = { vao, count: m.data.length / 8 };
    shapes.set(key, shape);
    return shape;
  };

  const place = (name: string, x: number, y: number, c: number, s: number, w: number, h: number, damage = 0) => ({
    name, x, y, c, s, radius: (w + h) / 2, damage, shape: mesh(name, w, h, damage),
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
  const furniture: typeof ground = [], partitions: typeof ground = [], casters: typeof ground = [];
  const update = () => {
    furniture.length = partitions.length = casters.length = 0;
    for (const [id, piece] of cover.pieces.entries()) {
      if (cover.broken.has(id)) continue;
      const { x, y, c, s, w, h, sprite, material, hits } = piece;
      const tile = tiles.get(piece);
      const item = place(sprite ?? material, x, y, c, s, w, h, (tile?.stage ?? 0) / (hits ?? 1));
      const layer = tile?.pass === "furniture" ? furniture : partitions;
      layer.push(item);
      if (!piece.inward && material !== "glass") casters.push(item);
    }
    partitions.push(...fixtures);
  };

  return { ground, furniture, partitions, casters, update };
};
