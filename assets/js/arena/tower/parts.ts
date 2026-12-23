import type { Lamp, Model } from "./mesh";

type Shapes = Record<string, number[][]>;
export type Models = Record<string, Shapes>;

export function parts(
  m: Model, shapes: Shapes,
  offsets: Record<string, number | null> = {}, lamps: Record<string, Lamp> = {},
) {
  for (const [name, [vertices, faces]] of Object.entries(shapes)) {
    if (offsets[name] === null) continue;
    const dz = offsets[name] ?? 0;
    const points: [number, number, number][] = [];
    for (let i = 0; i < vertices.length; i += 3) {
      points.push([vertices[i] / 100, vertices[i + 1] / 100, vertices[i + 2] / 100 + dz]);
    }

    m.part(name, () => {
      for (let i = 0; i < faces.length; i += 4) {
        m.tri(points[faces[i]], points[faces[i + 1]], points[faces[i + 2]], faces[i + 3] & 0xffffff, faces[i + 3] >> 24);
      }
    }, lamps[name]);
  }
}
