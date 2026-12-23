import type { Lighting } from "./office";
import type { Textures } from "./textures";

export type Light = ReturnType<Lighting["at"]>;
export const normal = 127.5;

export const localLight = (ctx: CanvasRenderingContext2D, light: Light) => {
  const m = ctx.getTransform();
  const x = (light.x * m.a + light.y * m.b) / Math.hypot(m.a, m.b);
  const y = (light.x * m.c + light.y * m.d) / Math.hypot(m.c, m.d);
  return { x, y };
};

export const loadSurface = (art: Textures, file: string) => art.prepare(file, async () => {
  const response = await fetch(`/images/arena/${file}`, { signal: art.signal });
  if (!response.ok) throw new Error(`${response.status} loading ${file}`);

  if (typeof ImageDecoder === "undefined") {
    const bitmap = await createImageBitmap(await response.blob(), { colorSpaceConversion: "none" });
    const { width, height } = bitmap;
    const ctx = new OffscreenCanvas(width, height).getContext("2d", { willReadFrequently: true })!;
    ctx.drawImage(bitmap, 0, 0);
    bitmap.close();
    return ctx.getImageData(0, 0, width, height);
  }

  const decoder = new ImageDecoder({ type: "image/webp", data: response.body!, colorSpaceConversion: "none" });
  const { image } = await decoder.decode();
  try {
    const sheet = new ImageData(image.displayWidth, image.displayHeight);
    await image.copyTo(sheet.data, { format: "RGBA" });
    return sheet;
  } finally {
    image.close();
    decoder.close();
  }
});

export const loadRelief = async (art: Textures, name: string) => {
  const [sheet, height] = await Promise.all([loadSurface(art, `${name}.webp`), loadSurface(art, `${name}-height.webp`)]);
  if (!sheet || !height) return;

  for (let i = 0; i < sheet.data.length; i += 4) sheet.data[i + 3] = height.data[i];
  return sheet;
};

export const cutCel = (sheet: ImageData, frame: number, width: number, height: number) => {
  const columns = sheet.width / width;
  const x = (frame % columns) * width;
  const y = Math.floor(frame / columns) * height;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let row = 0; row < height; row++) {
    const start = ((y + row) * sheet.width + x) * 4;
    data.set(sheet.data.subarray(start, start + width * 4), row * width * 4);
  }
  return data;
};

export const decodeSurface = (sheet: ImageData, paletteSize: number, frame = 0, width = sheet.width, height = sheet.height) => {
  const data = cutCel(sheet, frame, width, height);

  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 2] >= paletteSize) data[i + 2] = 0;
    const nx = data[i] - normal;
    const ny = data[i + 1] - normal;
    data[i + 3] = Math.sqrt(Math.max(0, normal ** 2 - nx * nx - ny * ny));
  }
  return data;
};

export const inkPalette = (colours: number[][], ink: number, interior = ink) =>
  Array.from({ length: 10 }, (_, coverage) =>
    colours.map((shades, material) =>
      [...shades, 0xffbe68].map((rgb) => {
        const line = material ? interior : ink;
        const channel = (shift: number) => {
          const base = (rgb >> shift) & 255;
          return base + ((((line >> shift) & 255) - base) * coverage) / 9;
        };
        const rgba = new Uint8ClampedArray([channel(16), channel(8), channel(0), material ? 255 : (255 * coverage) / 9]);
        return new Uint32Array(rgba.buffer)[0];
      }),
    ),
  ).flat();
