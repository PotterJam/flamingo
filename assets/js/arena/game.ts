import { trackInput } from "./input";
import { interpolate } from "./interpolation";
import { connect } from "./net";
import { predict } from "./prediction";
import type { Frame, World } from "./protocol";
import { draw, type Tracer } from "./render";
import { edge } from "./rules";

interface ArenaGameHook {
  el: HTMLCanvasElement;
  stop: () => void;
}

const ArenaGame = {
  mounted(this: ArenaGameHook) {
    const canvas = this.el;
    const ctx = canvas.getContext("2d")!;
    const input = trackInput(canvas);
    let world: World | null = null;
    let frame: Frame | null = null;
    let prediction: ReturnType<typeof predict> | null = null;
    let others: ReturnType<typeof interpolate> | null = null;
    let seq = 0;
    let fired: (Tracer & { at: number })[] = [];
    let sender: number | undefined;

    const me = () => frame?.players.find((player) => player.id === world?.you);

    const net = connect(canvas.dataset.room!, canvas.dataset.token!, {
      onJoin: (joined) => {
        world = joined;
        prediction = predict(joined);
        others = interpolate(joined);
        canvas.width = joined.width;
        canvas.height = joined.height;
        sender = window.setInterval(send, 1000 / joined.tick_rate);
      },
      onFrame: (next) => {
        frame = next;
        others?.push(next);
        const server = me();
        if (server) prediction?.reconcile(server);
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
        view_tick: others.renderTick(),
      };
      if (prediction.apply(next)) {
        const from = prediction.position()!;
        const to = edge(from, next.aim, world);
        fired.push({ x1: from.x, y1: from.y, x2: to.x, y2: to.y, age: 0, at: performance.now() });
      }
      net.send(next);
    };

    const render = () => {
      raf = requestAnimationFrame(render);
      const server = me();
      const predicted = prediction?.position();
      if (!world || !others || !server || !predicted) return;
      const tickMs = 1000 / world.tick_rate;
      const now = performance.now();
      const own = server.alive ? { ...server, ...predicted } : server;
      const you = world.you;
      const players = [...others.players().filter((player) => player.id !== you), own];
      fired = fired.filter((tracer) => now - tracer.at < 10 * tickMs);
      const tracers = [
        ...others.shots().filter((shot) => shot.shooter !== you),
        ...fired.map((tracer) => ({ ...tracer, age: (now - tracer.at) / tickMs })),
      ];
      draw(ctx, world, players, input.aimFrom(own), input.mouse, tracers);
    };

    let raf = requestAnimationFrame(render);

    this.stop = () => {
      cancelAnimationFrame(raf);
      window.clearInterval(sender);
      input.stop();
      net.stop();
    };
  },

  destroyed(this: ArenaGameHook) {
    this.stop();
  },
};

export default ArenaGame;
