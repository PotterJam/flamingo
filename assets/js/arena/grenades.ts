import type { Grenade, Player, World } from "./protocol";
import { distance, type Position } from "./rules";
import type { Scene } from "./scene";

const SIZE = 5;

export type Tuning = {
  speed: number; momentum: number; flight: number; air: number; bounce: number;
  body: number | null; slide: number; fuse: number; rest: number;
};

export const predictThrow = (
  world: Pick<World, "pieces" | "hit_radius" | "tick_rate">,
  tuning: Tuning, from: Position, stride: Position, aim: number, players: Player[],
) => {
  const speed = tuning.speed / world.tick_rate;
  const contact = world.hit_radius + SIZE;
  let { x, y } = from;
  let vx = speed * Math.cos(aim) + tuning.momentum * stride.x;
  let vy = speed * Math.sin(aim) + tuning.momentum * stride.y;
  let bounced = false;
  const path = [from];

  const bounce = (normal: Position, keep: number) => {
    const dot = vx * normal.x + vy * normal.y;
    vx = (vx - 2 * dot * normal.x) * keep;
    vy = (vy - 2 * dot * normal.y) * keep;
    bounced = true;
  };

  for (let left = tuning.fuse - 1; left >= 0 && (vx || vy); left--) {
    const normal = { x: 0, y: 0 };
    let hit: { t: number; normal: Position; keep: number } | undefined;

    for (const piece of world.pieces) {
      const t = distance({ x, y }, vx, vy, piece, SIZE, normal);
      if (t <= 1 && t < (hit?.t ?? Infinity)) hit = { t, normal: { ...normal }, keep: tuning.bounce };
    }

    for (const player of tuning.body === null ? [] : players) {
      if (!player.alive) continue;
      const dx = x - player.x;
      const dy = y - player.y;
      const a = vx * vx + vy * vy;
      const b = dx * vx + dy * vy;
      const c = dx * dx + dy * dy - contact * contact;
      const room = b * b - a * c;
      if (c < 0 || b >= 0 || room < 0) continue;
      const t = (-b - Math.sqrt(room)) / a;
      if (t > 1 || t >= (hit?.t ?? Infinity)) continue;
      hit = { t, normal: { x: (dx + vx * t) / contact, y: (dy + vy * t) / contact }, keep: tuning.body! };
    }

    const reach = hit ? hit.t - 0.001 : 1;
    x += vx * reach;
    y += vy * reach;
    path.push({ x, y });

    if (hit) {
      if (bounced) break;
      bounce(hit.normal, hit.keep);
      continue;
    }

    const drag = bounced ? tuning.slide : tuning.air;
    vx *= drag;
    vy *= drag;
    if (vx * vx + vy * vy < 1) break;
    if (left === tuning.fuse - tuning.flight && !bounced) bounce({ x: 0, y: 0 }, tuning.bounce);
  }

  return path;
};

const MUZZLE = 38;

export const drawThrow = (ctx: CanvasRenderingContext2D, path: Position[]) => {
  const legs: { from: Position; angle: number; start: number; end: number }[] = [];
  let length = 0;
  path.slice(1).forEach((to, i) => {
    const from = path[i];
    const angle = Math.atan2(to.y - from.y, to.x - from.x);
    const start = length;
    length += Math.hypot(to.x - from.x, to.y - from.y);
    const leg = legs.at(-1);
    if (leg && Math.cos(angle - leg.angle) > 0.9999) leg.end = length;
    else legs.push({ from, angle, start, end: length });
  });

  for (const { from, angle, start, end } of legs) {
    const near = Math.max(start, MUZZLE);
    if (near >= end) continue;
    const width = (at: number) => 0.4 + 1.2 * (1 - at / length);

    ctx.save();
    ctx.translate(from.x, from.y);
    ctx.rotate(angle);
    ctx.translate(-start, 0);
    const fade = ctx.createLinearGradient(MUZZLE, 0, length, 0);
    fade.addColorStop(0, "#fff1cdcc");
    fade.addColorStop(1, "#fff1cd00");
    ctx.fillStyle = fade;
    ctx.beginPath();
    ctx.moveTo(near, -width(near));
    ctx.lineTo(end, -width(end));
    ctx.lineTo(end, width(end));
    ctx.lineTo(near, width(near));
    ctx.fill();
    ctx.restore();
  }
};

export const drawGrenade = (ctx: CanvasRenderingContext2D, g: Grenade, scene: Scene) => {
  const moving = g.vx !== 0 || g.vy !== 0;
  ctx.save();
  ctx.translate(g.x, g.y);
  ctx.fillStyle = "#1b1035aa";
  ctx.beginPath();
  ctx.ellipse(1, 4, 8, 5, 0, 0, 2 * Math.PI);
  ctx.fill();

  if (moving) {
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

export const blastFrame = (age: number, sheet: HTMLImageElement) => {
  if (age >= end || !sheet.naturalWidth) return;
  const cel = celEnds.findIndex((until) => age < until);
  const size = sheet.naturalWidth / columns;
  const radius = 158 - 44 * Math.exp(-age / 65);
  const alpha = Math.min(1, (end - age) / (end - fadeStart));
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

export const drawBlast = (ctx: CanvasRenderingContext2D, at: Blast, age: number, sheet: HTMLImageElement) => {
  const frame = blastFrame(age, sheet);
  if (!frame) return;
  const { size, radius, alpha, x, y } = frame;
  ctx.save();
  if (at.light.length) {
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
