import { trackInput } from "./input";
import { interpolate } from "./interpolation";
import { createEffects } from "./effects";
import { createFog } from "./fog";
import { connect } from "./net";
import { predict } from "./prediction";
import type { Frame, World } from "./protocol";
import type { Position } from "./rules";
import { createRenderer, type Tracer } from "./render";
import { settle, shoot } from "./rules";
import { createSounds } from "./sound";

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
    const input = trackInput(canvas);
    const sounds = createSounds();
    let heard = new Set<string>();
    let world: World | null = null;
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

    const net = connect(canvas.dataset.room!, canvas.dataset.token!, {
      onJoin: (joined) => {
        world = joined;
        prediction = predict(joined);
        others = interpolate(joined);
        fog = createFog(joined);
        canvas.width = joined.view.width;
        canvas.height = joined.view.height;
        renderer?.stop();
        renderer = createRenderer(ctx, joined);
      },
      onFrame: (next) => {
        if (frame && next.round !== frame.round) {
          effects.clear();
          renderer?.reset();
          killed.clear();
          splatted.clear();
          angles.clear();
          pending = [];
        }
        frame = next;
        others?.push(next);
        next.shots.forEach((shot) => {
          if (shot.hit) angles.set(shot.hit, Math.atan2(shot.y2 - shot.y1, shot.x2 - shot.x1));
        });
        const server = me();
        if (server) prediction?.reconcile(server);
        if (server) pending = pending.filter((shot) => shot.seq > server.seq);
      },
    });

    const send = () => {
      const at = prediction?.position();
      const server = me();
      if (!world || !prediction || !others || !at || !server) return;
      seq += 1;
      const sampled = input.sample(at);
      const next = {
        seq,
        ...sampled,
        fire: sampled.fire && server.alive,
        reload: sampled.reload && server.alive,
        view_tick: others.renderTick(),
      };
      const event = prediction.apply(next);
      if (event === "fired") {
        const from = prediction.position()!;
        const targets = others
          .players()
          .filter((player) => player.id !== world!.you && player.alive && !killed.has(player.id));
        const { hit, to } = shoot(from, next.aim, targets, world);
        fired.push({ x1: from.x, y1: from.y, x2: to.x, y2: to.y, age: 0, at: performance.now() });
        sounds.shot();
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
      const own = server.alive ? { ...server, ...predicted } : server;
      const you = world.you;
      input.camera.x = Math.round(Math.min(Math.max(own.x - world.view.width / 2, 0), world.width - world.view.width));
      input.camera.y = Math.round(Math.min(Math.max(own.y - world.view.height / 2, 0), world.height - world.view.height));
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
      const players = [...drawn, own];
      fired = fired.filter((tracer) => now - tracer.at < 10 * tickMs);
      const theirs = others.shots().filter((shot) => shot.shooter !== you);
      const keys = theirs.map((shot) => `${shot.shooter}:${Math.round(others!.renderTick() - shot.age)}`);
      theirs.forEach((shot, i) => {
        if (heard.has(keys[i])) return;
        sounds.otherShot(shot.x1, world!.width);
        if (shot.hit) effects.hit({ x: shot.x2, y: shot.y2 }, Math.atan2(shot.y2 - shot.y1, shot.x2 - shot.x1));
      });
      heard = new Set(keys);
      const banner =
        frame!.phase !== "round_over"
          ? null
          : frame!.winner === you
            ? `Round won · ${frame!.wins[you]}`
            : "Round lost";
      const tracers = [
        ...theirs,
        ...fired.map((tracer) => ({ ...tracer, age: (now - tracer.at) / tickMs })),
      ];
      renderer?.draw(
        now / 1000,
        players,
        input.aimFrom(own),
        input.mouse,
        input.camera,
        tracers,
        server.alive ? prediction!.gun() : null,
        effects.frame(now),
        server.alive && fogged
          ? { polygons: fog!.visible(own), sensed: drawn.filter((player) => fog!.sensed(own, player)) }
          : null,
        banner,
      );
    };

    let raf = requestAnimationFrame(render);

    this.stop = () => {
      cancelAnimationFrame(raf);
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
