import type { Pickup } from "./protocol";

export const drawPickup = (ctx: CanvasRenderingContext2D, item: Pickup, sprite: HTMLImageElement, time: number) => {
  if (!sprite.naturalWidth) return;

  const clock = time + item.x * 0.07;
  const lift = 3 + 2.4 * Math.sin(clock * Math.PI);
  ctx.save();
  ctx.translate(item.x, item.y);
  const light = ctx.createRadialGradient(0, 0, 6, 0, 0, 34);
  light.addColorStop(0, "#54ffacac");
  light.addColorStop(1, "#18ed8700");
  ctx.fillStyle = light;
  ctx.fillRect(-34, -34, 68, 68);

  ctx.fillStyle = "#1b103599";
  ctx.beginPath();
  ctx.ellipse(1, 8, 13 - lift / 3, 7 - lift / 4, 0, 0, 2 * Math.PI);
  ctx.fill();

  for (let i = 0; i < 9; i++) {
    const age = (clock * 0.68 + i * 0.618) % 1;
    const x = Math.cos(i * 2.4) * (17 + age * 7);
    const y = 16 - age * 45 + Math.sin(i * 4) * 6;
    const size = Math.sin(age * Math.PI) * (i % 3 ? 2 : 4);
    ctx.fillStyle = "#44ff98";
    ctx.beginPath();
    ctx.moveTo(x, y - size * 1.7);
    ctx.lineTo(x + size * 0.65, y);
    ctx.lineTo(x, y + size);
    ctx.lineTo(x - size * 0.65, y);
    ctx.fill();
    ctx.fillStyle = "#ecffcf";
    ctx.fillRect(x - size, y - size / 5, size * 2, size * 0.4);
  }

  ctx.translate(0, -lift);
  ctx.rotate(0.32);
  ctx.drawImage(sprite, -13, -16, 26, 32);
  ctx.restore();
};
