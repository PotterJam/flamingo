import { Socket } from "phoenix";
import { trackInput } from "./input";
import type { Frame, World } from "./protocol";
import { draw } from "./render";

const SEND_MS = 1000 / 30;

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
    let sent = "";

    const socket = new Socket("/arena");
    socket.connect();
    const channel = socket.channel(`arena:${canvas.dataset.room}`, {
      token: canvas.dataset.token,
    });
    channel.join().receive("ok", (joined: World) => {
      world = joined;
      canvas.width = joined.width;
      canvas.height = joined.height;
    });
    channel.on("frame", (next: Frame) => (frame = next));

    const me = () => frame?.players.find((player) => player.id === world?.you);

    const send = () => {
      const player = me();
      if (!player) return;
      const next = input.sample(player);
      const key = JSON.stringify(next);
      if (key === sent) return;
      sent = key;
      channel.push("input", next);
    };

    const render = () => {
      raf = requestAnimationFrame(render);
      const player = me();
      if (!world || !frame || !player) return;
      draw(ctx, world, frame.players, input.aimFrom(player), input.mouse);
    };

    let raf = requestAnimationFrame(render);
    const sender = window.setInterval(send, SEND_MS);

    this.stop = () => {
      cancelAnimationFrame(raf);
      window.clearInterval(sender);
      input.stop();
      socket.disconnect();
    };
  },

  destroyed(this: ArenaGameHook) {
    this.stop();
  },
};

export default ArenaGame;
