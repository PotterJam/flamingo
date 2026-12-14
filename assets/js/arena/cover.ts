import { layer, soften, walnut, type Lighting } from "./office";
import { createDebris } from "./debris";
import type { Level } from "./protocol";
import type { Textures } from "./textures";

export const createCover = (world: Level, lighting: Lighting, art: Textures) => {
  const { width, height, pieces } = world;
  const furniture = layer(width, height);
  const partitions = layer(width, height);
  const casts = layer(width, height);
  const shadows = world.level === "twilight_tower" ? layer(width, height) : casts;
  const debris = createDebris(world, lighting, art);
  let damage: Record<number, number> = {};
  let broken = new Map<number, number>();
  let textures: Record<string, ImageBitmap | undefined> | undefined;

  const paint = (recast = true) => {
    furniture.clearRect(0, 0, width, height);
    partitions.clearRect(0, 0, width, height);
    if (recast) shadows.clearRect(0, 0, width, height);

    pieces.forEach((piece, id) => {
      const { x, y, w: wide, h: high, c, s, material, hits } = piece;
      if (material === "concrete" || broken.has(id)) return;
      const glass = material === "glass";
      const cover = glass || (material === "wood" && piece.blocks_view) ? partitions : furniture;
      const image = textures?.[piece.sprite ?? material];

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
        const timber = world.level === "santas_grotto";
        cover.fillStyle = timber ? walnut : "#dad7d5";
        cover.fillRect(-0.5, 0, wide + 1, high);
        if (timber) {
          cover.fillStyle = "#694645";
          cover.fillRect(0, 2, wide - 1, high - 4);
          cover.fillStyle = "#986756";
          cover.fillRect(1, 2, wide - 2, 1);
          cover.fillStyle = "#503238";
          cover.fillRect(3, high * 0.6, wide * 0.65, 1);
        }
        if (damage[id] && image) {
          const half = image.width / 2;
          cover.drawImage(image, (id % 2) * half, 0, half, image.height, 0, 0, wide, high);
        }
      } else if (image && hits) {
        const frame = image.height / hits;
        const top = (damage[id] ?? 0) * frame;
        if (recast) {
          const light = lighting.at(x, y);
          const reach = 3 + 13 * light.strength;
          shadows.save();
          for (const d of [reach / 2, reach]) {
            shadows.setTransform(c, s, -s, c, x - light.x * d, y - light.y * d);
            shadows.drawImage(image, 0, top, image.width, frame, -wide / 2, -high / 2, wide, high);
          }
          shadows.restore();
        }

        cover.drawImage(image, 0, top, image.width, frame, 0, 0, wide, high);
        cover.globalCompositeOperation = "source-atop";
        cover.fillStyle = "#10173c45";
        cover.fillRect(0, 0, wide, high);
      } else if (hits) {
        cover.fillStyle = "#25294c";
        cover.fillRect(0, 0, wide, high);
        cover.fillStyle = "#69668b";
        cover.fillRect(2, 2, wide - 4, high - 4);
      }
      cover.restore();
    });

    if (recast) {
      shadows.save();
      shadows.globalCompositeOperation = "source-in";
      shadows.fillStyle = "#100f35";
      shadows.fillRect(0, 0, width, height);
      shadows.restore();
      if (shadows !== casts) soften(shadows, 3);
    }
    if (shadows !== casts) {
      casts.globalCompositeOperation = "copy";
      casts.drawImage(shadows.canvas, 0, 0);
      casts.globalCompositeOperation = "source-over";
    }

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
    return [name, await art.load(file)] as const;
  });
  Promise.all(images).then((loaded) => {
    if (art.signal.aborted) return;
    textures = Object.fromEntries(loaded);
    paint();
  });
  lighting.ready.then(() => {
    if (textures && !art.signal.aborted) paint();
  });

  const update = (ids: Map<number, number>, hits: Record<number, number>, animate: boolean) => {
    if (textures && !ids.size && !broken.size && !Object.keys(hits).length && !Object.keys(damage).length) return;

    const restored = [...broken].some(([id, direction]) => ids.get(id) !== direction);
    if (restored) debris.clear();
    for (const [id, direction] of ids) {
      if (!broken.has(id)) debris.scatter(id, direction, animate);
      else if (restored) debris.scatter(id, direction, false);
    }
    const revision = lighting.revision;
    lighting.update(ids);
    const recast = shadows === casts || revision !== lighting.revision || pieces.some(({ material }, id) =>
      material !== "glass" && material !== "wood" && material !== "concrete" &&
      (damage[id] !== hits[id] || broken.has(id) !== ids.has(id)),
    );
    damage = hits;
    broken = ids;
    paint(recast);
  };

  const drawShadows = (ctx: CanvasRenderingContext2D) => {
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.drawImage(casts.canvas, 0, 0);
    ctx.globalCompositeOperation = "multiply";
    ctx.drawImage(furniture.canvas, 1, 3);
    ctx.drawImage(partitions.canvas, 1, 3);
    ctx.restore();
  };

  return { furniture: furniture.canvas, partitions: partitions.canvas, update, drawShadows, drawDebris: debris.draw };
};
