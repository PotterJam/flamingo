import { paints } from "./celPaint";
import { celWidth } from "./choreography";
import { cutCel, decodeSurface, inkPalette, loadRelief, loadSurface, localLight, normal, type Light } from "./cel";
import { layer } from "./office";
import { shadeRelief } from "./relief";
import type { Textures } from "./textures";

const blood = [0x570f2b, 0xac1236, 0xe72740];
const fresh = [0x981032, 0xf12a43, 0xff9270];
const hat = [
  [0xab1542, 0xfa363e, 0xff9651],
  [0x801033, 0xd71c38, 0xfa5340],
  [0xb49caf, 0xffefcd, 0xfff9e0],
  [0xc79ca2, 0xfff3d7, 0xfffced],
];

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
  const models = new Map<string, ReturnType<typeof prepare> | undefined>();
  return (animal: string) => {
    if (!paints[animal]) return;
    if (!models.has(animal)) {
      models.set(animal, undefined);
      const file = hatted(animal, level) ? `grotto/${animal}.webp` : `${animal}.webp`;
      const loading = paints[animal].relief ? loadRelief(art, animal) : loadSurface(art, file);
      loading.then(sheet => {
        if (sheet) models.set(animal, prepare(sheet, animal, level));
      });
    }
    return models.get(animal);
  };
};

const hatted = (animal: string, level: string) => level === "santas_grotto" && !paints[animal].relief;

export const modelPalette = (animal: string, level: string) => {
  const paint = paints[animal];
  const { ink } = paint;
  const colours = [[ink, ink, ink], ...paint.colours, blood, fresh];
  const brim = colours.length;
  if (hatted(animal, level)) colours.push(...hat);
  const head = colours.map((_, i) => !paint.relief && paint.head.includes(i));
  const palette = inkPalette(colours, ink, paint.relief ? paint.seam : ink);
  return { paint, colours, brim, head, palette };
};

const prepare = (sheet: ImageData, animal: string, level: string) => {
  const { paint, colours, brim, head, palette } = modelPalette(animal, level);
  const bunny = animal === "bunny";
  const axolotl = animal === "axolotl";
  const bear = animal === "bear";
  const size = 288;
  const output = new ImageData(size, size);
  const pixels = new Uint32Array(output.data.buffer);
  const frames: Uint8ClampedArray[] = [];

  const shade = (frame: number, width: number, x: number, y: number, elevation: number, level: number) => {
    if (paint.relief) {
      const cel = (frames[frame] ??= cutCel(sheet, frame, size, size));
      return shadeRelief(cel, pixels, palette, colours.length, size / width, { x, y, elevation, level });
    }

    const normals = (frames[frame] ??= decodeSurface(sheet, palette.length, frame, size, size));
    const length = normal * Math.hypot(x, y, elevation);
    const cut = (paint.cut + (0.5 - level) * 0.18) * length;
    const glint = paint.glint * length;
    const scale = size / width;
    const reach = paint.reach * scale / elevation;
    const offset = Math.round(x * reach);
    const shadow = 4 * (offset + Math.round(y * reach) * size);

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
      let band = dot < cut ? 0 : 1;

      if (material >= brim) {
        band = dot < 0.29 * length ? 0 : dot > 0.935 * length ? 2 : 1;
      } else if (caster >= brim) {
        band = 0;
      } else if (material > paint.colours.length) {
        if (dot > 0.96 * length) band = 2;
      } else if (!head[material] && head[caster]) {
        band = 0;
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
    const { x, y } = localLight(ctx, light);
    const width = celWidth(animal, frame);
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
      const surface = cached?.surface ?? layer(size, size, { willReadFrequently: true });
      surface.putImageData(output, 0, 0);
      cached = { frame, time, x, y, elevation: light.elevation, level: light.level, surface };
      cache.set(id, cached);
    }

    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(cached.surface.canvas, -width / 2, -width / 2, width, width);
  };

  return { draw, sheet };
};

export type DrawModel = ReturnType<typeof prepare>["draw"];
