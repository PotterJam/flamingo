import { decodeSurface, inkPalette, loadSurface, localLight, normal, type Light } from "./cel";
import { layer } from "./office";
import type { Held } from "./protocol";
import type { Textures } from "./textures";

const ink = 0x19152c;
export const equipmentPalette = inkPalette([
  [ink, ink, ink],
  [0x17142b, 0x37304d, 0x706687],
  [0x353555, 0x697790, 0xc5e1ea],
  [0x8284a1, 0xffe6bf, 0xfffff2],
  [0xa32435, 0xf44522, 0xffab52],
  [0xa34c30, 0xf8ac39, 0xffe89b],
  [0x50223a, 0xa7422b, 0xf48b42],
  [0x464463, 0xa2b4cc, 0xfff7d8],
  [0x151227, 0x151227, 0x151227],
  [0x1f4038, 0x4f803c, 0xb9d873],
  [0x3f6a5c, 0x9abb84, 0xeaf7c4],
], ink);

export const heldRects: Record<Held, [x: number, y: number, w: number, h: number]> = {
  pistol: [-4.75, 13, 9.5, 23],
  shotgun: [-7, 10, 14, 32],
  bat: [-4, 7, 8, 34],
};
export const BAT_HANDLE = 0.36;

const prepare = (image: ImageData) => {
  const { width, height } = image;
  const cel = layer(width, height, { willReadFrequently: true });
  const normals = decodeSurface(image, equipmentPalette.length);
  const output = cel.createImageData(width, height);
  const pixels = new Uint32Array(output.data.buffer);
  let icon: HTMLCanvasElement | undefined;

  const shade = (x: number, y: number, elevation: number, level: number) => {
    const length = normal * Math.hypot(x, y, elevation);
    const cut = (0.28 + (0.5 - level) * 0.18) * length;
    const glint = 0.93 * length;

    for (let i = 0; i < normals.length; i += 4) {
      const index = normals[i + 2];
      if (!index) continue;
      const dot = (normals[i] - normal) * x + (normals[i + 1] - normal) * y + normals[i + 3] * elevation;
      pixels[i >> 2] = equipmentPalette[index][dot < cut ? 0 : dot > glint ? 2 : 1];
    }
  };

  return {
    image,
    get icon() {
      if (!icon) {
        shade(-0.65, -0.76, 0.72, 0.5);
        const hud = layer(width, height);
        hud.putImageData(output, 0, 0);
        icon = hud.canvas;
      }
      return icon;
    },
    lit(ctx: CanvasRenderingContext2D, light: Light) {
      const { x, y } = localLight(ctx, light);
      shade(x, y, light.elevation, light.level);
      cel.putImageData(output, 0, 0);
      return cel.canvas;
    },
  };
};

export const equipment = (art: Textures, name: string) => {
  let model: Equipment | undefined;
  loadSurface(art, `equipment/${name}.webp`).then(sheet => {
    if (sheet) model = prepare(sheet);
  });
  return () => model;
};

export type Equipment = ReturnType<typeof prepare>;
