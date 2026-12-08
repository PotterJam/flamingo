import type { Gun, Player, World } from "./protocol";
import type { Speck } from "./effects";
import type { Position } from "./rules";

const INK = "#111827";
const YOU = "#f472b6";
const OTHERS = "#a8a29e";
const AIM_LENGTH = 36;
const CROSSHAIR = 13;
const CROSSHAIR_GAP = 6;
const CROSSHAIR_COLOUR = "#fcb316";
const TRACER = "#f59e0b";
const TRACER_TICKS = 4;
const AMMO_SIZE = 56;
const AMMO_MARGIN = 20;
const RELOAD_RADIUS = 18;
const AMMO_SHADOW = 4;
const BANNER_SIZE = 44;
const BLOOD = "#ef4444";
const DRIED = "#b91c1c";
const EYE = 3;
const FOG = "#57534e";
const FOG_BLUR = 3;

const fogLayer = document.createElement("canvas");

export type Tracer = { x1: number; y1: number; x2: number; y2: number; age: number };

const drawPlayer = (
  ctx: CanvasRenderingContext2D,
  world: World,
  player: Player,
  aim: number,
) => {
  if (!player.alive) {
    drawBody(ctx, world, player, aim);
    return;
  }
  ctx.lineWidth = 3;
  ctx.strokeStyle = INK;
  ctx.beginPath();
  ctx.moveTo(player.x, player.y);
  ctx.lineTo(player.x + Math.cos(aim) * AIM_LENGTH, player.y + Math.sin(aim) * AIM_LENGTH);
  ctx.stroke();
  ctx.fillStyle = player.id === world.you ? YOU : OTHERS;
  ctx.beginPath();
  ctx.arc(player.x, player.y, world.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
};

const drawBody = (ctx: CanvasRenderingContext2D, world: World, player: Player, aim: number) => {
  ctx.lineWidth = 3;
  ctx.strokeStyle = INK;
  ctx.fillStyle = player.id === world.you ? YOU : OTHERS;
  ctx.beginPath();
  ctx.arc(player.x, player.y, world.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (const side of [-0.6, 0.6]) {
    const x = player.x + Math.cos(aim + side) * world.radius * 0.5;
    const y = player.y + Math.sin(aim + side) * world.radius * 0.5;
    ctx.moveTo(x - EYE, y - EYE);
    ctx.lineTo(x + EYE, y + EYE);
    ctx.moveTo(x + EYE, y - EYE);
    ctx.lineTo(x - EYE, y + EYE);
  }
  ctx.stroke();
};

const drawDots = (ctx: CanvasRenderingContext2D, dots: Speck[], colour: string) => {
  ctx.fillStyle = colour;
  ctx.beginPath();
  for (const dot of dots) {
    ctx.moveTo(dot.x + dot.size, dot.y);
    ctx.arc(dot.x, dot.y, dot.size, 0, Math.PI * 2);
  }
  ctx.fill();
};

const drawTracer = (ctx: CanvasRenderingContext2D, tracer: Tracer) => {
  ctx.globalAlpha = 1 - tracer.age / TRACER_TICKS;
  ctx.lineWidth = 2;
  ctx.strokeStyle = TRACER;
  ctx.beginPath();
  ctx.moveTo(tracer.x1, tracer.y1);
  ctx.lineTo(tracer.x2, tracer.y2);
  ctx.stroke();
  ctx.globalAlpha = 1;
};

const drawCrosshair = (ctx: CanvasRenderingContext2D, at: Position) => {
  ctx.beginPath();
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    ctx.moveTo(at.x + dx * CROSSHAIR_GAP, at.y + dy * CROSSHAIR_GAP);
    ctx.lineTo(at.x + dx * CROSSHAIR, at.y + dy * CROSSHAIR);
  }
  ctx.lineCap = "square";
  ctx.lineWidth = 5;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.lineCap = "butt";
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = CROSSHAIR_COLOUR;
  ctx.stroke();
};

const drawAmmo = (ctx: CanvasRenderingContext2D, world: World, gun: Gun) => {
  const left = AMMO_MARGIN;
  const bottom = ctx.canvas.height - AMMO_MARGIN;
  ctx.fillStyle = YOU;
  ctx.strokeStyle = INK;
  if (gun.reloading > 0) {
    const x = left + RELOAD_RADIUS;
    const y = bottom - RELOAD_RADIUS;
    const done = 1 - gun.reloading / world.pistol.reload;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, RELOAD_RADIUS, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.arc(x, y, RELOAD_RADIUS, -Math.PI / 2, -Math.PI / 2 + done * Math.PI * 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    return;
  }
  ctx.font = `bold ${AMMO_SIZE}px ${getComputedStyle(ctx.canvas).fontFamily}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.lineWidth = 4;
  ctx.lineJoin = "round";
  ctx.fillStyle = INK;
  ctx.strokeText(String(gun.ammo), left + AMMO_SHADOW, bottom + AMMO_SHADOW);
  ctx.fillText(String(gun.ammo), left + AMMO_SHADOW, bottom + AMMO_SHADOW);
  ctx.strokeText(String(gun.ammo), left, bottom);
  ctx.fillStyle = YOU;
  ctx.fillText(String(gun.ammo), left, bottom);
};

const drawBanner = (ctx: CanvasRenderingContext2D, text: string) => {
  const x = ctx.canvas.width / 2;
  const y = ctx.canvas.height / 3;
  ctx.font = `bold ${BANNER_SIZE}px ${getComputedStyle(ctx.canvas).fontFamily}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineWidth = 4;
  ctx.lineJoin = "round";
  ctx.strokeStyle = INK;
  ctx.fillStyle = INK;
  ctx.strokeText(text, x + AMMO_SHADOW, y + AMMO_SHADOW);
  ctx.fillText(text, x + AMMO_SHADOW, y + AMMO_SHADOW);
  ctx.strokeText(text, x, y);
  ctx.fillStyle = YOU;
  ctx.fillText(text, x, y);
};

const drawFog = (ctx: CanvasRenderingContext2D, seen: Position[][], camera: Position) => {
  const pad = FOG_BLUR * 3;
  fogLayer.width = ctx.canvas.width + pad * 2;
  fogLayer.height = ctx.canvas.height + pad * 2;
  const fog = fogLayer.getContext("2d")!;
  fog.translate(pad - camera.x, pad - camera.y);
  fog.fillStyle = FOG;
  fog.fillRect(camera.x - pad, camera.y - pad, fogLayer.width, fogLayer.height);
  fog.globalCompositeOperation = "destination-out";
  for (const polygon of seen) {
    fog.beginPath();
    polygon.forEach((point, i) => (i === 0 ? fog.moveTo(point.x, point.y) : fog.lineTo(point.x, point.y)));
    fog.closePath();
    fog.fill();
  }
  ctx.filter = `blur(${FOG_BLUR}px)`;
  ctx.drawImage(fogLayer, -pad, -pad);
  ctx.filter = "none";
};

const drawWalls = (ctx: CanvasRenderingContext2D, world: World, camera: Position) => {
  ctx.fillStyle = INK;
  const x0 = Math.floor(camera.x / world.cell);
  const y0 = Math.floor(camera.y / world.cell);
  const x1 = Math.ceil((camera.x + world.view.width) / world.cell);
  const y1 = Math.ceil((camera.y + world.view.height) / world.cell);
  for (let y = y0; y < y1; y++)
    for (let x = x0; x < x1; x++)
      if (world.walls[y]?.[x] === "#") ctx.fillRect(x * world.cell, y * world.cell, world.cell, world.cell);
};

export const draw = (
  ctx: CanvasRenderingContext2D,
  world: World,
  players: Player[],
  ownAim: number,
  mouse: Position,
  camera: Position,
  tracers: Tracer[],
  gun: Gun | null,
  effects: { specks: Speck[]; splats: Speck[] },
  seen: { polygons: Position[][]; sensed: Player[] } | null,
  banner: string | null,
) => {
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.save();
  ctx.translate(-camera.x, -camera.y);
  drawDots(ctx, effects.splats, DRIED);
  tracers.filter((tracer) => tracer.age < TRACER_TICKS).forEach((tracer) => drawTracer(ctx, tracer));
  for (const player of players) {
    drawPlayer(ctx, world, player, player.id === world.you ? ownAim : player.aim);
  }
  drawDots(ctx, effects.specks, BLOOD);
  ctx.restore();
  if (seen) drawFog(ctx, seen.polygons, camera);
  ctx.save();
  ctx.translate(-camera.x, -camera.y);
  seen?.sensed.forEach((player) => drawPlayer(ctx, world, player, player.aim));
  drawWalls(ctx, world, camera);
  ctx.restore();
  if (gun) drawAmmo(ctx, world, gun);
  if (banner) drawBanner(ctx, banner);
  drawCrosshair(ctx, mouse);
};
