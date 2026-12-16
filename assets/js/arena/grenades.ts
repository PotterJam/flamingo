import type { Grenade } from "./protocol";
import type { Position } from "./rules";
import type { Scene } from "./scene";

export const drawGrenade = (ctx: CanvasRenderingContext2D, g: Grenade, reduced: boolean, scene: Scene) => {
  const moving = g.vx !== 0 || g.vy !== 0;
  ctx.save();
  ctx.translate(g.x, g.y);
  ctx.fillStyle = "#1b1035aa";
  ctx.beginPath();
  ctx.ellipse(1, 4, 8, 5, 0, 0, 2 * Math.PI);
  ctx.fill();

  if (moving && !reduced) {
    ctx.strokeStyle = "#ffe5a8bb";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-g.vx * 1.6, -g.vy * 1.6);
    ctx.lineTo(0, 0);
    ctx.stroke();
    ctx.rotate(g.fuse * -0.55);
  }

  const grenade = scene.grenade()?.lit(ctx, scene.room.lighting.at(g.x, g.y)) ?? scene.fallbackGrenade;
  ctx.imageSmoothingQuality = "high";
  if (grenade.width) ctx.drawImage(grenade, -9, -12, 18, 22);
  ctx.restore();
};

export const drawScorch = (ctx: CanvasRenderingContext2D, { x, y }: Position) => {
  const soot = ctx.createRadialGradient(x, y, 5, x, y, 64);
  soot.addColorStop(0, "#200f20cf");
  soot.addColorStop(0.5, "#32192a88");
  soot.addColorStop(1, "#35182100");
  ctx.fillStyle = soot;
  ctx.fillRect(x - 64, y - 64, 128, 128);
};

const fadeStart = 335;
const end = 625;
const celEnds = [32, 72, 200, fadeStart, 420, 495, 570, end];
const columns = 4;

export const blastFrame = (age: number, reduced: boolean, sheet: HTMLImageElement) => {
  if (age >= end || !sheet.naturalWidth) return;
  const cel = reduced ? 5 : celEnds.findIndex((until) => age < until);
  const size = sheet.naturalWidth / columns;
  const radius = reduced ? 105 : 158 - 44 * Math.exp(-age / 65);
  const alpha = reduced ? Math.max(0, 0.7 - age / 400) : Math.min(1, (end - age) / (end - fadeStart));
  const light = Math.min(1, (400 - age) / 300);
  const flash = Math.min(1, (225 - age) / 120);
  const reach = 178 + age * 0.42;
  return { size, radius, alpha, light, flash, reach, x: cel % columns * size, y: Math.floor(cel / columns) * size };
};

type Blast = Position & { light: Position[] };

export const blastLight = (ctx: CanvasRenderingContext2D, at: Blast) => {
  const light = ctx.createRadialGradient(at.x, at.y, 40, at.x, at.y, 425);
  light.addColorStop(0, "#fff6c2");
  light.addColorStop(0.36, "#ffac56e0");
  light.addColorStop(0.7, "#ff69224a");
  light.addColorStop(1, "#ff521100");
  ctx.fillStyle = light;
  ctx.beginPath();
  for (const point of at.light) ctx.lineTo(point.x, point.y);
  ctx.fill();
};

export const drawBlast = (ctx: CanvasRenderingContext2D, at: Blast, age: number, reduced: boolean, sheet: HTMLImageElement) => {
  const frame = blastFrame(age, reduced, sheet);
  if (!frame) return;
  const { size, radius, alpha, x, y } = frame;
  ctx.save();
  if (!reduced && at.light.length) {
    ctx.globalCompositeOperation = "screen";
    ctx.globalAlpha = frame.light;
    blastLight(ctx, at);
    ctx.globalCompositeOperation = "source-over";

    if (frame.flash > 0) {
      ctx.save();
      ctx.clip();
      ctx.translate(at.x, at.y);
      ctx.rotate(at.x + at.y);
      ctx.globalAlpha = frame.flash;
      const { reach } = frame;
      ctx.drawImage(sheet, size, 0, size, size, -reach, -reach, reach * 2, reach * 2);
      ctx.restore();
    }
  }

  ctx.translate(at.x, at.y);
  ctx.globalAlpha = alpha;
  ctx.rotate(at.x + at.y);
  ctx.drawImage(sheet, x, y, size, size, -radius, -radius, radius * 2, radius * 2);
  ctx.restore();
};
