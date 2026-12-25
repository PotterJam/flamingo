import { paints } from "./celPaint";
import { celWidth, choreography } from "./choreography";
import { cutCel, inkPalette, loadRelief, localLight, type Light } from "./cel";
import { layer } from "./office";
import type { Player } from "./protocol";
import { shadeRelief } from "./relief";
import type { Textures } from "./textures";

const blood = [0x570f2b, 0xac1236, 0xe72740];
const fresh = [0x981032, 0xf12a43, 0xff9270];
export const SIZE = 288;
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
  const sheets = new Map<string, ImageData | undefined>();
  const models = new Map<string, ReturnType<typeof prepare>>();

  const load = (name: string) => {
    if (!sheets.has(name)) {
      sheets.set(name, undefined);
      loadRelief(art, name).then((sheet) => sheets.set(name, sheet));
    }
    return sheets.get(name);
  };

  return ({ animal, weapon }: Pick<Player, "animal" | "weapon">) => {
    if (!paints[animal]) return;
    const sheet = load(animal);
    const ready = weapon !== "fists" || load(`${animal}-melee`);
    if (!sheet || !ready) return;

    let model = models.get(animal);
    if (!model) {
      const start = choreography(animal).melee?.start ?? Infinity;
      model = prepare(animal, (frame) =>
        frame < start ? cutCel(sheet, frame, SIZE, SIZE) : cutCel(load(`${animal}-melee`)!, frame - start, SIZE, SIZE));
      models.set(animal, model);
    }
    return model;
  };
};

export const modelPalette = (animal: string) => {
  const { ink, seam, colours: paint } = paints[animal];
  const colours = [[ink, ink, ink], ...paint, blood, fresh];
  return { colours, palette: inkPalette(colours, ink, seam) };
};

const prepare = (animal: string, cut: (frame: number) => Uint8ClampedArray) => {
  const { colours, palette } = modelPalette(animal);
  const output = new ImageData(SIZE, SIZE);
  const pixels = new Uint32Array(output.data.buffer);
  const frames: Uint8ClampedArray[] = [];

  const shade = (frame: number, width: number, x: number, y: number, elevation: number, level: number) => {
    const cel = (frames[frame] ??= cut(frame));
    shadeRelief(cel, pixels, palette, colours.length, SIZE / width, { x, y, elevation, level });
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
      const surface = cached?.surface ?? layer(SIZE, SIZE, { willReadFrequently: true });
      surface.putImageData(output, 0, 0);
      cached = { frame, time, x, y, elevation: light.elevation, level: light.level, surface };
      cache.set(id, cached);
    }

    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(cached.surface.canvas, -width / 2, -width / 2, width, width);
  };

  return { draw, cut };
};

type Model = ReturnType<typeof prepare>;
export type DrawModel = Model["draw"];
export type CutCel = Model["cut"];
