import type { Pickup } from "./protocol";
import type { Scene } from "./scene";

const glow = (ctx: CanvasRenderingContext2D, clock: number) => {
  const lift = 3 + 2.4 * Math.sin(clock * Math.PI);
  ctx.fillStyle = "#23153899";
  ctx.beginPath();
  ctx.ellipse(0, 8, 13 - lift / 3, 7 - lift / 4, 0, 0, 2 * Math.PI);
  ctx.fill();

  ctx.save();
  ctx.translate(0, 9);
  ctx.shadowBlur = 5 * ctx.getTransform().a;
  ctx.scale(1, 0.43);
  ctx.rotate(Math.floor(clock * 12) * Math.PI / 21);
  ctx.shadowColor = "#35fd96";
  ctx.fillStyle = "#54ffa2";
  ctx.beginPath();
  ctx.arc(0, 0, 19, -1.65, 0);
  ctx.lineTo(15, 0);
  ctx.quadraticCurveTo(15, -16, 19 * Math.cos(-1.65), 19 * Math.sin(-1.65));
  ctx.fill();

  ctx.strokeStyle = "#e6ffca";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 18, -0.42, 0);
  ctx.stroke();
  ctx.restore();

  ctx.translate(0, -lift);
};

export const drawPickup = (ctx: CanvasRenderingContext2D, item: Pickup, scene: Scene, time: number) => {
  if (item.kind === "medkit" && !scene.medkit.naturalWidth) return;

  ctx.save();
  ctx.translate(item.x, item.y);
  const clock = time + item.x * 0.07;
  const gun = item.kind === "pistol" || item.kind === "shotgun" || item.kind === "bat";
  if (!gun || (!item.flight && item.ammo !== 0)) glow(ctx, clock);

  if (gun) {
    if (item.flight) {
      ctx.fillStyle = "#23153888";
      ctx.beginPath();
      ctx.ellipse(0, 6, 12, 5, 0, 0, 2 * Math.PI);
      ctx.fill();
      ctx.rotate(item.flight * 1.6);
    } else if (item.ammo === 0) {
      ctx.filter = "saturate(0.25) brightness(0.78)";
      ctx.rotate(0.38);
    } else {
      ctx.rotate(-0.24);
    }

    const sprite = scene[item.kind]()?.lit(ctx, scene.room.lighting.at(item.x, item.y));
    ctx.imageSmoothingQuality = "high";
    if (sprite && item.kind !== "pistol") ctx.drawImage(sprite, -20, -11, 40, 22);
    else if (sprite) ctx.drawImage(sprite, -14, -8, 28, 15.5);
  } else if (item.kind === "medkit") {
    ctx.rotate(-0.16);
    ctx.drawImage(scene.medkit, -14, -9, 28, 18);
  } else {
    ctx.rotate(0.32);
    const sprite = scene.grenade()?.lit(ctx, scene.room.lighting.at(item.x, item.y)) ?? scene.fallbackGrenade;
    ctx.imageSmoothingQuality = "high";
    if (sprite.width) ctx.drawImage(sprite, -13, -16, 26, 32);
  }
  ctx.restore();
};
