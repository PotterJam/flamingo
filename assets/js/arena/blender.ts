import { paints } from "./celPaint";
import { layer, type Lighting } from "./office";
import type { Textures } from "./textures";

const coat = 1;
const coral = 5;
const streak = 11;
const blood = [0x570f2b, 0xac1236, 0xe72740];
const fresh = [0x981032, 0xf12a43, 0xff9270];
const hat = [
  [0xab1542, 0xfa363e, 0xff9651],
  [0x801033, 0xd71c38, 0xfa5340],
  [0xb49caf, 0xffefcd, 0xfff9e0],
  [0xc79ca2, 0xfff3d7, 0xfffced],
];
const normal = 127.5;

type Light = ReturnType<Lighting["at"]>;
type Cel = {
  surface: CanvasRenderingContext2D;
  frame: number;
  time: number;
  x: number;
  y: number;
  elevation: number;
  level: number;
};

export const prepareModels = (art: Textures, level: string) => {
  const models = new Map<string, ReturnType<typeof prepare>>();
  return (animal: string) => {
    if (!paints[animal]) return;
    let model = models.get(animal);
    if (!model) {
      model = prepare(art, animal, level === "santas_grotto");
      models.set(animal, model);
    }
    return model.draw;
  };
};

const prepare = (art: Textures, animal: string, grotto: boolean) => {
  const image = art.image(grotto ? `grotto/${animal}.webp` : `${animal}.webp`);
  const paint = paints[animal];
  const { ink } = paint;
  const colours = [[ink, ink, ink], ...paint.colours, blood, fresh];
  const brim = colours.length;
  if (grotto) colours.push(...hat);
  const head = colours.map((_, i) => paint.head.includes(i));
  const flamingo = animal === "flamingo";
  const bunny = animal === "bunny";
  const axolotl = animal === "axolotl";
  const bear = animal === "bear";
  const size = 288;
  const cel = layer(size, size);
  const output = cel.createImageData(size, size);
  const pixels = new Uint32Array(output.data.buffer);
  const frames: Uint8ClampedArray[] = [];

  const palette = Array.from({ length: 10 }, (_, coverage) =>
    colours.map((shades, material) =>
      [...shades, 0xffbe68].map((rgb) => {
        const line = flamingo && material ? 0x34182f : ink;
        const channel = (shift: number) => {
          const base = (rgb >> shift) & 255;
          return base + ((((line >> shift) & 255) - base) * coverage) / 9;
        };
        const rgba = new Uint8ClampedArray([channel(16), channel(8), channel(0), material ? 255 : (255 * coverage) / 9]);
        return new Uint32Array(rgba.buffer)[0];
      }),
    ),
  ).flat();

  const decode = (frame: number) => {
    const columns = image.width / size;
    cel.drawImage(image, (frame % columns) * size, Math.floor(frame / columns) * size, size, size, 0, 0, size, size);
    const { data } = cel.getImageData(0, 0, size, size);
    for (let i = 0; i < data.length; i += 4) {
      const nx = data[i] - normal;
      const ny = data[i + 1] - normal;
      data[i + 3] = Math.sqrt(Math.max(0, normal ** 2 - nx * nx - ny * ny));
    }
    return data;
  };

  const shade = (frame: number, width: number, x: number, y: number, elevation: number, level: number) => {
    const normals = (frames[frame] ??= decode(frame));
    const length = normal * Math.hypot(x, y, elevation);
    const cut = (paint.cut + (0.5 - level) * 0.18) * length;
    const glint = paint.glint * length;
    const scale = size / width;
    const reach = paint.reach * scale / elevation;
    const offset = Math.round(x * reach);
    const shadow = 4 * (offset + Math.round(y * reach) * size);
    const rim = 4 * (Math.round(x * scale) + Math.round(y * scale) * size);

    for (let i = 0; i < normals.length; i += 4) {
      const index = normals[i + 2];
      if (!index) {
        pixels[i >> 2] = 0;
        continue;
      }

      const side = (normals[i] - normal) * x + (normals[i + 1] - normal) * y;
      const z = normals[i + 3];
      const dot = side + z * elevation;
      const material = index % colours.length;
      const column = (i >> 2) % size + offset;
      const caster = column >= 0 && column < size ? normals[i + shadow + 2] % colours.length : 0;
      const receiver = flamingo ? material < coral : !head[material];
      let band = dot < cut ? 0 : 1;

      if (material >= brim) {
        band = dot < 0.29 * length ? 0 : dot > 0.935 * length ? 2 : 1;
      } else if (caster >= brim) {
        band = 0;
      } else if (material > paint.colours.length) {
        if (dot > 0.96 * length) band = 2;
      } else if (receiver && head[caster]) {
        band = 0;
      } else if (flamingo) {
        const next = normals[i + rim + 2] % colours.length;
        const outline = (!next || (material === coral && next !== coral && next !== streak)) && side > 0;
        const edge = material === coral && dot > cut && dot < cut + 6 && z > 108;
        if (outline || edge || (material !== coat && dot > glint)) band = 2;
      } else if (axolotl) {
        if ((material <= 9 || material === 14) && side > 0.82 * normal && z < 0.4 * normal) band = 3;
        else if (dot > glint) band = 2;
      } else if (bunny) {
        const lit = material <= 6 || (material >= 8 && material <= 10) || material === 12 || material === 15;
        if ((lit && side > 0.73 * normal) || dot > glint) band = 2;
      } else if (bear) {
        const lit = (material <= 8 || material === 10) && side > 0.764 * normal && z < 0.625 * normal;
        if (lit || (material === 4 && side > 0.53 * normal)) band = 2;
      } else if (dot > glint) {
        band = 2;
      }

      pixels[i >> 2] = palette[index][band];
    }
  };

  const cache = new Map<string, Cel>();
  const draw = (ctx: CanvasRenderingContext2D, light: Light, frame: number, id: string, time: number) => {
    const m = ctx.getTransform();
    const x = (light.x * m.a + light.y * m.b) / Math.hypot(m.a, m.b);
    const y = (light.x * m.c + light.y * m.d) / Math.hypot(m.c, m.d);
    const width = frame < 36 ? 48 : 96;
    let cached = cache.get(id);

    const threshold = cached && time > 0 && time - cached.time < 1 / 12 ? 0.25 : 1 / 128;
    if (
      !cached ||
      frame !== cached.frame ||
      Math.abs(x - cached.x) >= threshold ||
      Math.abs(y - cached.y) >= threshold ||
      Math.abs(light.elevation - cached.elevation) >= threshold ||
      Math.abs(light.level - cached.level) >= threshold
    ) {
      shade(frame, width, x, y, light.elevation, light.level);
      const surface = cached?.surface ?? layer(size, size);
      surface.putImageData(output, 0, 0);
      cached = { frame, time, x, y, elevation: light.elevation, level: light.level, surface };
      cache.set(id, cached);
    }

    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(cached.surface.canvas, -width / 2, -width / 2, width, width);
  };

  return {
    get draw() {
      return image.complete && image.naturalWidth ? draw : undefined;
    },
  };
};

export type DrawModel = ReturnType<typeof prepare>["draw"];
