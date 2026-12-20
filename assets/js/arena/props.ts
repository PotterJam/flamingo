import { layer, walnut, type Lighting } from "./office";
import type { Level } from "./protocol";

const scale = 4;

const overlaps = (a: DOMRect, b: DOMRect) => a.right >= b.left && a.left <= b.right && a.bottom >= b.top && a.top <= b.bottom;

export const createProps = ({ pieces, level }: Level, lighting: Lighting) => {
  const tiles = pieces.flatMap((piece, id) => {
    const { material, blocks_view, w, h } = piece;
    if (material === "concrete") return [];

    const wall = material === "glass" || material === "wood";
    const pass = material === "glass" || (wall && blocks_view) ? "partitions" : "furniture";
    const wide = Math.ceil((w + (wall ? 0.6 : 0)) * scale);
    const high = Math.ceil(h * scale);
    const dx = (Math.abs(piece.c) * wide + Math.abs(piece.s) * high) / (2 * scale) + 1;
    const dy = (Math.abs(piece.s) * wide + Math.abs(piece.c) * high) / (2 * scale) + 1;
    const bounds = new DOMRect(piece.x - dx, piece.y - dy, dx * 2, dy * 2);
    const light = lighting.at(piece.x, piece.y);
    return [{ piece, id, pass, wide, high, bounds, light, page: 0, left: 0, top: 0, revision: -1, stage: 0 }];
  });

  const limit = 4096;
  const heights = [0];
  let left = 0, top = 0, page = 0;
  for (const tile of [...tiles].sort((a, b) => b.high - a.high)) {
    if (left + tile.wide > limit) {
      left = 0;
      top = heights[page] + 2;
    }
    if (top + tile.high > limit) {
      top = 0;
      heights[++page] = 0;
    }
    tile.page = page;
    tile.left = left;
    tile.top = top;
    left += tile.wide + 2;
    heights[page] = Math.max(heights[page], top + tile.high);
  }
  const sheets = heights.map(height => layer(limit, height, { willReadFrequently: true }));

  const lit = new Map<number, HTMLCanvasElement>();
  const paint = (images: Record<string, ImageBitmap | undefined>, damage: Record<number, number>, revision: number, light?: DOMRect) => {
    for (const tile of tiles) {
      const { id, piece, left, top, wide, high } = tile;
      const stage = damage[id] ?? 0;
      if (lit.size && light && overlaps(tile.bounds, light)) lit.delete(id);
      if (tile.revision >= 0 && tile.stage === stage) continue;
      lit.delete(id);
      tile.revision = revision;
      tile.stage = stage;

      const { material, hits, sprite } = piece;
      const image = images[sprite ?? material];
      const sheet = sheets[tile.page];
      sheet.save();
      sheet.translate(left, top);
      sheet.beginPath();
      sheet.rect(0, 0, wide, high);
      sheet.clip();
      sheet.clearRect(0, 0, wide, high);
      if (material === "glass") {
        const edge = sheet.createLinearGradient(0, 0, 0, high);
        edge.addColorStop(0, "#19264b");
        edge.addColorStop(0.14, "#63dbea");
        edge.addColorStop(0.22, "#c8ffff");
        edge.addColorStop(0.58, "#389ac5");
        edge.addColorStop(0.85, "#205e87");
        edge.addColorStop(1, "#151c3d");
        sheet.fillStyle = edge;
        sheet.fillRect(0, 0, wide, high);
        const glint = (id * 0.618) % 1;
        if (glint < 0.48) {
          sheet.transform(1, 0, -0.85, 1, wide * (0.24 + glint), 0);
          sheet.fillStyle = "#e2ffff88";
          sheet.fillRect(0, 3, 4, high - 7);
          sheet.fillRect(8, 3, 6 + glint * 42, high - 7);
        }
      } else if (material === "wood") {
        const timber = level === "santas_grotto";
        if (image) {
          const half = image.width / 2;
          const row = image.height / 4;
          const start = stage ? (id % 2) * half : id * 73 % half;
          sheet.drawImage(image, start, (timber ? stage : stage + 2) * row, half, row, 0, 0, wide, high);
        } else {
          sheet.fillStyle = timber ? walnut : "#dad7d5";
          sheet.fillRect(0, 0, wide, high);
        }
      } else if (image && hits) {
        const frame = image.height / hits;
        if (sprite === "terrace-seat" && id % 2) sheet.transform(-1, 0, 0, 1, wide, 0);
        sheet.drawImage(image, 0, stage * frame, image.width, frame, 0, 0, wide, high);
        sheet.globalCompositeOperation = "source-atop";
        sheet.fillStyle = "#14104331";
        sheet.fillRect(0, 0, wide, high);
      } else if (hits) {
        sheet.fillStyle = "#25294c";
        sheet.fillRect(0, 0, wide, high);
        sheet.fillStyle = "#69668b";
        sheet.fillRect(8, 8, wide - 16, high - 16);
      }

      sheet.restore();
    }
  };

  const stamp = (ctx: CanvasRenderingContext2D, tile: typeof tiles[number], x: number, y: number, shade = false) => {
    const { piece: { c, s }, left, top, wide, high } = tile;
    const sheet = sheets[tile.page];
    ctx.save();
    ctx.transform(c / scale, s / scale, -s / scale, c / scale, x, y);
    if (shade) {
      let image = lit.get(tile.id);
      if (!image) {
        const brush = layer(wide, high);
        brush.drawImage(sheet.canvas, left, top, wide, high, 0, 0, wide, high);
        brush.globalCompositeOperation = "source-atop";
        brush.globalAlpha = 0.63;
        brush.setTransform(scale * c, -scale * s, scale * s, scale * c, wide / 2, high / 2);
        brush.drawImage(lighting.spill, -x, -y);
        image = brush.canvas;
        lit.set(tile.id, image);
      }
      ctx.drawImage(image, -wide / 2, -high / 2);
    } else {
      ctx.drawImage(sheet.canvas, left, top, wide, high, -wide / 2, -high / 2, wide, high);
    }
    ctx.restore();
  };

  const draw = (ctx: CanvasRenderingContext2D, broken: Map<number, number>, pass: "furniture" | "partitions" | "shadows", area?: DOMRect) => {
    for (const tile of tiles) {
      if (broken.has(tile.id) || (area && !overlaps(tile.bounds, area))) continue;
      const { x, y, sprite } = tile.piece;
      if (pass === "shadows") {
        if (!sprite) continue;
        const light = tile.light;
        const reach = 3 + 13 * light.strength;
        for (const d of [reach / 2, reach]) stamp(ctx, tile, x - light.x * d, y - light.y * d);
      } else if (pass === tile.pass) {
        stamp(ctx, tile, x, y, !area);
      }
    }
  };

  return { paint, draw, tiles, sheets: sheets.map(sheet => sheet.canvas), scale, clearLightingCache: () => lit.clear() };
};
