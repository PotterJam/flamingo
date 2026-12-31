import type { World } from "./protocol";
import type { Position } from "./rules";

export const PULSE_MS = 1400;

const PICKUP_RADIUS = 2.2;
const MAP_RADIUS = 13;
const EDGE_LENGTH = 240;
const EDGE_DEPTH = 70;
const EDGE_STRENGTH = 0.75;
const ATTACK = 0.15;
const STOPS = 8;

const drawGlow = (ctx: CanvasRenderingContext2D, { x, y }: Position, width: number, height: number, strength: number) => {
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  for (let i = 0; i <= STOPS; i++) {
    const t = i / STOPS;
    const falloff = (Math.exp(-4.5 * t * t) - Math.exp(-4.5)) / (1 - Math.exp(-4.5));
    glow.addColorStop(t, `rgb(255 106 0 / ${falloff * strength})`);
  }

  ctx.save();
  ctx.shadowColor = "transparent";
  ctx.fillStyle = glow;
  ctx.translate(x, y);
  ctx.scale(width, height);
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
};

export const drawMapPickup = (ctx: CanvasRenderingContext2D, { x, y }: Position) => {
  ctx.fillStyle = "#54ffa2";
  ctx.beginPath();
  ctx.arc(x, y, PICKUP_RADIUS, 0, Math.PI * 2);
  ctx.fill();
};

const swell = (age: number) => Math.min(age / ATTACK, (1 - age) / (1 - ATTACK));

const growth = (age: number) => 0.7 + 0.3 * (1 - (1 - age) ** 3);

export const drawMapPulse = (ctx: CanvasRenderingContext2D, at: Position, age: number) => {
  const radius = MAP_RADIUS * growth(age);
  drawGlow(ctx, at, radius, radius, swell(age));
};

const edgePoint = (from: Position, to: Position, view: World["view"]) => {
  if (to.x >= 0 && to.y >= 0 && to.x <= view.width && to.y <= view.height) return;

  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const across = dx ? ((dx > 0 ? view.width : 0) - from.x) / dx : Infinity;
  const down = dy ? ((dy > 0 ? view.height : 0) - from.y) / dy : Infinity;
  const reach = Math.min(across, down);

  return { x: from.x + dx * reach, y: from.y + dy * reach, side: across < down };
};

export const drawEdgePulse = (
  ctx: CanvasRenderingContext2D,
  from: Position,
  to: Position,
  view: World["view"],
  age: number,
) => {
  const at = edgePoint(from, to, view);
  if (!at) return;

  const length = EDGE_LENGTH * growth(age);
  const depth = EDGE_DEPTH * growth(age);
  drawGlow(ctx, at, at.side ? depth : length, at.side ? length : depth, EDGE_STRENGTH * swell(age));
};
