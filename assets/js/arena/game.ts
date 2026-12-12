import { createCamera, viewport } from "./camera";
import { trackInput } from "./input";
import { interpolate } from "./interpolation";
import { createEffects } from "./effects";
import { createFog } from "./fog";
import { connect } from "./net";
import { createDestruction } from "./destruction";
import { predict } from "./prediction";
import type { Frame, World } from "./protocol";
import type { Position } from "./rules";
import { createRenderer, type Tracer } from "./render";
import { settle, shoot } from "./rules";
import { createSounds } from "./sound";
import { showWinner } from "./winner";

const MAX_CATCH_UP = 3;
const KILL_GRACE_MS = 500;
const KNOCK_MS = 90;

interface ArenaGameHook {
  el: HTMLCanvasElement;
  stop: () => void;
}

const ArenaGame = {
  mounted(this: ArenaGameHook) {
    const canvas = this.el;
    const fogged = canvas.dataset.fog === "true";
    const ctx = canvas.getContext("2d")!;
    let renderer: ReturnType<typeof createRenderer> | null = null;
    const input = trackInput(canvas, document.querySelector<HTMLDialogElement>("#arena-menu")!);
    const sounds = createSounds();
    const onWinner = () => {
      const strip = document.querySelector<HTMLElement>(".arena-result[data-animal]");
      if (strip) showWinner(strip, sounds);
    };
    window.addEventListener("arena:winner", onWinner);
    onWinner();

    let world: World | null = null;
    let destruction: ReturnType<typeof createDestruction>;
    let frame: Frame | null = null;
    let prediction: ReturnType<typeof predict> | null = null;
    let fog: ReturnType<typeof createFog> | null = null;
    let others: ReturnType<typeof interpolate> | null = null;
    let seq = 0;
    let fired: (Tracer & { at: number })[] = [];
    let clock: number | null = null;
    let sent = 0;
    const effects = createEffects();
    const angles = new Map<string, number>();
    const killed = new Map<string, { from: Position; to: Position; at: number }>();
    const splatted = new Set<string>();
    let alive = new Map<string, boolean>();
    let pending: { seq: number; id: string }[] = [];

    const me = () => frame?.players.find((player) => player.id === world?.you);

    let camera = createCamera();
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    const resize = () => {
      if (!world) return;

      const view = viewport(world, canvas.clientWidth / canvas.clientHeight);

      if (canvas.width !== view.width || canvas.height !== view.height) {
        canvas.width = view.width;
        canvas.height = view.height;
      }

      input.updateMouse();
    };

    window.addEventListener("resize", resize);

    const updateCover = (update: ReturnType<typeof destruction.present>) => {
      if (!update) return;
      const { displayed } = destruction;
      if (update.changed) fog = createFog(displayed);
      renderer?.cover(update.broken, update.damage, !!frame && !reducedMotion.matches);
      const listener = prediction?.position();
      if (listener) sounds.environment(displayed, listener, update.struck, update.shattered);
    };

    const net = connect(canvas.dataset.room!, canvas.dataset.token!, {
      onJoin: (joined) => {
        world = joined;
        destruction = createDestruction(joined);
        frame = null;
        prediction = predict(joined, destruction.before);
        others = interpolate(joined);
        resize();
        renderer?.stop();
        renderer = createRenderer(ctx, destruction.displayed);
      },
      onFrame: (next) => {
        if (frame && next.round !== frame.round) {
          camera = createCamera();
          effects.clear();
          renderer?.reset();
          killed.clear();
          splatted.clear();
          angles.clear();
          pending = [];
        }
        const server = next.players.find((player) => player.id === world?.you);
        if (server) {
          updateCover(destruction.receive(next, server.seq));
          prediction?.reconcile(server);
          pending = pending.filter((shot) => shot.seq > server.seq);
        }
        frame = next;
        others?.push(next);
        next.shots.forEach((shot) => {
          if (!shot.hit) return;
          const angle = Math.atan2(shot.y2 - shot.y1, shot.x2 - shot.x1);
          angles.set(shot.hit, angle);
          if (shot.hit === world?.you) camera.hit(angle, performance.now());
        });
      },
    });

    const send = () => {
      const at = prediction?.position();
      const server = me();
      if (!world || !prediction || !others || !at || !server) return;
      const { shotAim, ...sampled } = input.sample(at);
      if (frame?.phase !== "playing") return;
      seq += 1;
      const next = {
        seq,
        ...sampled,
        fire: !!shotAim && server.alive,
        reload: sampled.reload && server.alive,
        view_tick: others.renderTick(),
      };
      const event = prediction.apply(next);
      if (event === "fired" && shotAim) {
        const from = prediction.position()!;
        next.aim = shotAim(from);
        const targets = others
          .players()
          .filter((player) => player.id !== world!.you && player.alive && !killed.has(player.id));
        const { hit, to, impacts } = shoot(from, next.aim, targets, world);
        fired.push({ x1: from.x, y1: from.y, x2: to.x, y2: to.y, age: 0, at: performance.now() });
        sounds.shot();
        if (impacts.length) updateCover(destruction.predict(seq, impacts, next.aim));
        if (hit) {
          const latest = frame?.players.find((player) => player.id === hit.id) ?? hit;
          const owed = pending.filter((shot) => shot.id === hit.id).length * world.pistol.damage;
          pending.push({ seq, id: hit.id });
          angles.set(hit.id, next.aim);
          effects.hit(to, next.aim);
          if (latest.health - owed <= world.pistol.damage) {
            sounds.kill();
            effects.kill(hit, next.aim);
            const push = world.pistol.knockback;
            const to = settle({ x: hit.x + Math.cos(next.aim) * push, y: hit.y + Math.sin(next.aim) * push }, world);
            killed.set(hit.id, { from: hit, to, at: performance.now() });
            splatted.add(hit.id);
          } else sounds.hit();
        }
        if (prediction.gun()!.reloading > 0) sounds.reload();
      }
      if (event === "reloading") sounds.reload();
      if (event === "dry") sounds.dry();
      net.send(next);
    };

    const render = () => {
      raf = requestAnimationFrame(render);
      const server = me();
      if (!world || !others || !server) return;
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
      const you = world.you;
      const cursor = own.alive && !reducedMotion.matches ? input.mouse : null;
      const offset = camera.follow(world, canvas, own, cursor, now, input.peeking());
      input.setView(own, offset);
      const drawn = others.players().flatMap((player) => {
        if (player.id === you) return [];
        const kill = killed.get(player.id);
        if (!kill) return [player];
        if (!player.alive || now - kill.at > KILL_GRACE_MS) killed.delete(player.id);
        if (now - kill.at > KILL_GRACE_MS) splatted.delete(player.id);
        const t = 1 - (1 - Math.min((now - kill.at) / KNOCK_MS, 1)) ** 2;
        const x = kill.from.x + (kill.to.x - kill.from.x) * t;
        const y = kill.from.y + (kill.to.y - kill.from.y) * t;
        return player.alive && now - kill.at <= KILL_GRACE_MS ? [{ ...player, x, y, alive: false }] : [player];
      });
      const raw = [...others.players().filter((player) => player.id !== you), server];
      raw.forEach((player) => {
        if (alive.get(player.id) && !player.alive) {
          if (splatted.has(player.id)) splatted.delete(player.id);
          else effects.kill(player, angles.get(player.id) ?? Math.random() * Math.PI * 2);
        }
      });
      alive = new Map(raw.map((player) => [player.id, player.alive]));
      const { due: frames, tracers: remote } = others.shots();
      for (const next of frames) {
        for (const shot of next.shots) {
          if (shot.shooter === you) continue;
          sounds.otherShot(destruction.displayed, own, { x: shot.x1, y: shot.y1 });
          if (shot.hit) effects.hit({ x: shot.x2, y: shot.y2 }, Math.atan2(shot.y2 - shot.y1, shot.x2 - shot.x1));
        }
        const player = next.players.find((player) => player.id === you);
        if (player) updateCover(destruction.present(next, player.seq));
      }
      const seen = server.alive && fogged ? fog!.view(own, drawn) : null;
      const players = [...(seen?.visible ?? drawn), own];
      fired = fired.filter((tracer) => now - tracer.at < 10 * tickMs);
      const tracers = [
        ...remote.filter((shot) => shot.shooter !== you),
        ...fired.map((tracer) => ({ ...tracer, age: (now - tracer.at) / tickMs })),
      ];
      renderer?.draw(
        now / 1000,
        players,
        input.aimFrom(own),
        input.mouse,
        offset,
        tracers,
        own.alive ? own : null,
        effects.frame(now),
        seen,
      );
    };

    let raf = requestAnimationFrame(render);

    this.stop = () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("arena:winner", onWinner);
      window.removeEventListener("resize", resize);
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
