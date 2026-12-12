import { layer } from "./office";
import type { Player, World } from "./protocol";
import type { Position } from "./rules";

const MARGIN = 16;
const CROSSHAIR = 13;
const CROSSHAIR_GAP = 6;
const MAGAZINE_HEIGHT = 58;

const bullet = new Path2D("M0 -3V-8Q0 -11 3 -13Q6 -11 6 -8V-3ZM0 -2H6V0H0Z");

const readStyle = (ctx: CanvasRenderingContext2D) => {
  const css = getComputedStyle(ctx.canvas);
  const token = (name: string) => css.getPropertyValue(`--arena-${name}`).trim();
  const count = token("count");

  ctx.save();
  ctx.font = count;
  const countScale = MAGAZINE_HEIGHT / ctx.measureText("0").actualBoundingBoxAscent;
  ctx.restore();

  return {
    ink: token("ink"),
    ivory: token("ivory"),
    amber: token("amber"),
    warning: token("warning"),
    empty: token("empty"),
    wall: token("wall"),
    cursor: token("cursor"),
    count,
    countScale,
    title: token("title"),
  };
};

type Style = ReturnType<typeof readStyle>;

const drawMagazine = (ctx: CanvasRenderingContext2D, world: World, own: Player, pistol: HTMLImageElement, style: Style) => {
  const { magazine, reload } = world.pistol;
  const loading = own.reloading > 0;
  const accent = loading || own.ammo <= 2 ? style.warning : style.amber;

  ctx.save();
  ctx.translate(MARGIN + 5, ctx.canvas.height - MARGIN);
  ctx.transform(1, 0, -0.2, 1, 0, 0);
  ctx.shadowColor = style.ink;
  ctx.shadowBlur = 4;
  ctx.shadowOffsetY = 2;

  ctx.save();
  ctx.textAlign = "center";
  ctx.letterSpacing = "-4px";
  ctx.font = style.count;
  ctx.scale(1, style.countScale);
  ctx.fillStyle = accent;
  ctx.fillText(String(own.ammo).padStart(2, "0"), 35, 0, 76);
  ctx.restore();

  if (pistol.naturalWidth) ctx.drawImage(pistol, 83, -MAGAZINE_HEIGHT, 76, MAGAZINE_HEIGHT - 16);

  ctx.translate(83, 0);
  ctx.scale(8 / magazine, 1);
  const filled = loading ? Math.floor((1 - own.reloading / reload) * magazine) : own.ammo;
  for (let i = 0; i < magazine; i++) {
    ctx.fillStyle = i < filled ? accent : style.empty;
    ctx.fill(bullet);
    ctx.translate(10, 0);
  }
  ctx.restore();
};

const drawBanner = (ctx: CanvasRenderingContext2D, text: string, style: Style) => {
  ctx.save();
  ctx.translate(ctx.canvas.width / 2, ctx.canvas.height / 3);
  ctx.transform(0.8, 0, -0.24, 1, 0, 0);
  ctx.font = style.title;
  ctx.textAlign = "center";
  const title = text.toUpperCase();
  const width = ctx.measureText(title).width + 48;

  ctx.fillStyle = style.ink;
  ctx.fillRect(-width / 2, -34, width, 68);
  ctx.fillStyle = style.amber;
  ctx.fillRect(-width / 2, -34, 10, 68);
  ctx.fillStyle = style.ivory;
  ctx.fillText(title, 0, 19);
  ctx.restore();
};

const drawCrosshair = (ctx: CanvasRenderingContext2D, at: Position, style: Style) => {
  ctx.beginPath();
  for (const [dx, dy] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ]) {
    ctx.moveTo(at.x + dx * CROSSHAIR_GAP, at.y + dy * CROSSHAIR_GAP);
    ctx.lineTo(at.x + dx * CROSSHAIR, at.y + dy * CROSSHAIR);
  }
  ctx.lineCap = "square";
  ctx.lineWidth = 5;
  ctx.strokeStyle = style.ink;
  ctx.stroke();
  ctx.lineCap = "butt";
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = style.cursor;
  ctx.stroke();
};

export const createHud = (ctx: CanvasRenderingContext2D, world: World) => {
  const style = readStyle(ctx);
  const pistol = new Image();
  pistol.src = "/images/arena/pistol.png";

  const scale = 120 / world.width;
  const map = layer(world.width * scale, world.height * scale);
  map.fillStyle = style.wall;
  map.scale(scale, scale);
  let mapped: World["pieces"];

  return (own: Player | null, aim: number, mouse: Position, banner: string | null) => {
    if (own) {
      drawMagazine(ctx, world, own, pistol, style);

      if (mapped !== world.pieces) {
        mapped = world.pieces;
        map.clearRect(0, 0, world.width, world.height);
        for (const { x, y, w, h, c, s, material } of mapped) {
          if (material !== "concrete" && material !== "glass" && material !== "wood") continue;
          map.save();
          map.transform(c, s, -s, c, x, y);
          map.fillRect(-w / 2, -h / 2, w, h);
          map.restore();
        }
      }

      ctx.save();
      ctx.translate(ctx.canvas.width - MARGIN - map.canvas.width, ctx.canvas.height - MARGIN - map.canvas.height);
      ctx.shadowColor = style.ink;
      ctx.shadowBlur = 3;
      ctx.drawImage(map.canvas, 0, 0);
      ctx.translate(own.x * scale, own.y * scale);
      ctx.rotate(aim);
      ctx.beginPath();
      ctx.moveTo(6, 0);
      ctx.lineTo(-4, 4);
      ctx.lineTo(-2, 0);
      ctx.lineTo(-4, -4);
      ctx.closePath();
      ctx.strokeStyle = style.ink;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = style.amber;
      ctx.fill();
      ctx.restore();
    }

    if (banner) drawBanner(ctx, banner, style);
    drawCrosshair(ctx, mouse, style);
  };
};
