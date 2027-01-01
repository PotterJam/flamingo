import { createCamera, renderSize, viewport } from "./camera";
import { trackInput } from "./input";
import { interpolate } from "./interpolation";
import { createEffects } from "./effects";
import { createBlows } from "./blows";
import { land, melee } from "./strikes";
import { createFog } from "./fog";
import { frameMeter } from "./frameMeter";
import { predictThrow } from "./grenades";
import { connect } from "./net";
import { createDestruction } from "./destruction";
import { predict } from "./prediction";
import type { Frame, Player, World } from "./protocol";
import type { Position } from "./rules";
import { createRenderer } from "./render";
import { startScene, takeScene } from "./scene";
import type { Tracer } from "./tracer";
import { dashing, shoot } from "./rules";
import { createSounds } from "./sound";
import { showWinner } from "./winner";

const MAX_CATCH_UP = 3;
const KNOCK_MS = 90;

interface ArenaGameHook {
  el: HTMLCanvasElement;
  stop: () => void;
}

const ArenaGame = {
  mounted(this: ArenaGameHook) {
    const canvas = this.el;
    const panel = document.getElementById("arena-performance");
    const meter = panel && frameMeter(panel, canvas);
    const countdown = document.querySelector<HTMLOutputElement>("#arena-countdown")!;
    const respawn = document.querySelector<HTMLButtonElement>("#arena-respawn");
    const fogged = canvas.dataset.fog === "true";
    const ctx = canvas.getContext("2d")!;
    let preload = takeScene();
    let renderer: ReturnType<typeof createRenderer> | null = null;
    const input = trackInput(canvas, document.querySelector<HTMLDialogElement>("#arena-menu")!);
    const sounds = createSounds(preload?.sounds);
    const refill = document.querySelector<HTMLButtonElement>("#arena-refill");
    let pending: { strip: HTMLElement; start: number } | null = null;

    const onWinner = () => {
      const strip = document.querySelector<HTMLElement>(".arena-result[hidden]");
      if (!strip) return;

      const elapsed = Number(strip.dataset.elapsed);
      const start = performance.now() - elapsed;
      if (elapsed >= parseFloat(strip.style.getPropertyValue("--duration"))) {
        showWinner(strip, sounds, start);
      } else {
        pending = { strip, start };
      }
    };
    window.addEventListener("arena:winner", onWinner);
    onWinner();

    let world: World | null = null;
    let destruction: ReturnType<typeof createDestruction>;
    let frame: Frame | null = null;
    let ready = false;
    let prediction: ReturnType<typeof predict> | null = null;
    let fog: ReturnType<typeof createFog> | null = null;
    let others: ReturnType<typeof interpolate> | null = null;
    let blows: ReturnType<typeof createBlows> | null = null;
    let previousGrenades: Frame["grenades"] = [];
    let thrown = 0;
    let fired: (Tracer & { at: number })[] = [];
    let clock: number | null = null;
    let sent = 0;
    const effects = createEffects();
    const killed = new Map<string, { from: Position; to: Player; at: number }>();

    const me = () => frame?.players.find((player) => player.id === world?.you);

    let camera = createCamera();
    let view: World["view"];
    let pixelRatio: number;

    const resize = () => {
      if (!world) return;
      const { clientWidth, clientHeight } = canvas;
      pixelRatio = window.devicePixelRatio;
      view = viewport(world, clientWidth / clientHeight);
      input.updateMouse(view);

      const size = renderSize(clientWidth, clientHeight, pixelRatio);
      if (canvas.width !== size.width) canvas.width = size.width;
      if (canvas.height !== size.height) canvas.height = size.height;
    };

    window.addEventListener("resize", resize);

    const updateCover = (update: ReturnType<typeof destruction.present>) => {
      if (!update) return;
      const { displayed } = destruction;
      if (update.changed) fog?.update(displayed.pieces);
      renderer?.cover(update.broken, update.damage, !!frame);
      const listener = camera.listener() ?? prediction?.position();
      if (listener) sounds.environment(displayed, listener, update.struck, update.shattered);
    };

    const net = connect(canvas.dataset.room!, canvas.dataset.token!, {
      onJoin: (joined) => {
        meter?.reset();
        world = joined;
        fog = createFog(joined);
        destruction = createDestruction(joined);
        frame = null;
        ready = false;
        prediction = predict(joined, destruction.before);
        others = interpolate(joined);
        blows = createBlows(joined);
        resize();
        renderer?.stop();
        renderer = createRenderer(ctx, destruction.displayed, startScene(joined, preload), document.getElementById("arena-world")!);
        preload = undefined;
      },
      onFrame: (next) => {
        if (next.countdown !== frame?.countdown) countdown.value = next.countdown?.toString() ?? "";

        if (next.round !== frame?.round) {
          camera = createCamera();
          input.reset();
          effects.clear();
          renderer?.reset(next.players);
          killed.clear();
          blows?.clear();
          thrown = 0;
          previousGrenades = [];
        }
        const server = next.players.find((player) => player.id === world?.you);
        const hits = next.shots.concat(next.blasts.flatMap((blast) => blast.hits));
        if (server) {
          if (frame?.phase === "countdown" && next.phase === "playing") input.sample(server);
          if (refill) refill.hidden = !server.alive || server.weapon === "fists" || server.grenades > 0 || next.phase !== "playing";
          updateCover(destruction.receive(next, server.seq));
          prediction?.reconcile(server, next.phase);
          const cue = effects.confirm(hits, server.id);
          if (cue) sounds[cue]();

          const listener = camera.listener() ?? server;
          for (const player of next.players) {
            if (player.stun !== 1 || frame?.players.some((p) => p.id === player.id && p.stun === 1)) continue;
            sounds.nearby(destruction.displayed, listener, player, "smack");
          }

          for (const item of next.collected) {
            if (item.player === server.id) sounds.nearby(destruction.displayed, listener, item, `take-${item.kind}`);
          }
        }

        for (const ping of next.pings) {
          if (ping.player !== world?.you) effects.pulse(ping, performance.now());
        }

        frame = next;
        others?.push(next);
        for (const player of next.players) blows?.revive(player);
        hits.forEach((shot) => {
          if (!shot.hit) return;
          if (shot.hit === world?.you) {
            camera.hit(Math.atan2(shot.y2 - shot.y1, shot.x2 - shot.x1), performance.now());
            if (shot.lethal) camera.watch(shot.shooter);
          }

          if (shot.broke) {
            const at = { x: shot.x2, y: shot.y2 };
            sounds.nearby(destruction.displayed, camera.listener() ?? prediction?.position() ?? at, at, "snap");
          }

          if (shot.strike) {
            blows?.confirm(shot, next.players.find((player) => player.id === shot.hit)!, next.tick, performance.now());
            return;
          }

          if (shot.lethal && shot.shooter === world?.you) {
            const from = { x: shot.x2, y: shot.y2 };
            const victim = next.players.find((player) => player.id === shot.hit)!;
            killed.set(victim.id, { from, to: victim, at: performance.now() });
          }
        });
        if (server) blows?.acknowledge(server.seq, others!.renderTick());
      },
    });

    const targets = (view: number) => {
      const standing = new Set(frame!.players.filter((player) => player.alive).map((player) => player.id));
      return others!.snapshot(view).players
        .filter((player) => player.id !== world!.you && player.alive && standing.has(player.id))
        .map((player) => blows!.shoved(player, view));
    };

    const send = () => {
      const at = prediction?.position();
      const server = me();
      if (!world || !prediction || !others || !at || !server) return;
      const { shotAim, ...sampled } = input.sample(at);
      if (frame?.phase !== "playing" || !server.alive || server.stun) return;
      const held = prediction.gun()!;
      const { input: next, event } = prediction.apply({
        ...sampled,
        aim: shotAim && melee(held) ? shotAim(at) : sampled.aim,
        fire: !!shotAim,
        view_tick: others.renderTick(),
      });
      if (next.toss && held.weapon !== "fists") {
        others.toss(prediction.position()!, next, held.weapon, held.ammo);
        sounds.toss();
      }
      if (next.throw && server.grenades && server.seq >= thrown) {
        thrown = next.seq;
        sounds.toss();
      }
      const body = prediction.position()!;
      if (body.strike && body.swing === world.fists.moves[body.strike].contact) {
        const { people, pieces } = land(body, targets(next.view_tick), world);
        const now = performance.now();
        for (const { target, heading, along } of people) {
          blows!.add(target, body.strike, body, heading, along, next.seq, world, now);
          sounds.nearby(destruction.displayed, body, target, body.strike === "bat" ? "bat" : "smack");
        }
        if (people.length || pieces.length) camera.hit(body.heading, now);
        if (pieces.length) updateCover(destruction.predict(next.seq, [{ impacts: pieces, aim: body.heading }]));
      }
      if (body.strike && body.swing === 0) sounds.toss();
      const { weapon } = prediction.gun()!;
      if (event === "fired" && shotAim && (weapon === "pistol" || weapon === "shotgun")) {
        const from = prediction.position()!;
        next.aim = shotAim(from);
        const rays = shoot(from, next.aim, targets(next.view_tick), world, weapon, next.seq);
        const at = performance.now();
        sounds.shot(0, weapon);
        for (const { aim, hit, to, expired, flash } of rays) {
          fired.push({ x1: from.x, y1: from.y, x2: to.x, y2: to.y, hit: hit?.id ?? null, flash, expired, age: 0, at });
          if (hit) effects.hit(to, aim);
        }
        if (rays.some((ray) => ray.impacts.length)) updateCover(destruction.predict(next.seq, rays));
        if (rays.some((ray) => ray.hit)) sounds.hit();
        if (prediction.gun()!.reloading) sounds.reload();
      }
      if (next.dash && prediction.position()!.dash === world.dash.ticks + world.dash.recharge) sounds.toss();
      if (event === "reloading") sounds.reload();
      if (event === "dry") sounds.dry();
      net.send(next);
    };

    const render = () => {
      raf = requestAnimationFrame(render);
      const server = me();
      if (!world || !others || !frame || !server) return;
      if (pixelRatio !== window.devicePixelRatio) resize();
      const tickMs = 1000 / world.tick_rate;
      const now = performance.now();
      clock ??= now;
      const due = Math.floor((now - clock) / tickMs);
      sent = Math.max(sent, due - MAX_CATCH_UP);
      while (sent < due) {
        sent += 1;
        send();
      }
      const predicted = prediction?.drawn((now - clock) / tickMs - sent);
      if (!predicted) return;
      const own = server.alive ? { ...server, ...predicted, ...prediction!.gun() } : server;
      if (server.alive && frame?.phase === "playing" && thrown > server.seq) own.grenades = 0;
      const you = world.you;
      const snapshot = others.snapshot();
      const drawn = snapshot.players.flatMap((player) => {
        if (player.id === you) return [];
        const reeling = blows!.pose(player, others!.renderTick(), now);
        if (reeling) return [reeling];
        const kill = killed.get(player.id);
        if (!kill) return [player];
        if (now - kill.at >= KNOCK_MS && !player.alive) killed.delete(player.id);
        const t = 1 - (1 - Math.min((now - kill.at) / KNOCK_MS, 1)) ** 2;
        const x = kill.from.x + (kill.to.x - kill.from.x) * t;
        const y = kill.from.y + (kill.to.y - kill.from.y) * t;
        return [{ ...kill.to, x, y }];
      });
      const { due: frames, tracers: remote } = others.shots();
      const listener = camera.listener() ?? own;
      for (const next of frames) {
        for (const shot of next.shots) {
          if (shot.shooter === you) continue;
          if (shot.flash) sounds.nearby(destruction.displayed, listener, { x: shot.x1, y: shot.y1 }, shot.flash);
          effects.present(shot, you);
        }
        const player = next.players.find((player) => player.id === you);
        if (player) updateCover(destruction.present(next, player.seq));

        for (const g of next.grenades) {
          if (!g.bounced) continue;
          const before = previousGrenades.find((p) => p.shooter === g.shooter && p.seq === g.seq);
          if (!before?.bounced) sounds.nearby(destruction.displayed, listener, g, "bounce");
        }
        previousGrenades = next.grenades;

        for (const item of next.collected) {
          if (item.player !== you) sounds.nearby(destruction.displayed, listener, item, `take-${item.kind}`);
        }

        for (const blast of next.blasts) {
          effects.explode(blast, now, fog!.polygon(blast));
          sounds.nearby(destruction.displayed, listener, blast, "blast");
          for (const hit of blast.hits) {
            if (!hit.lethal || hit.shooter !== you) effects.present(hit, you);
          }
        }
      }

      const fx = effects.frame(now, you);
      if (pending && !fx.impact && frame && frame.phase !== "playing" && pending.strip.id === `arena-winner-${frame.round}`) {
        if (pending.strip.isConnected) showWinner(pending.strip, sounds, pending.start);
        pending = null;
      }

      const spectating = !own.alive && fx.grayscale === 0;
      if (respawn) respawn.hidden = !spectating;

      const cursor = own.alive ? input.mouse : null;
      const controls = input.spectator(spectating);
      const { offset, subject } = spectating
        ? camera.spectate(world, view, own, drawn, controls, now)
        : { offset: { ...view, ...camera.follow(world, view, own, cursor, now, input.peeking()) }, subject: undefined };

      input.setView(own, offset);
      canvas.toggleAttribute("data-spectating", spectating);
      if (frame.phase === "countdown" || frame.phase === "playing" || frame.phase === "impact") {
        for (const { id, alive } of frame.players) {
          const button = document.getElementById(`watch-${id}`) as HTMLButtonElement | null;
          if (!button) continue;
          button.parentElement!.toggleAttribute("data-dead", !alive);
          const disabled = !spectating || !alive;
          if (button.disabled !== disabled) button.disabled = disabled;
          const pressed = String(id === subject?.id);
          if (button.ariaPressed !== pressed) button.ariaPressed = pressed;
        }
      }

      const viewer = subject ?? own;
      const othersInView = subject ? [...drawn.filter((p) => p !== subject), own] : drawn;

      for (const player of [...drawn, own]) {
        if (player.pose !== undefined) continue;
        const contact = renderer?.advance(player, now / 1000);
        if (!contact) continue;
        const phase = player === own ? frame.phase : snapshot.phase;
        if (phase === "playing") sounds.footstep(destruction.displayed, listener, player, contact, viewer);
      }

      const strength = viewer.alive ? 1 : fx.grayscale;
      const seen = fogged && strength > 0 ? { ...fog!.view(viewer, othersInView), strength } : null;
      const opponents = seen && !viewer.alive ? drawn.filter((p) => !seen.sensed.includes(p)) : seen?.visible ?? othersInView;
      const players = [...opponents, viewer];
      const armed = own.alive && !own.stun && !dashing(own, world) && own.grenades;
      const aiming = input.aiming() && frame.phase === "playing" && armed;
      let aimed = null;
      if (aiming) {
        const [from, to] = [prediction!.drawn(0)!, prediction!.drawn(1)!];
        const stride = { x: to.x - from.x, y: to.y - from.y };
        aimed = predictThrow(destruction.displayed, own, stride, input.aimFrom(own), players);
      }
      const hud = spectating ? { roster: drawn, visible: seen ? players.concat(seen.sensed) : players } : own.alive ? own : null;

      fired = fired.filter((tracer) => now - tracer.at < 10 * tickMs);
      const tracers = [
        ...remote.filter((shot) => shot.shooter !== you),
        ...fired.map((tracer) => ({ ...tracer, age: (now - tracer.at) / tickMs })),
      ];
      const draw = meter ? performance.now() : 0;
      renderer?.draw(
        now / 1000,
        players,
        own.animal,
        own.stun ? own.aim : input.aimFrom(own),
        input.mouse,
        offset,
        view,
        tracers,
        hud,
        fx,
        others.grenades(),
        snapshot.pickups,
        seen,
        aimed,
        blows!.all(),
      );

      if (meter && renderer && frame.phase !== "loading") {
        const { actors, revision, mode } = renderer;
        meter.sample({ start: now, draw, end: performance.now(), actors, revision }, mode);
      }

      if (frame.phase === "loading" && !ready && renderer?.ready(own)) {
        ready = true;
        net.ready();
      }
    };

    let raf = requestAnimationFrame(render);

    this.stop = () => {
      cancelAnimationFrame(raf);
      meter?.stop();
      window.removeEventListener("arena:winner", onWinner);
      window.removeEventListener("resize", resize);
      preload?.art.stop();
      renderer?.stop();
      input.stop();
      net.stop();
      sounds.stop();
    };
  },

  destroyed(this: ArenaGameHook) {
    this.stop();
  },
};

export default ArenaGame;
