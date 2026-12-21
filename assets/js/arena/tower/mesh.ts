type Point = [number, number, number];

export const surface = { timber: -1, tile: -2, carpet: -3, city: -4 } as const;
export const stride = 8;

export type Lamp = {
  at: Point;
  color: Point;
  radius: number;
  power: number;
};

export const model = () => {
  const data: number[] = [];
  const parts: { name: string; first: number; count: number; lamp?: Lamp }[] = [];

  const part = (name: string, build: () => void, lamp?: Lamp) => {
    const first = data.length / stride;
    build();
    parts.push({ name, first, count: data.length / stride - first, lamp });
  };

  const tri = (a: Point, b: Point, c: Point, color: number, emission = 0) => {
    const u = b[0] - a[0], v = b[1] - a[1], w = b[2] - a[2];
    const i = c[0] - a[0], j = c[1] - a[1], k = c[2] - a[2];
    const x = v * k - w * j, y = w * i - u * k, z = u * j - v * i;
    const length = Math.hypot(x, y, z) * (z < 0 ? -1 : 1);
    if (!length) return;

    for (const p of [a, b, c]) data.push(...p, x / length, y / length, z / length, color, emission);
  };

  const solid = (count: number) => (
    x: number, y: number, z: number, width: number, height: number, depth: number,
    color: number, bevel = 0, angle = 0, emission = 0,
  ) => {
    const cos = Math.cos(angle), sin = Math.sin(angle);
    const top = z + depth / 2;
    const cut = Math.min(bevel, width * .45, height * .45, depth);
    const ring = (inset: number, level: number) => Array.from({ length: count }, (_, index): Point => {
      const t = index * Math.PI * 2 / count;
      const dx = (width / 2 - inset) * (count === 4 ? (index === 0 || index === 3 ? -1 : 1) : Math.cos(t));
      const dy = (height / 2 - inset) * (count === 4 ? (index < 2 ? -1 : 1) : Math.sin(t));
      return [x + dx * cos - dy * sin, y + dx * sin + dy * cos, level];
    });
    const join = (lower: Point[], upper: Point[]) => {
      for (let i = 0; i < count; i++) {
        const next = (i + 1) % count;
        tri(lower[i], lower[next], upper[i], color, emission);
        tri(upper[i], lower[next], upper[next], color, emission);
      }
    };

    const face = ring(cut, top);
    const rim = cut ? ring(0, top - cut) : face;
    if (cut) join(rim, face);
    if (depth > cut) join(ring(0, z - depth / 2), rim);
    for (let i = 2; i < count; i++) tri(face[0], face[i - 1], face[i], color, emission);
  };

  return { box: solid(4), oval: solid(16), tri, part, parts, data };
};

export type Model = ReturnType<typeof model>;
