import { characterAccent } from "./characters";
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
    amber: token("amber"),
    warning: token("warning"),
    empty: token("empty"),
    wall: token("wall"),
    cursor: token("cursor"),
    count,
    countScale,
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

const createCrosshair = (canvas: HTMLCanvasElement, style: Style) => {
  const cursor = document.querySelector<HTMLCanvasElement>("#arena-crosshair")!;
  const centre = CROSSHAIR + 3;
  cursor.width = cursor.height = centre * 2;
  const ctx = cursor.getContext("2d")!;
  ctx.translate(centre, centre);
  ctx.beginPath();
  for (const [dx, dy] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ]) {
    ctx.moveTo(dx * CROSSHAIR_GAP, dy * CROSSHAIR_GAP);
    ctx.lineTo(dx * CROSSHAIR, dy * CROSSHAIR);
  }
  ctx.lineCap = "square";
  ctx.lineWidth = 5;
  ctx.strokeStyle = style.ink;
  ctx.stroke();
  ctx.lineCap = "butt";
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = style.cursor;
  ctx.stroke();

  return (mouse: Position, spectating: boolean) => {
    cursor.toggleAttribute("hidden", spectating);
    if (spectating) return;

    const x = 100 / canvas.width;
    const y = 100 / canvas.height;
    cursor.style.width = `${cursor.width * x}vw`;
    cursor.style.height = `${cursor.height * y}vh`;
    cursor.style.translate = `${(mouse.x - centre) * x}vw ${(mouse.y - centre) * y}vh`;
  };
};

export type Hud = Player | { players: Player[]; scale: number } | null;

export const createHud = (ctx: CanvasRenderingContext2D, world: World, grenade: HTMLImageElement) => {
  const style = readStyle(ctx);
  const crosshair = createCrosshair(ctx.canvas, style);
  const pistol = new Image();
  pistol.src = "/assets/arena/pistol.webp";

  const scale = 120 / world.width;
  const map = layer(world.width * scale, world.height * scale);
  map.fillStyle = style.wall;
  map.scale(scale, scale);
  let mapped: World["pieces"];

  return (hud: Hud, aim: number, mouse: Position) => {
    const spectator = !!hud && "players" in hud;
    crosshair(mouse, spectator);

    if (hud) {
      if (!spectator) drawMagazine(ctx, world, hud, pistol, style);

      if (!spectator && hud.grenades && grenade.naturalWidth) {
        ctx.save();
        ctx.shadowColor = style.ink;
        ctx.shadowBlur = 4;
        ctx.shadowOffsetY = 2;
        ctx.drawImage(grenade, MARGIN + 189, ctx.canvas.height - MARGIN - 55, 45, 54);
        ctx.restore();
      }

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
      ctx.translate(ctx.canvas.width, ctx.canvas.height);
      if (spectator) ctx.scale(hud.scale, hud.scale);
      ctx.translate(-MARGIN - map.canvas.width, -MARGIN - map.canvas.height);
      ctx.shadowColor = style.ink;
      ctx.shadowBlur = 3;
      ctx.drawImage(map.canvas, 0, 0);
      ctx.strokeStyle = style.ink;
      ctx.lineWidth = 2;

      if (spectator) {
        for (const player of hud.players) {
          if (!player.alive) continue;
          ctx.fillStyle = characterAccent(player.animal);
          ctx.beginPath();
          ctx.arc(player.x * scale, player.y * scale, 3, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fill();
        }
        ctx.restore();
        return;
      }

      ctx.translate(hud.x * scale, hud.y * scale);
      ctx.rotate(aim);
      ctx.beginPath();
      ctx.moveTo(6, 0);
      ctx.lineTo(-4, 4);
      ctx.lineTo(-2, 0);
      ctx.lineTo(-4, -4);
      ctx.closePath();
      ctx.stroke();
      ctx.fillStyle = style.amber;
      ctx.fill();
      ctx.restore();
    }
  };
};
