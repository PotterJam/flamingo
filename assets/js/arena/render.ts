import type { Player, World } from "./protocol";
import { createHud, type Hud } from "./hud";
import type { Effects } from "./effects";
import { drawImpact, drawImpactFrame, drawSpray, drawStains, drawTracer, type Tracer } from "./ink";
import type { Position } from "./rules";
import { drawCharacter, type Motion } from "./characters";
import { layer, office } from "./office";
import { createFilm, fogColour } from "./film";
import { createCover } from "./cover";

const INK = "#111827";
const YOU = "#f472b6";
const FOG = `rgb(${fogColour.join(",")})`;
const FOG_BLUR = 3;

const fogLayer = document.createElement("canvas");

const drawFog = (ctx: CanvasRenderingContext2D, seen: Position[][], camera: Position, strength: number) => {
  const pad = FOG_BLUR * 3;
  fogLayer.width = ctx.canvas.width + pad * 2;
  fogLayer.height = ctx.canvas.height + pad * 2;
  const fog = fogLayer.getContext("2d")!;
  fog.translate(pad - camera.x, pad - camera.y);
  fog.fillRect(camera.x - pad, camera.y - pad, fogLayer.width, fogLayer.height);
  fog.globalCompositeOperation = "destination-out";
  for (const polygon of seen) {
    fog.beginPath();
    polygon.forEach((point, i) => (i === 0 ? fog.moveTo(point.x, point.y) : fog.lineTo(point.x, point.y)));
    fog.closePath();
    fog.fill();
  }
  ctx.save();
  ctx.globalAlpha = strength;
  ctx.globalCompositeOperation = "destination-out";
  ctx.filter = `blur(${FOG_BLUR}px)`;
  ctx.drawImage(fogLayer, -pad, -pad);
  ctx.restore();
};

export const createRenderer = (ctx: CanvasRenderingContext2D, world: World) => {
  const room = office(world);
  const drawHud = createHud(ctx, world);
  const film = createFilm(ctx.canvas.width, ctx.canvas.height);
  const cover = createCover(world, room.lighting);
  const motions = new Map<string, Motion>();
  const bodies = new Map<string, { player: Player; canvas: HTMLCanvasElement; revision: number }>();
  let heldSize: World["view"] | null = null;
  const draw = (
    time: number,
    players: Player[],
    ownAim: number,
    mouse: Position,
    camera: Position,
    tracers: Tracer[],
    hud: Hud,
    effects: Effects,
    seen: { polygons: Position[][]; sensed: Player[]; strength: number } | null,
  ) => {
    const { impact, reduced } = effects;
    const victim = impact && (players.find((p) => p.id === impact.id) ?? seen?.sensed.find((p) => p.id === impact.id));
    const target = impact?.cel === "silhouette" || impact?.cel === "strike" ? impact : null;
    const death = impact?.id === world.you && !reduced;
    const hold = death && impact?.cel === "strike";
    const { width, height } = ctx.canvas;
    if (hold && heldSize?.width === width && heldSize.height === height) return;
    heldSize = hold ? { width, height } : null;
    const drawPlayer = (player: Player) => {
      const x = player.x - camera.x,
        y = player.y - camera.y;
      if (x < -48 || y < -48 || x > ctx.canvas.width + 48 || y > ctx.canvas.height + 48) return;
      const own = player.id === world.you;
      const angle = own && player.alive ? ownAim : player.aim;
      if (impact?.id === player.id) {
        ctx.save();
        ctx.translate(player.x, player.y);
        drawImpact(ctx, impact);
        ctx.restore();
      }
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
        if (player.id === target?.id) {
          ctx.filter = "brightness(0)";
          ctx.drawImage(body.canvas, player.x - 48, player.y - 48);
          ctx.restore();
          return;
        }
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
      if (own && !target) {
        ctx.strokeStyle = `${YOU}bb`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(player.x, player.y, world.radius + 5, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (target) ctx.filter = "brightness(0)";
      drawCharacter(ctx, player, angle, time, world, room.lighting, motion);
      if (target) ctx.filter = "none";
      motion.time = time;
    };
    ctx.save();
    ctx.translate(-camera.x, -camera.y);
    ctx.drawImage(room.floor, 0, 0);
    cover.draw(ctx);
    drawStains(ctx, effects.splats);
    if (target) {
      const palette = death ? "death" : players.find((p) => p.id === world.you)!.animal;
      drawImpactFrame(ctx, target.x - camera.x, target.y - camera.y, target.cel === "strike", palette);
    }
    if (impact && !victim) {
      ctx.save();
      ctx.translate(impact.x, impact.y);
      drawImpact(ctx, impact);
      ctx.restore();
    }
    if (!target || !death) {
      for (const shot of tracers) drawTracer(ctx, shot, Math.max(0, shot.age * 1000 / world.tick_rate), reduced);
    }
    players.forEach(drawPlayer);
    drawSpray(ctx, effects.specks, !!target);
    if (target) ctx.filter = "brightness(0)";
    ctx.drawImage(cover.furniture, 0, 0);
    ctx.restore();
    if (seen) drawFog(ctx, seen.polygons, camera, seen.strength);
    ctx.save();
    ctx.translate(-camera.x, -camera.y);
    seen?.sensed.forEach(drawPlayer);
    if (target) ctx.filter = "brightness(0)";
    ctx.drawImage(room.walls, 0, 0);
    ctx.drawImage(cover.partitions, 0, 0);
    ctx.restore();
    const filtered = !target && room.glow && film?.apply(ctx, room.glow, camera, time);
    if (seen && !filtered) {
      ctx.save();
      ctx.globalCompositeOperation = "destination-over";
      ctx.fillStyle = target ? "#120919" : FOG;
      ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
      ctx.restore();
    }
    if (impact?.cel === "release") {
      ctx.save();
      ctx.globalAlpha = impact.strength;
      ctx.filter = "brightness(1.55) saturate(0.8)";
      ctx.drawImage(ctx.canvas, 0, 0);
      ctx.restore();
    }
    drawHud(hud, ownAim, mouse);
    if (effects.grayscale > 0) {
      ctx.save();
      ctx.filter = `grayscale(${effects.grayscale})`;
      ctx.drawImage(ctx.canvas, 0, 0);
      ctx.restore();
    }
  };
  return {
    draw,
    cover: cover.update,
    reset() {
      heldSize = null;
      motions.clear();
      bodies.clear();
    },
    stop() {
      room.stop();
      film?.stop();
    },
  };
};
