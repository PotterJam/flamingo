import type { Level } from "./protocol";
import type { Textures } from "./textures";
import { createLamps } from "./lamps";

export const walnut = "#49333a";

export const layer = (width: number, height: number, options?: CanvasRenderingContext2DSettings) =>
  Object.assign(document.createElement("canvas"), { width, height }).getContext("2d", options)!;

export const soften = (ctx: CanvasRenderingContext2D, radius: number) => {
  ctx.save();
  ctx.globalCompositeOperation = "copy";
  ctx.filter = `blur(${radius}px)`;
  ctx.drawImage(ctx.canvas, 0, 0);
  ctx.restore();
};

export type Lighting = ReturnType<typeof office>["lighting"];

export const region = ({ width, height }: Level, areas: Pick<DOMRect, "left" | "right" | "top" | "bottom">[], pad = 0) => {
  const x = Math.max(0, Math.floor(Math.min(...areas.map(a => a.left)) - pad));
  const y = Math.max(0, Math.floor(Math.min(...areas.map(a => a.top)) - pad));
  const right = Math.min(width, Math.ceil(Math.max(...areas.map(a => a.right)) + pad));
  const bottom = Math.min(height, Math.ceil(Math.max(...areas.map(a => a.bottom)) + pad));
  return new DOMRect(x, y, right - x, bottom - y);
};

