import type { Grenade, Pickup, Player, World } from "./protocol";
import { createHud, type Hud } from "./hud";
import type { Effects } from "./effects";
import { drawImpact, drawImpactFrame, drawSpray, drawStains } from "./ink";
import { drawTracer, type Tracer } from "./tracer";
import type { Position } from "./rules";
import { characterLayer, drawCharacter, markBody, type Motion } from "./characters";
import { createRushes } from "./rush";
import { drawBlow, drawSwing } from "./brawl";
import type { Blow } from "./blows";
import { drawSmear } from "./smear";
import { prepareModels } from "./blender";
import { compareModels } from "./compareModels";
import { createFilm } from "./film";
import { createFogMask } from "./fogMask";
import type { Scene } from "./scene";
import { drawBlast, drawGrenade, drawScorch, drawThrow } from "./grenades";
import { drawPickup } from "./pickups";
import { createStrides } from "./stride";
import { layer } from "./office";
import { createWorld } from "./gpu";
import type { Sight } from "./webgl";

const YOU = "#f472b6";

export const createRenderer = (ctx: CanvasRenderingContext2D, world: World, scene: Scene, host?: HTMLElement) => {
  const { room, cover } = scene;
  const fog = createFogMask();
  const drawHud = createHud(ctx, world, scene);
  const study = document.querySelector("#arena-respawn") && location.hash;
  const models = prepareModels(scene.art);
  const compare = study === "#compare" ? compareModels(ctx, world, room.lighting) : null;
  const output = host && !compare ? createWorld(host, world, scene) : undefined;
  let film: ReturnType<typeof createFilm> | undefined;
  let scenery: { area: DOMRect; revision: number; floor: HTMLCanvasElement; casts: HTMLCanvasElement; contact: HTMLCanvasElement } | undefined;
  const strides = createStrides(world.speed);
  const motions = new Map<string, Motion>();
  const rushes = createRushes(world);
  const bodies = new Map<string, { player: Player; canvas: HTMLCanvasElement; revision: number; posed: boolean }>();
  let heldSize: World["view"] | null = null;
  let drawing = false;
  let mode = "Canvas 2D";
  let actors = 0;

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
    seen: Sight | null,
    aimed: Position[] | null,
    blows: Blow[],
  ) => {
    const { impact } = effects;
    const victim = impact && (players.find((p) => p.id === impact.id) ?? seen?.sensed.find((p) => p.id === impact.id));
    const target = impact?.cel === "silhouette" || impact?.cel === "strike" ? impact : null;
    const death = impact?.id === world.you;
    const hold = death && impact?.cel === "strike";
    const { width, height } = ctx.canvas;
    if (drawing) ctx.reset();
    else if (hold && heldSize?.width === width && heldSize.height === height) return;
    drawing = true;
    actors = 0;
    heldSize = hold ? { width, height } : null;
    let showPair = false;
    const gpu = output?.start(ctx.canvas, camera, seen, time, effects, tracers);
    mode = gpu?.mode ?? "Canvas 2D";
    if (gpu && film) {
      film.stop();
      film = undefined;
    }
    const strike = (x: number, y: number) => {
      if (!impact) return;
      if (gpu) return gpu.strike(x, y, impact);
      ctx.save();
      ctx.translate(x, y);
      drawImpact(ctx, impact);
      ctx.restore();
    };
    const motionOf = (player: Player, angle: number) => {
      let motion = motions.get(player.id);
      if (!motion || time - motion.time > 0.25) {
        motion = { x: player.x, y: player.y, time, angle };
        motions.set(player.id, motion);
      }
      return motion;
    };
    const stroke = (x: number, y: number, radius: number, draw: (c: CanvasRenderingContext2D) => void) => {
      const local = (c: CanvasRenderingContext2D) => {
        c.save();
        c.translate(x, y);
        draw(c);
        c.restore();
      };
      if (gpu) gpu.paint(x, y, radius, local);
      else local(ctx);
    };
    const drawRush = (player: Player) => {
      if (target || !player.alive || player.stun) return;
      const angle = player.id === world.you ? ownAim : player.aim;
      const model = models(player)?.draw;

      const rush = rushes.track(player, time, brush =>
        drawCharacter(brush, player, angle, time, world, room.lighting, motionOf(player, angle), strides.step(player.id), model, scene.held[player.weapon]()));
      if (!rush) return;

      const middle = { x: (rush.from.x + rush.to.x) / 2, y: (rush.from.y + rush.to.y) / 2 };
      if (gpu) gpu.paint(middle.x, middle.y, 160, c => drawSmear(c, rush, time), 40, rush.heading);
      else drawSmear(ctx, rush, time);
    };
    const drawPlayer = (player: Player) => {
      const x = player.x - camera.x,
        y = player.y - camera.y;
      if (x < -48 || y < -48 || x > camera.width + 48 || y > camera.height + 48) return;
      actors++;
      const own = player.id === world.you;
      const angle = own && player.alive ? ownAim : player.aim;
      if (impact?.id === player.id) strike(player.x, player.y);
      const cel = models(player);
      const model = cel?.draw;
      const step = strides.step(player.id);
      if (compare && own && model && !impact) {
        compare.capture(player, angle, player.alive ? time : 0, step, model);
        showPair = true;
      }

      if (!player.alive && player.pose === undefined) {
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
        if (gpu) {
          if (silhouette) gpu.silhouette(true);
          gpu.body(body.canvas, player.x, player.y, marked ? 0.52 : 1);
          if (silhouette) gpu.silhouette(false);
          if (marked) gpu.paint(player.x, player.y, 12, c => markBody(c, player, own));
          return;
        }
        ctx.save();
        if (silhouette) ctx.filter = "brightness(0)";
        if (marked) ctx.globalAlpha = 0.52;
        ctx.drawImage(body.canvas, player.x - 48, player.y - 48, 96, 96);
        if (marked) markBody(ctx, player, own);
        ctx.restore();
        return;
      }
      const motion = motionOf(player, angle);
      const empty = player.weapon === "fists" || player.pose !== undefined;
      const held = empty ? undefined : scene.held[player.weapon]();
      if (gpu) {
        if (own && !target) gpu.ring(player.x, player.y);
        if (target) gpu.silhouette(true);
        if (cel && (held || empty)) gpu.cels(camera, gpu.masked, player, angle, time, motion, step, cel.cut, held);
        else gpu.paint(player.x, player.y, 56, c => drawCharacter(c, player, angle, time, world, room.lighting, motion, step, model, held));
        if (target) gpu.silhouette(false);
        motion.time = time;
        return;
      }
      if (own && !target) {
        ctx.strokeStyle = `${YOU}bb`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(player.x, player.y, world.radius + 5, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (target) ctx.filter = "brightness(0)";
      drawCharacter(ctx, player, angle, time, world, room.lighting, motion, step, model, held);
      if (target) ctx.filter = "none";
      motion.time = time;
    };
    ctx.save();
    ctx.scale(width / camera.width, height / camera.height);
    ctx.translate(-camera.x, -camera.y);
    let fade: HTMLCanvasElement | null = null;
    if (gpu) {
      scenery = undefined;
      ctx.clearRect(camera.x, camera.y, camera.width, camera.height);
    } else {
      const { x, y, width, height } = camera;
      if (!scenery || scenery.revision !== cover.revision || x < scenery.area.left + 4 || y < scenery.area.top + 4 ||
          x + width > scenery.area.right || y + height > scenery.area.bottom) {
        const area = new DOMRect(Math.floor(x) - 128, Math.floor(y) - 128, width + 256, height + 256);
        const crop = (image: HTMLCanvasElement) => {
          const brush = layer(area.width, area.height);
          brush.drawImage(image, area.x, area.y, area.width, area.height, 0, 0, area.width, area.height);
          return brush.canvas;
        };
        scenery = { area, revision: cover.revision, floor: crop(room.floor), casts: crop(cover.casts), contact: crop(cover.contact) };
      }
      const { left, top } = scenery.area;
      ctx.drawImage(scenery.floor, left, top);
      ctx.save();
      ctx.globalAlpha = 0.55;
      ctx.drawImage(scenery.casts, left, top);
      ctx.globalCompositeOperation = "multiply";
      ctx.drawImage(scenery.contact, left + 1, top + 3);
      ctx.restore();
      fade = seen && fog.capture(ctx, seen.polygons, camera, seen.strength);
      for (const blast of effects.blasts) drawScorch(ctx, blast);
      cover.drawDebris(ctx);
      drawStains(ctx, effects.splats);
    }
    if (!target) {
      for (const item of pickups) {
        if (gpu) gpu.paint(item.x, item.y, 36, c => drawPickup(c, item, scene, time));
        else drawPickup(ctx, item, scene, time);
      }
    }
    if (target) {
      const palette = death ? "death" : ownAnimal;
      if (gpu) gpu.impactFrame(target, palette);
      else drawImpactFrame(ctx, camera, target.x - camera.x, target.y - camera.y, target.cel === "strike", palette);
    }
    if (impact && !victim) strike(impact.x, impact.y);
    if (!target || !death) {
      for (const shot of tracers) {
        const ms = Math.max(0, shot.age * 1000 / world.tick_rate);
        if (gpu) gpu.tracer(shot, ms);
        else drawTracer(ctx, shot, ms);
      }
    }
    if (!target) {
      for (const player of players) if (player.alive) drawSwing(stroke, player);
    }
    players.concat(seen?.sensed ?? []).forEach(drawRush);
    players.forEach(drawPlayer);
    if (gpu) {
      gpu.specks(effects.specks, !!target);
      if (!target) for (const blow of blows) drawBlow(stroke, blow, time * 1000, world.tick_rate);
      if (!target) {
        for (const g of grenades) gpu.paint(g.x, g.y, 80, c => drawGrenade(c, g, scene));
        gpu.blasts(time, effects);
      }
      gpu.furniture(!!target);
      seen?.sensed.forEach(drawPlayer);
      gpu.finish(seen, time, effects);
    } else {
      drawSpray(ctx, effects.specks, !!target);
      if (!target) for (const blow of blows) drawBlow(stroke, blow, time * 1000, world.tick_rate);
      if (!target) {
        for (const g of grenades) drawGrenade(ctx, g, scene);
        for (const blast of effects.blasts) drawBlast(ctx, blast, time * 1000 - blast.born, scene.blast);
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
    }
    ctx.restore();

    if (!gpu && !target) {
      if (room.glow && film === undefined) film = createFilm(width, height);
      const filtered = room.glow && film?.apply(ctx, room.glow, camera, time, fade);
      if (fade && !filtered) fog.shade(ctx);
    }

    if (!gpu && impact?.cel === "release") {
      ctx.save();
      ctx.globalAlpha = impact.strength;
      ctx.filter = "brightness(1.55) saturate(0.8)";
      ctx.drawImage(ctx.canvas, 0, 0);
      ctx.restore();
    }
    if (aimed && !target) {
      ctx.save();
      ctx.scale(width / camera.width, height / camera.height);
      ctx.translate(-camera.x, -camera.y);
      drawThrow(ctx, aimed);
      ctx.restore();
    }
    ctx.save();
    ctx.scale(width / view.width, height / view.height);
    drawHud(hud, ownAim, mouse, view, camera, effects, pickups);
    ctx.restore();
    ctx.canvas.style.filter = effects.grayscale > 0 ? `grayscale(${effects.grayscale})` : "";
    if (showPair) compare?.show();
    drawing = false;
  };

  return {
    draw,
    get mode() { return mode; },
    get actors() { return actors; },
    get revision() { return cover.revision; },
    ready: (player: Player) => cover.ready && (output?.ready ?? true) && !!models(player),
    advance: strides.advance,
    cover: cover.update,
    reset(players: Player[]) {
      for (const player of players) models(player);
      heldSize = null;
      strides.reset();
      motions.clear();
      rushes.reset();
      bodies.clear();
    },
    stop() {
      ctx.canvas.style.filter = "";
      scene.art.stop();
      output?.stop();
      film?.stop();
    },
  };
};
