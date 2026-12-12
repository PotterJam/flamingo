import { layer, load, type Lighting } from "./office";
import { createDebris } from "./debris";
import type { World } from "./protocol";

export const createCover = (world: World, lighting: Lighting) => {
  const { width, height, pieces } = world;
  const cover = layer(width, height);
  const debris = createDebris(world, lighting);
  let damage: Record<number, number> = {};
  let broken = new Map<number, number>();
  let textures: Record<string, HTMLImageElement> = {};
  const paint = () => {
    cover.clearRect(0, 0, width, height);
    pieces.forEach(({ x, y, w: wide, h: high, c, s, material, hits }, id) => {
      if (material === "concrete" || broken.has(id)) return;
      const glass = material === "glass";
      const image = textures[material];
      cover.save();
      cover.transform(c, s, -s, c, x, y);
      cover.translate(-wide / 2, -high / 2);
      if (!glass && material !== "wood" && image && hits) {
        const frame = image.height / hits;
        cover.drawImage(image, 0, (damage[id] ?? 0) * frame, image.width, frame, 0, 0, wide, high);
        cover.globalCompositeOperation = "source-atop";
      } else {
        cover.fillStyle = glass ? "#67d9ff44" : "#543736";
        cover.fillRect(0, 0, wide, high);
        if (image) {
          const half = image.width / 2;
          const frame = glass ? image.height : image.height / 2;
          cover.drawImage(image, (id % 2) * half, (damage[id] ?? 0) * frame, half, frame, 0, 0, wide, high);
        }
        cover.fillStyle = "#14152d88";
        cover.fillRect(0, 0, 1, high);
      }
      cover.fillStyle = glass ? "#1c537526" : "#10173c55";
      cover.fillRect(0, 0, wide, high);
      cover.restore();
    });
  };
  const materials = new Map(pieces.map((p) => [p.material, p.hits]));
  materials.delete("concrete");
  const images = Array.from(materials, async ([name, hits]) => {
    const file = name === "glass" ? "wall-glass" : hits === 1 ? name : `${name}-stages`;
    return [name, await load(file)] as const;
  });
  Promise.all(images).then((loaded) => {
    textures = Object.fromEntries(loaded);
    paint();
  });

  const update = (ids: Map<number, number>, hits: Record<number, number>, animate: boolean) => {
    damage = hits;
    const restored = [...broken].some(([id, direction]) => ids.get(id) !== direction);
    if (restored) debris.clear();
    for (const [id, direction] of ids) {
      if (!broken.has(id)) debris.scatter(id, direction, animate);
      else if (restored) debris.scatter(id, direction, false);
    }
    broken = ids;
    paint();
  };
  const draw = (ctx: CanvasRenderingContext2D) => {
    debris.draw(ctx);
    ctx.save();
    ctx.globalCompositeOperation = "multiply";
    ctx.globalAlpha = 0.55;
    ctx.drawImage(cover.canvas, 2, 7);
    ctx.restore();
  };
  return { canvas: cover.canvas, update, draw };
};
