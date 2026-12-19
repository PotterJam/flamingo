import { layer, region, soften, type Lighting } from "./office";
import { createProps } from "./props";
import { createDebris } from "./debris";
import type { Level } from "./protocol";
import type { Textures } from "./textures";

export const createCover = (world: Level, lighting: Lighting, art: Textures) => {
  const { width, height, pieces } = world;
  const props = createProps(world, lighting);
  const contact = layer(width, height);
  const casts = layer(width, height);
  const full = new DOMRect(0, 0, width, height);
  const debris = createDebris(world, lighting, art);
  let damage: Record<number, number> = {};
  let broken = new Map<number, number>();
  let textures: Record<string, ImageBitmap | undefined> | undefined;
  let revision = 0;

  let dirty: DOMRect | undefined;
  const paint = (area: DOMRect, light?: DOMRect) => {
    if (!textures) return;
    revision++;
    dirty = dirty ? region(world, [dirty, area]) : area;
    props.paint(textures, damage, revision, light);
    const { x, y, width: w, height: h } = area;
    contact.save();
    contact.beginPath();
    contact.rect(x, y, w, h);
    contact.clip();
    contact.clearRect(x, y, w, h);
    props.draw(contact, broken, "furniture", area);
    props.draw(contact, broken, "partitions", area);
    contact.restore();

    const padded = region(world, [area], 12);
    const shadows = layer(padded.width, padded.height);
    shadows.save();
    shadows.translate(-padded.x, -padded.y);
    props.draw(shadows, broken, "shadows", region(world, [padded], 16));
    shadows.globalCompositeOperation = "source-in";
    shadows.fillStyle = "#100f35";
    shadows.fillRect(padded.x, padded.y, padded.width, padded.height);
    shadows.restore();
    if (world.level === "twilight_tower") soften(shadows, 3);
    casts.save();
    casts.beginPath();
    casts.rect(x, y, w, h);
    casts.clip();
    casts.clearRect(x, y, w, h);
    casts.drawImage(shadows.canvas, padded.x, padded.y);
    shadows.canvas.width = 0;

    pieces.forEach(({ x, y, c, s, w, h, material }, id) => {
      if (material !== "glass" || broken.has(id)) return;
      const reach = w / 2 + h / 2 + 16;
      if (x + reach < area.left || x - reach > area.right || y + reach < area.top || y - reach > area.bottom) return;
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
    casts.restore();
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
    paint(full, full);
  });
  lighting.ready.then(() => {
    if (textures && !art.signal.aborted) paint(full, full);
  });

  const update = (ids: Map<number, number>, hits: Record<number, number>, animate: boolean) => {
    if (textures && !ids.size && !broken.size && !Object.keys(hits).length && !Object.keys(damage).length) return;

    const restored = [...broken].some(([id, direction]) => ids.get(id) !== direction);
    if (restored) debris.clear();
    for (const [id, direction] of ids) {
      if (!broken.has(id)) debris.scatter(id, direction, animate);
      else if (restored) debris.scatter(id, direction, false);
    }
    const light = lighting.update(ids);
    const changes = props.tiles.filter(({ id }) => damage[id] !== hits[id] || broken.has(id) !== ids.has(id)).map(tile => tile.bounds);
    if (light) changes.push(light);
    damage = hits;
    broken = ids;
    if (changes.length) paint(region(world, changes, 28), light);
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
    takeDamage() {
      const area = dirty;
      dirty = undefined;
      return area;
    },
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
