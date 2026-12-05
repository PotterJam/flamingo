import { Socket } from "phoenix";

type World = { width: number; height: number; radius: number; you: string };
type Frame = { tick: number; players: { id: string; x: number; y: number }[] };

const KEYS: Record<string, [number, number]> = {
  KeyW: [0, -1],
  ArrowUp: [0, -1],
  KeyS: [0, 1],
  ArrowDown: [0, 1],
  KeyA: [-1, 0],
  ArrowLeft: [-1, 0],
  KeyD: [1, 0],
  ArrowRight: [1, 0],
};

interface ArenaGameHook {
  el: HTMLCanvasElement;
  socket: Socket;
  stop: () => void;
}

const ArenaGame = {
  mounted(this: ArenaGameHook) {
    const canvas = this.el;
    const ctx = canvas.getContext("2d")!;
    const held = new Set<string>();
    let world: World | null = null;
    let frame: Frame | null = null;
    let sent = "0,0";

    this.socket = new Socket("/arena");
    this.socket.connect();
    const channel = this.socket.channel(`arena:${canvas.dataset.room}`, {
      token: canvas.dataset.token,
    });
    channel.join().receive("ok", (joined: World) => {
      world = joined;
      canvas.width = joined.width;
      canvas.height = joined.height;
    });
    channel.on("frame", (next: Frame) => (frame = next));

    const sendMove = () => {
      let x = 0;
      let y = 0;
      held.forEach((code) => {
        x += KEYS[code][0];
        y += KEYS[code][1];
      });
      const move = { x: Math.sign(x), y: Math.sign(y) };
      const key = `${move.x},${move.y}`;
      if (key === sent) return;
      sent = key;
      channel.push("input", move);
    };

    const onKey = (event: KeyboardEvent) => {
      if (!(event.code in KEYS)) return;
      event.preventDefault();
      if (event.type === "keydown") held.add(event.code);
      else held.delete(event.code);
      sendMove();
    };

    const onBlur = () => {
      held.clear();
      sendMove();
    };

    const draw = () => {
      raf = requestAnimationFrame(draw);
      if (!world || !frame) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.lineWidth = 3;
      ctx.strokeStyle = "#111827";
      for (const player of frame.players) {
        ctx.fillStyle = player.id === world.you ? "#f472b6" : "#a8a29e";
        ctx.beginPath();
        ctx.arc(player.x, player.y, world.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    };

    let raf = requestAnimationFrame(draw);
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onKey);
    window.addEventListener("blur", onBlur);

    this.stop = () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKey);
      window.removeEventListener("blur", onBlur);
      this.socket.disconnect();
    };
  },

  destroyed(this: ArenaGameHook) {
    this.stop();
  },
};

export default ArenaGame;
