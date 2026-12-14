import type { World } from "./protocol";
import { sight } from "./rules";

export const inset = 5;

export const surface = (floors: World["floors"], x: number, y: number) => {
  for (let i = floors.length - 1; i >= 0; i--) {
    const { points, texture } = floors[i];
    let inside = false;
    let [a, b] = points[points.length - 1];
    for (const [u, v] of points) {
      if ((b > y) !== (v > y) && x < a + (u - a) * (y - b) / (v - b)) inside = !inside;
      a = u;
      b = v;
    }
    if (inside) return texture;
  }
};

export const wallFixtures = ({ pieces, floors }: Pick<World, "pieces" | "floors">) => {
  const walls = { pieces: pieces.filter((p) => p.blocks_view !== false && (p.material === "concrete" || p.material === "wood")) };

  return walls.pieces.flatMap(({ x, y, w, h, c, s, material }) => {
    if (material !== "concrete" || w < 180) return [];

    const count = Math.round(w / 350);
    const fixtures = [];
    for (let i = 0; i < count; i++) {
      const along = ((i + 0.5) / count - 0.5) * w;
      for (const side of [1, -1]) {
        const nx = -s * side, ny = c * side;
        const a = x + c * along + nx * h / 2, b = y + s * along + ny * h / 2;
        const opposite = surface(floors, a - nx * (h + 24), b - ny * (h + 24));
        const offsets = opposite ? [-side * w / count / 5] : [0, -54, 54];

        for (const offset of offsets) {
          const u = a + offset * c, v = b + offset * s;
          const floor = surface(floors, u + nx * 24, v + ny * 24);
          if (floors.length && !floor) continue;

          const edge = { x: u + nx * 0.01, y: v + ny * 0.01 };
          const space = sight(edge, nx, ny, walls);
          if (space < 60 || (!floor && space >= 1e9)) continue;
          if (sight(edge, c, s, walls) < 28 || sight(edge, -c, -s, walls) < 28) continue;

          fixtures.push({
            x: u - nx * inset, y: v - ny * inset,
            angle: Math.atan2(s * side, c * side),
            light: floor === "stone" ? "cold" as const : "warm" as const,
          });
          break;
        }
      }
    }
    return fixtures;
  });
};
