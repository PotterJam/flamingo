import type { Player, World } from "./protocol";
import type { Position } from "./rules";

const INK = "#111827";
const YOU = "#f472b6";
const OTHERS = "#a8a29e";
const AIM_LENGTH = 36;
const CROSSHAIR = 11;
const CROSSHAIR_GAP = 4;

const drawPlayer = (
  ctx: CanvasRenderingContext2D,
  world: World,
  player: Player,
  aim: number,
) => {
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

const drawCrosshair = (ctx: CanvasRenderingContext2D, at: Position) => {
  ctx.lineWidth = 2;
  ctx.strokeStyle = INK;
  ctx.beginPath();
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    ctx.moveTo(at.x + dx * CROSSHAIR_GAP, at.y + dy * CROSSHAIR_GAP);
    ctx.lineTo(at.x + dx * CROSSHAIR, at.y + dy * CROSSHAIR);
  }
  ctx.stroke();
};

export const draw = (
  ctx: CanvasRenderingContext2D,
  world: World,
  players: Player[],
  ownAim: number,
  mouse: Position,
) => {
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  for (const player of players) {
    drawPlayer(ctx, world, player, player.id === world.you ? ownAim : player.aim);
  }
  drawCrosshair(ctx, mouse);
};
