import type { Lighting } from "./office";

export type Light = ReturnType<Lighting["at"]>;
export const normal = 127.5;

export const localLight = (ctx: CanvasRenderingContext2D, light: Light) => {
  const m = ctx.getTransform();
  const x = (light.x * m.a + light.y * m.b) / Math.hypot(m.a, m.b);
  const y = (light.x * m.c + light.y * m.d) / Math.hypot(m.c, m.d);
  return { x, y };
};

export const decodeSurface = (cel: CanvasRenderingContext2D, image: HTMLImageElement, frame: number) => {
  const { width, height } = cel.canvas;
  const columns = image.width / width;
  cel.drawImage(image, (frame % columns) * width, Math.floor(frame / columns) * height, width, height, 0, 0, width, height);
  const { data } = cel.getImageData(0, 0, width, height);
  for (let i = 0; i < data.length; i += 4) {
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
