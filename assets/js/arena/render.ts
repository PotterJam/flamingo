import type { Gun, Player, World } from "./protocol";
import type { Speck } from "./effects";
import type { Position } from "./rules";
import { drawCharacter, type Motion } from "./characters";
import { layer, office } from "./office";
import { createFilm } from "./film";
import { createCover } from "./cover";

const INK = "#111827";
const YOU = "#f472b6";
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
const FOG = "#212036";
const FOG_BLUR = 3;

const fogLayer = document.createElement("canvas");

export type Tracer = { x1: number; y1: number; x2: number; y2: number; age: number };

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
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.lineCap = "butt";
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = CROSSHAIR_COLOUR;
  ctx.stroke();
};

const drawAmmo = (ctx: CanvasRenderingContext2D, world: World, gun: Gun) => {
  const right = ctx.canvas.width - AMMO_MARGIN;
  const bottom = ctx.canvas.height - AMMO_MARGIN;
  ctx.fillStyle = YOU;
  ctx.strokeStyle = INK;
  if (gun.reloading > 0) {
    const x = right - RELOAD_RADIUS;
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
  ctx.textAlign = "right";
  ctx.textBaseline = "alphabetic";
  ctx.lineWidth = 4;
  ctx.lineJoin = "round";
  ctx.fillStyle = INK;
  ctx.strokeText(String(gun.ammo), right + AMMO_SHADOW, bottom + AMMO_SHADOW);
  ctx.fillText(String(gun.ammo), right + AMMO_SHADOW, bottom + AMMO_SHADOW);
  ctx.strokeText(String(gun.ammo), right, bottom);
  ctx.fillStyle = YOU;
  ctx.fillText(String(gun.ammo), right, bottom);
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

export const createRenderer = (ctx: CanvasRenderingContext2D, world: World) => {
  const room = office(world);
  const film = createFilm(ctx.canvas.width, ctx.canvas.height);
  const cover = createCover(world, room.lighting);
  const motions = new Map<string, Motion>();
  const bodies = new Map<string, { player: Player; canvas: HTMLCanvasElement; revision: number }>();
  const draw = (
    time: number,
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
    const drawPlayer = (player: Player) => {
      const x = player.x - camera.x,
        y = player.y - camera.y;
      if (x < -48 || y < -48 || x > ctx.canvas.width + 48 || y > ctx.canvas.height + 48) return;
      const own = player.id === world.you;
      const angle = own && player.alive ? ownAim : player.aim;
      if (!player.alive) {
        let body = bodies.get(player.id);
        if (
          !body ||
          body.revision !== room.lighting.revision ||
          body.player.x !== player.x ||
          body.player.y !== player.y ||
          body.player.aim !== angle ||
          body.player.cooldown !== player.cooldown
        ) {
          const image = layer(96, 96);
          image.translate(48 - player.x, 48 - player.y);
          drawCharacter(image, player, angle, 0, world, room.lighting, { x: player.x, y: player.y, angle, time: 0 });
          body = { player, canvas: image.canvas, revision: room.lighting.revision };
          bodies.set(player.id, body);
        }
        ctx.save();
        ctx.globalAlpha = 0.52;
        ctx.drawImage(body.canvas, player.x - 48, player.y - 48);
        ctx.globalAlpha = 1;
        ctx.strokeStyle = own ? YOU : INK;
        ctx.lineWidth = 3;
        ctx.beginPath();
        for (const offset of [-6, 6]) {
          ctx.moveTo(player.x - 6, player.y - offset);
          ctx.lineTo(player.x + 6, player.y + offset);
        }
        ctx.stroke();
        ctx.restore();
        return;
      }
      let motion = motions.get(player.id);
      if (!motion || time - motion.time > 0.25) {
        motion = { x: player.x, y: player.y, time, angle };
        motions.set(player.id, motion);
      }
      if (own) {
        ctx.strokeStyle = `${YOU}bb`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(player.x, player.y, world.radius + 5, 0, Math.PI * 2);
        ctx.stroke();
      }
      drawCharacter(ctx, player, angle, time, world, room.lighting, motion);
      motion.time = time;
    };
    ctx.save();
    ctx.translate(-camera.x, -camera.y);
    ctx.drawImage(room.floor, 0, 0);
    cover.draw(ctx);
    drawDots(ctx, effects.splats, DRIED);
    tracers.filter((tracer) => tracer.age < TRACER_TICKS).forEach((tracer) => drawTracer(ctx, tracer));
    players.forEach(drawPlayer);
    drawDots(ctx, effects.specks, BLOOD);
    ctx.restore();
    if (seen) drawFog(ctx, seen.polygons, camera);
    ctx.save();
    ctx.translate(-camera.x, -camera.y);
    seen?.sensed.forEach(drawPlayer);
    ctx.drawImage(room.walls, 0, 0);
    ctx.drawImage(cover.canvas, 0, 0);
    ctx.restore();
    if (room.glow) film?.apply(ctx, room.glow, camera, time);
    if (gun) drawAmmo(ctx, world, gun);
    if (banner) drawBanner(ctx, banner);
    drawCrosshair(ctx, mouse);
  };
  return {
    draw,
    cover: cover.update,
    reset() {
      motions.clear();
      bodies.clear();
    },
    stop() {
      room.stop();
      film?.stop();
    },
  };
};
