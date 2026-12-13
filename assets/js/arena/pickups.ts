import type { Pickup } from "./protocol";

export const drawPickup = (ctx: CanvasRenderingContext2D, item: Pickup, sprite: HTMLImageElement) => {
  if (!sprite.naturalWidth) return;

  ctx.save();
  ctx.translate(item.x, item.y);
  ctx.fillStyle = "#1b103599";
  ctx.beginPath();
  ctx.ellipse(1, 5, 15, 12, 0, 0, 2 * Math.PI);
  ctx.fill();

  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    ctx.moveTo(18, 6);
    ctx.lineTo(18, 12);
    ctx.lineTo(12, 18);
    ctx.lineTo(6, 18);
    ctx.rotate(Math.PI / 2);
  }
  ctx.lineWidth = 4;
  ctx.strokeStyle = "#231c32";
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "#ffd375";
  ctx.stroke();

  ctx.rotate(0.32);
  ctx.drawImage(sprite, -13, -16, 26, 32);
  ctx.restore();
};
