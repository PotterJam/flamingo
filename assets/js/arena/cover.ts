import { layer, soften, type Lighting } from "./office";
import { createProps } from "./props";
import { createDebris } from "./debris";
import type { Level } from "./protocol";
import type { Textures } from "./textures";

export const createCover = (world: Level, lighting: Lighting, art: Textures) => {
  const { width, height, pieces } = world;
  const props = createProps(world, lighting);
  const contact = layer(width, height);
  const casts = layer(width, height);
  const shadows = world.level === "twilight_tower" ? layer(width, height) : casts;
  const debris = createDebris(world, lighting, art);
  let damage: Record<number, number> = {};
  let broken = new Map<number, number>();
  let textures: Record<string, ImageBitmap | undefined> | undefined;
  let revision = 0;

  const paint = (recast = true) => {
    if (!textures) return;
    revision++;
    props.paint(textures, damage);
    contact.clearRect(0, 0, width, height);
    props.draw(contact, broken, "furniture");
    props.draw(contact, broken, "partitions");

    if (recast) {
      shadows.clearRect(0, 0, width, height);
      props.draw(shadows, broken, "shadows");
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
    ctx.drawImage(contact.canvas, 1, 3);
    ctx.restore();
  };

  return {
    props, casts: casts.canvas, contact: contact.canvas,
    get revision() { return revision; },
    get broken() { return broken; },
    get ready() {
      return !!textures && lighting.revision > 0;
    },
    furniture: (ctx: CanvasRenderingContext2D) => props.draw(ctx, broken, "furniture"),
    partitions: (ctx: CanvasRenderingContext2D) => props.draw(ctx, broken, "partitions"),
    update, drawShadows, drawDebris: debris.draw,
  };
};
