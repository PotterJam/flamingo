import { paints } from "./celPaint";
import { celWidth } from "./choreography";
import { cutCel, inkPalette, loadRelief, localLight, type Light } from "./cel";
import { layer } from "./office";
import { shadeRelief } from "./relief";
import type { Textures } from "./textures";

const blood = [0x570f2b, 0xac1236, 0xe72740];
const fresh = [0x981032, 0xf12a43, 0xff9270];
type Cel = {
  surface: CanvasRenderingContext2D;
  frame: number;
  time: number;
  x: number;
  y: number;
  elevation: number;
  level: number;
};

export const prepareModels = (art: Textures) => {
  const models = new Map<string, ReturnType<typeof prepare> | undefined>();
  return (animal: string) => {
    if (!paints[animal]) return;
    if (!models.has(animal)) {
      models.set(animal, undefined);
      loadRelief(art, animal).then(sheet => {
        if (sheet) models.set(animal, prepare(sheet, animal));
      });
    }
    return models.get(animal);
  };
};

export const modelPalette = (animal: string) => {
  const { ink, seam, colours: paint } = paints[animal];
  const colours = [[ink, ink, ink], ...paint, blood, fresh];
  return { colours, palette: inkPalette(colours, ink, seam) };
};

const prepare = (sheet: ImageData, animal: string) => {
  const { colours, palette } = modelPalette(animal);
  const size = 288;
  const output = new ImageData(size, size);
  const pixels = new Uint32Array(output.data.buffer);
  const frames: Uint8ClampedArray[] = [];

  const shade = (frame: number, width: number, x: number, y: number, elevation: number, level: number) => {
    const cel = (frames[frame] ??= cutCel(sheet, frame, size, size));
    shadeRelief(cel, pixels, palette, colours.length, size / width, { x, y, elevation, level });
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
