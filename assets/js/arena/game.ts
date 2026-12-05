import { trackInput } from "./input";
import { interpolate } from "./interpolation";
import { connect } from "./net";
import { predict } from "./prediction";
import type { Frame, World } from "./protocol";
import { draw } from "./render";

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
      if (!prediction || !at) return;
      seq += 1;
      const next = { seq, ...input.sample(at) };
      prediction.apply(next);
      net.send(next);
    };

    const render = () => {
      raf = requestAnimationFrame(render);
      const server = me();
      const predicted = prediction?.position();
      if (!world || !others || !server || !predicted) return;
      const own = { ...server, ...predicted };
      const you = world.you;
      const players = [...others.players().filter((player) => player.id !== you), own];
      draw(ctx, world, players, input.aimFrom(own), input.mouse);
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
