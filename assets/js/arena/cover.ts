import { layer, load, type Lighting } from "./office";
import { createDebris } from "./debris";
import type { World } from "./protocol";

export const createCover = (world: World, lighting: Lighting) => {
  const { width, height, pieces } = world;
  const furniture = layer(width, height);
  const partitions = layer(width, height);
  const casts = layer(width, height);
  const debris = createDebris(world, lighting);
  let damage: Record<number, number> = {};
  let broken = new Map<number, number>();
  let textures: Record<string, HTMLImageElement> = {};

  const paint = () => {
    furniture.clearRect(0, 0, width, height);
    partitions.clearRect(0, 0, width, height);
    casts.clearRect(0, 0, width, height);

    pieces.forEach((piece, id) => {
      const { x, y, w: wide, h: high, c, s, material, hits } = piece;
      if (material === "concrete" || broken.has(id)) return;
      const glass = material === "glass";
      const cover = glass || (material === "wood" && piece.blocks_view) ? partitions : furniture;
      const image = textures[piece.sprite ?? material];

      cover.save();
      cover.transform(c, s, -s, c, x, y);
      cover.translate(-wide / 2, -high / 2);
      if (glass) {
        const pane = cover.createLinearGradient(0, 0, 0, high);
        pane.addColorStop(0, "#27374b");
        pane.addColorStop(0.28, "#c4eff5");
        pane.addColorStop(0.55, "#7eb2c8");
        pane.addColorStop(1, "#304358");
        cover.fillStyle = pane;
        cover.fillRect(-0.5, 0, wide + 1, high);
      } else if (material === "wood") {
        cover.fillStyle = "#dad7d5";
        cover.fillRect(-0.5, 0, wide + 1, high);
        if (damage[id] && image) {
          const half = image.width / 2;
          cover.drawImage(image, (id % 2) * half, 0, half, image.height, 0, 0, wide, high);
        }
      } else if (image && hits) {
        const frame = image.height / hits;
        const top = (damage[id] ?? 0) * frame;
        const light = lighting.at(x, y);
        const reach = 3 + 13 * light.strength;

        casts.save();
        for (const d of [reach / 2, reach]) {
          casts.setTransform(c, s, -s, c, x - light.x * d, y - light.y * d);
          casts.drawImage(image, 0, top, image.width, frame, -wide / 2, -high / 2, wide, high);
        }
        casts.restore();

        cover.drawImage(image, 0, top, image.width, frame, 0, 0, wide, high);
        cover.globalCompositeOperation = "source-atop";
        cover.fillStyle = "#10173c45";
        cover.fillRect(0, 0, wide, high);
      }
      cover.restore();
    });

    casts.save();
    casts.globalCompositeOperation = "source-in";
    casts.fillStyle = "#100f35";
    casts.fillRect(0, 0, width, height);
    casts.restore();

    pieces.forEach(({ x, y, c, s, w, h, material }, id) => {
      if (material !== "glass" || broken.has(id)) return;
      const light = lighting.at(x, y);
      if (!light.strength) return;

      const normal = light.y * c - light.x * s;
      casts.save();
      casts.transform(c, s, -s, c, x, y);
      casts.globalAlpha = Math.abs(normal) * light.strength;
      casts.scale(1, normal > 0 ? -1 : 1);
      casts.translate(0, h / 2);
      const gleam = casts.createLinearGradient(0, 0, 0, 16);
      gleam.addColorStop(0, "#9af8ff");
      gleam.addColorStop(1, "#69baff00");
      casts.fillStyle = gleam;
      casts.fillRect(-w / 2, 0, w, 16);
      casts.restore();
    });

    for (const cover of [furniture, partitions]) {
      cover.save();
      cover.globalCompositeOperation = "source-atop";
      cover.drawImage(lighting.spill, 0, 0);
      cover.restore();
    }
  };

  const sprites = new Map(pieces.map((p) => [p.sprite ?? p.material, p.hits]));
  sprites.delete("concrete");
  sprites.delete("glass");
  const images = Array.from(sprites, async ([name, hits]) => {
    const file = name === "wood" ? "wall-damage" : hits === 1 ? name : `${name}-stages`;
    return [name, await load(file)] as const;
  });
  Promise.all([Promise.all(images), lighting.ready]).then(([loaded]) => {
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
    lighting.update(ids);
    paint();
  };

  const draw = (ctx: CanvasRenderingContext2D) => {
    ctx.globalAlpha = 0.55;
    ctx.drawImage(casts.canvas, 0, 0);
    ctx.globalAlpha = 1;
    debris.draw(ctx);
    ctx.save();
    ctx.globalCompositeOperation = "multiply";
    ctx.globalAlpha = 0.55;
    ctx.drawImage(furniture.canvas, 1, 3);
    ctx.drawImage(partitions.canvas, 1, 3);
    ctx.restore();
  };
  return { furniture: furniture.canvas, partitions: partitions.canvas, update, draw };
};
