import type { Grenade, Pickup, Player, World } from "./protocol";
import { createHud, type Hud } from "./hud";
import type { Effects } from "./effects";
import { drawImpact, drawImpactFrame, drawSpray, drawStains } from "./ink";
import { drawTracer, type Tracer } from "./tracer";
import type { Position } from "./rules";
import { characterLayer, drawCharacter, knockedDown, markBody, type Motion } from "./characters";
import { prepareModels } from "./blender";
import { compareModels } from "./compareModels";
import { createFilm } from "./film";
import { createFogMask } from "./fogMask";
import type { Scene } from "./scene";
import { drawBlast, drawGrenade, drawScorch } from "./grenades";
import { drawPickup } from "./pickups";
import { createStrides } from "./stride";
import { createGroundLights } from "./groundLights";

const YOU = "#f472b6";

export const createRenderer = (ctx: CanvasRenderingContext2D, world: World, scene: Scene) => {
  const { room, cover } = scene;
  const fog = createFogMask();
  const groundLights = createGroundLights(world.decals);
  const drawHud = createHud(ctx, world, scene);
  const study = document.querySelector("#arena-respawn") && location.hash;
  const models = prepareModels(scene.art, world.level);
  const compare = study === "#compare" ? compareModels(ctx, world, room.lighting) : null;
  const film = createFilm(ctx.canvas.width, ctx.canvas.height);
  const strides = createStrides(world.speed);
  const motions = new Map<string, Motion>();
  const bodies = new Map<string, { player: Player; canvas: HTMLCanvasElement; revision: number; posed: boolean }>();
  let heldSize: World["view"] | null = null;
  let drawing = false;

  const draw = (
    time: number,
    players: Player[],
    ownAnimal: string,
    ownAim: number,
    mouse: Position,
    camera: Position & World["view"],
    view: World["view"],
    tracers: Tracer[],
    hud: Hud,
    effects: Effects,
    grenades: Grenade[],
    pickups: Pickup[],
    seen: { polygons: Position[][]; sensed: Player[]; strength: number } | null,
  ) => {
    const { impact, reduced } = effects;
    const victim = impact && (players.find((p) => p.id === impact.id) ?? seen?.sensed.find((p) => p.id === impact.id));
    const target = impact?.cel === "silhouette" || impact?.cel === "strike" ? impact : null;
    const death = impact?.id === world.you && !reduced;
    const hold = death && impact?.cel === "strike";
    const { width, height } = ctx.canvas;
    if (drawing) ctx.reset();
    else if (hold && heldSize?.width === width && heldSize.height === height) return;
    drawing = true;
    heldSize = hold ? { width, height } : null;
    let showPair = false;
    const drawPlayer = (player: Player) => {
      const x = player.x - camera.x,
        y = player.y - camera.y;
      if (x < -48 || y < -48 || x > camera.width + 48 || y > camera.height + 48) return;
      const own = player.id === world.you;
      const angle = own && player.alive ? ownAim : player.aim;
      if (impact?.id === player.id) {
        ctx.save();
        ctx.translate(player.x, player.y);
        drawImpact(ctx, impact);
        ctx.restore();
      }
      const model = models(player.animal);
      const step = strides.step(player.id);
      if (compare && own && model && !impact) {
        compare.capture(player, angle, player.alive ? time : 0, step, model);
        showPair = true;
      }

      if (!player.alive) {
        const posed = !!model && !!player.death;
        let body = bodies.get(player.id);
        if (
          !body ||
          body.posed !== posed ||
          body.player.death !== player.death ||
          body.revision !== room.lighting.revision ||
          body.player.x !== player.x ||
          body.player.y !== player.y ||
          body.player.aim !== angle ||
          body.player.cooldown !== player.cooldown
        ) {
          const image = characterLayer();
          image.translate(48 - player.x, 48 - player.y);
          const pose = { x: player.x, y: player.y, angle, time: 0 };
          drawCharacter(image, player, angle, 0, world, room.lighting, pose, 0, model, scene.held[player.weapon]());
          body = { player, canvas: image.canvas, revision: room.lighting.revision, posed };
          bodies.set(player.id, body);
        }

        const silhouette = player.id === target?.id;
        const marked = !posed && !silhouette;
        ctx.save();
        if (silhouette) ctx.filter = "brightness(0)";
        if (marked) ctx.globalAlpha = 0.52;
        ctx.drawImage(body.canvas, player.x - 48, player.y - 48, 96, 96);
        if (marked) markBody(ctx, player, own);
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
      drawCharacter(ctx, player, angle, time, world, room.lighting, motion, step, model, scene.held[player.weapon]());
      if (target) ctx.filter = "none";
      if (player.stun && !target) {
        const radius = model && knockedDown(player) ? 42 : world.radius + 9;
        ctx.beginPath();
        ctx.arc(player.x, player.y, radius, -Math.PI / 2, Math.PI * (2 * player.stun - 0.5));
        ctx.strokeStyle = "#231538";
        ctx.lineWidth = 4;
        ctx.stroke();
        ctx.strokeStyle = "#ffb524";
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      motion.time = time;
    };
    ctx.save();
    ctx.scale(width / camera.width, height / camera.height);
    ctx.translate(-camera.x, -camera.y);
    room.floor(ctx);
    groundLights?.(ctx, camera, reduced ? null : time);
    cover.drawShadows(ctx);
    const fade = seen && fog.capture(ctx, seen.polygons, camera, seen.strength);

    for (const blast of effects.blasts) drawScorch(ctx, blast);
    cover.drawDebris(ctx);
    drawStains(ctx, effects.splats);
    if (!target) {
      for (const item of pickups) drawPickup(ctx, item, scene, reduced ? 0 : time);
    }
    if (target) {
      const palette = death ? "death" : ownAnimal;
      drawImpactFrame(ctx, camera, target.x - camera.x, target.y - camera.y, target.cel === "strike", palette);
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
    if (!target) {
      for (const g of grenades) drawGrenade(ctx, g, reduced, scene);
      for (const blast of effects.blasts) drawBlast(ctx, blast, time * 1000 - blast.born, reduced, scene.blast);
    }
    if (fade) fog.mask(ctx, !!target);

    ctx.save();
    if (target) ctx.filter = "brightness(0)";
    cover.furniture(ctx);
    ctx.restore();

    seen?.sensed.forEach(drawPlayer);
    if (target) ctx.filter = "brightness(0)";
    room.walls(ctx);
    cover.partitions(ctx);
    ctx.restore();

    if (!target) {
      const filtered = room.glow && film?.apply(ctx, room.glow, camera, time, fade);
      if (fade && !filtered) fog.shade(ctx);
    }

    if (impact?.cel === "release") {
      ctx.save();
      ctx.globalAlpha = impact.strength;
      ctx.filter = "brightness(1.55) saturate(0.8)";
      ctx.drawImage(ctx.canvas, 0, 0);
      ctx.restore();
    }
    ctx.save();
    ctx.scale(width / view.width, height / view.height);
    drawHud(hud, ownAim, mouse, view, camera);
    ctx.restore();
    if (effects.grayscale > 0) {
      ctx.save();
      ctx.filter = `grayscale(${effects.grayscale})`;
      ctx.drawImage(ctx.canvas, 0, 0);
      ctx.restore();
    }
    if (showPair) compare?.show();
    drawing = false;
  };

  return {
    draw,
    ready: (animal: string) => cover.ready && !!models(animal),
    advance: strides.advance,
    cover: cover.update,
    reset(players: Player[]) {
      for (const player of players) models(player.animal);
      heldSize = null;
      strides.reset();
      motions.clear();
      bodies.clear();
    },
    stop() {
      scene.art.stop();
      film?.stop();
    },
  };
};