export function office(world: Level, { load, signal }: Textures) {
  const { width, height, pieces } = world;
  const grotto = world.level === "santas_grotto";
  const floor = layer(width, height, { willReadFrequently: true }),
    walls = layer(width, height),
    spill = layer(width, height, { willReadFrequently: true });
  let lights: HTMLCanvasElement | null = null;
  let fittings: ((ctx: CanvasRenderingContext2D) => void) | undefined;
  let facade: ((ctx: CanvasRenderingContext2D) => void) | undefined;
  const { lamps, fixtures, paint, at, update } = createLamps(world);
  const lit = layer(width, height, { willReadFrequently: true });
  let revision = 0;

  const relight = (area = new DOMRect(0, 0, width, height)) => {
    revision++;
    const padded = region(world, [area], 18);
    const glow = layer(padded.width, padded.height, { willReadFrequently: true });
    glow.save();
    glow.translate(-padded.x, -padded.y);
    paint(glow, padded);
    glow.restore();
    soften(glow, 5);
    glow.translate(-padded.x, -padded.y);
    glow.globalCompositeOperation = "source-atop";
    glow.fillStyle = spill.fillStyle;
    glow.fillRect(area.x, area.y, area.width, area.height);
    const { x, y, width: w, height: h } = area;
    const patch = layer(w, h, { willReadFrequently: true });
    patch.drawImage(floor.canvas, x, y, w, h, 0, 0, w, h);
    patch.globalCompositeOperation = "screen";
    patch.globalAlpha = 0.88;
    patch.drawImage(glow.canvas, padded.x - x, padded.y - y);
    patch.globalCompositeOperation = "soft-light";
    patch.globalAlpha = grotto ? 0.1 : 0.09;
    patch.fillStyle = "#ff8936";
    patch.fillRect(0, 0, w, h);
    lit.save();
    lit.filter = grotto ? "saturate(125%)" : "saturate(140%)";
    lit.drawImage(patch.canvas, x, y);
    lit.restore();
    lit.save();
    lit.beginPath();
    lit.rect(x, y, w, h);
    lit.clip();
    lit.globalAlpha = 0.58;
    fittings?.(lit);
    lit.restore();
    spill.save();
    spill.clearRect(x, y, w, h);
    spill.globalAlpha = grotto ? 0.34 : 0.33;
    spill.drawImage(glow.canvas, x - padded.x, y - padded.y, w, h, x, y, w, h);
    spill.restore();
    patch.canvas.width = glow.canvas.width = 0;
  };

  floor.fillStyle = "#16172c";
  floor.fillRect(0, 0, width, height);
  walls.fillStyle = grotto ? walnut : "#f2eee6";
  walls.beginPath();
  for (const { material, x, y, c, s, w, h, inward, blocks_view } of pieces) {
    if (material !== "concrete" || blocks_view === false) continue;
    if (inward) {
      walls.lineWidth = h;
      walls.lineTo(x - c * w / 2, y - s * w / 2);
      continue;
    }
    walls.save();
    walls.transform(c, s, -s, c, x, y);
    walls.fillRect(-w / 2, -h / 2, w, h);
    walls.restore();
  }
  walls.closePath();
  walls.strokeStyle = walls.fillStyle;
  walls.stroke();

  const floors = new Map<string, Promise<ImageBitmap | undefined>>();
  for (const { texture } of world.floors) {
    if (!floors.has(texture)) floors.set(texture, load(`floor-${texture}`));
  }
  const tiles = Promise.all(world.floors.map(async ({ texture, points }) => {
    const path = new Path2D();
    for (const [x, y] of points) path.lineTo(x, y);
    floor.fillStyle = grotto ? walnut : "#44455c";
    floor.fill(path);
    return { path, image: await floors.get(texture) };
  })).then((tiles) => {
    if (signal.aborted) return;
    for (const { path, image } of tiles) {
      if (!image) continue;
      const pattern = floor.createPattern(image, "repeat")!;
      pattern.setTransform(new DOMMatrix().scale(60 / image.width, 60 / image.height));
      floor.fillStyle = pattern;
      floor.fill(path);
    }
  });

  const decals = world.decals.filter(({ sprite }) => sprite !== "linear" && sprite !== "globe");
  const names = new Set(decals.map(({ sprite }) => sprite));
  const sprites = Array.from(names, async name => [name, await load(name)] as const);
  const ready = Promise.all([Promise.all(sprites), tiles])
    .then(([loaded]) => {
      if (signal.aborted) return;
      const images = Object.fromEntries(loaded);
      function drawDecal(layer: CanvasRenderingContext2D, { sprite, at, angle, size: [w, h] }: Level["decals"][number]) {
        const image = images[sprite];
        if (!image) return;

        const fence = sprite.startsWith("fence");
        const ctx = fence ? walls : layer;
        ctx.save();
        ctx.translate(...at);
        ctx.rotate(angle * Math.PI / 180);
        if (fence) ctx.clearRect(-w / 2, -h / 2, w, h);

        const width = sprite === "bay-window" ? w + 4 : w;
        ctx.drawImage(image, -width / 2, -h / 2, width, h);
        ctx.restore();
      }
      const windows = decals.filter(({ sprite }) =>
        ["bay-window", "elevators", "threshold", "shutter", "post-lantern"].includes(sprite),
      );
      const fixturesOnFloor = decals.filter(({ sprite }) =>
        (!grotto && sprite === "sconce") ||
        ["hearth", "range", "dresser", "spares", "pantry", "mudroom", "striplight", "garland", "pipes"].includes(sprite),
      );
      for (const decal of decals) {
        if (!windows.includes(decal) && !fixturesOnFloor.includes(decal)) drawDecal(floor, decal);
      }
      for (const { material, x, y, c, s, w, h, blocks_view } of pieces) {
        if (material !== "concrete" || blocks_view !== false) continue;
        floor.save();
        floor.transform(c, s, -s, c, x, y);
        floor.shadowColor = "#24213799";
        floor.shadowOffsetY = 5;
        floor.fillStyle = "#b28460";
        floor.fillRect(-w / 2, -h / 2, w, h);
        floor.shadowOffsetY = 0;
        floor.fillStyle = "#ffdfae";
        floor.fillRect(-w / 2, 2 - h / 2, w, h - 4);
        floor.restore();
      }

      walls.save();
      walls.globalCompositeOperation = "destination-over";
      walls.shadowColor = grotto ? "#181625" : "#63617b";
      walls.shadowOffsetY = 4;
      walls.drawImage(walls.canvas, 0, 0);
      walls.restore();

      floor.save();
      floor.shadowColor = "#0c0f2edb";
      floor.shadowBlur = 22;
      floor.drawImage(walls.canvas, 0, 0);
      floor.restore();
      let seed = 21;
      const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      const shade = grotto ? 0.62 : 0.68;

      const grain = layer(512, 512);
      const strokes = 45000 * (512 + 25) * (512 + 3) / (width * height);
      for (let i = 0; i < strokes; i++) {
        const x = random() * (512 + 25) - 25,
          y = random() * (512 + 3) - 3;
        grain.globalAlpha = 0.08 * random();
        grain.strokeStyle = random() > 0.5 ? "#fff2db" : "#25294c";
        grain.lineWidth = random() * 3;
        grain.beginPath();
        grain.moveTo(x, y);
        grain.lineTo(x + random() * 25, y + random() * 3);
        grain.stroke();
      }

      for (const ctx of [floor, walls]) {
        ctx.save();
        ctx.globalCompositeOperation = "source-atop";
        ctx.fillStyle = ctx.createPattern(grain.canvas, "repeat")!;
        ctx.fillRect(0, 0, width, height);
        ctx.globalAlpha = ctx === floor ? shade : 0.11;
        ctx.fillStyle = "#0d1c49";
        ctx.fillRect(0, 0, width, height);
        ctx.restore();
      }
      fittings = ctx => {
        for (const decal of fixturesOnFloor) drawDecal(ctx, decal);
      };
      facade = ctx => {
        for (const decal of windows) drawDecal(ctx, decal);
      };
      fittings(floor);

      const glow = layer(width / 2, height / 2);
      glow.scale(0.5, 0.5);
      glow.fillStyle = "black";
      glow.fillRect(0, 0, width, height);
      glow.globalCompositeOperation = "lighten";
      for (const { x, y, angle, light, sprite } of lamps) {
        if (sprite === "bay-window" || sprite === "linear" || sprite === "globe") continue;
        if (fixtures) {
          walls.save();
          walls.translate(x, y);
          walls.rotate(angle);
          walls.fillStyle = "#353144";
          walls.fillRect(-26, -6, 52, 12);
          walls.fillStyle = light === "cold" ? "#5bccff" : "#ffb247";
          walls.fillRect(-22, -3, 44, 6);
          walls.fillStyle = light === "cold" ? "#edffff" : "#fffdda";
          walls.fillRect(-19, -2, 38, 4);
          walls.restore();
        }

        glow.save();
        glow.globalAlpha = sprite === "display" ? 0.12 : 0.27;
        glow.translate(x, y);
        glow.rotate(angle);
        glow.scale(sprite === "display" ? 3 : 1.65, 1);
        const bloom = glow.createRadialGradient(0, 0, 0, 0, 0, 44);
        const mask = light === "cold" ? ["#00ecff", "#0026af", "#000035"] : ["#ffec00", "#af2600", "#350000"];
        const core = fixtures ? "white" : mask[0];
        [core, core, ...mask, "black"].forEach((color, i) =>
          bloom.addColorStop([0, 0.065, 0.12, 0.28, 0.65, 1][i], color),
        );
        glow.fillStyle = bloom;
        glow.fillRect(-44, -44, 88, 88);
        glow.restore();
      }
      const brush = layer(512, 512, { willReadFrequently: true });
      for (let i = 0; i < 1280; i++) {
        const x = random() * 512, y = random() * 512;
        brush.strokeStyle = random() > 0.5 ? "#603955" : "#fff2be";
        brush.globalAlpha = 0.04 + random() * 0.09;
        brush.lineWidth = random() ** 2 * 18 + 1;
        brush.beginPath();
        brush.moveTo(x, y);
        brush.lineTo(x + random() * 85, y - random() * 10);
        brush.stroke();
      }
      spill.fillStyle = spill.createPattern(brush.canvas, "repeat")!;
      relight();
      lights = glow.canvas;
    })
    .catch((error) => console.error("Arena office textures unavailable", error));
  return {
    get floor() {
      return lights ? lit.canvas : floor.canvas;
    },
    walls(ctx: CanvasRenderingContext2D) {
      ctx.drawImage(walls.canvas, 0, 0);
      facade?.(ctx);
    },
    get glow() {
      return lights;
    },
    lighting: {
      spill: spill.canvas,
      ready,
      at,
      get revision() {
        return revision;
      },
      update(ids: Map<number, number>) {
        const changed = update(ids);
        if (!changed || !lights) return;
        const area = region(world, [changed], 18);
        relight(area);
        return area;
      },
    },
  };
}
