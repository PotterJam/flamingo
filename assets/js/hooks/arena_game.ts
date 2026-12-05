import { Socket } from "phoenix";

type World = { width: number; height: number; radius: number; you: string };
type Player = { id: string; x: number; y: number; aim: number };
type Frame = { tick: number; players: Player[] };

const SEND_MS = 1000 / 30;
const AIM_LENGTH = 36;
const CROSSHAIR = 11;
const CROSSHAIR_GAP = 4;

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
    const mouse = { x: 0, y: 0 };
    let world: World | null = null;
    let frame: Frame | null = null;
    let sent = "";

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

    const me = () => frame?.players.find((player) => player.id === world?.you);
    const aimFrom = (player: Player) => Math.atan2(mouse.y - player.y, mouse.x - player.x);

    const sendInput = () => {
      const player = me();
      if (!player) return;
      let x = 0;
      let y = 0;
      held.forEach((code) => {
        x += KEYS[code][0];
        y += KEYS[code][1];
      });
      const input = { x: Math.sign(x), y: Math.sign(y), aim: aimFrom(player) };
      const key = JSON.stringify(input);
      if (key === sent) return;
      sent = key;
      channel.push("input", input);
    };

    const onKey = (event: KeyboardEvent) => {
      if (!(event.code in KEYS)) return;
      event.preventDefault();
      if (event.type === "keydown") held.add(event.code);
      else held.delete(event.code);
    };

    const onPointer = (event: PointerEvent) => {
      const box = canvas.getBoundingClientRect();
      mouse.x = ((event.clientX - box.left) / box.width) * canvas.width;
      mouse.y = ((event.clientY - box.top) / box.height) * canvas.height;
    };

    const onBlur = () => held.clear();

    const draw = () => {
      raf = requestAnimationFrame(draw);
      if (!world || !frame) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.lineWidth = 3;
      ctx.strokeStyle = "#111827";
      for (const player of frame.players) {
        const mine = player.id === world.you;
        const aim = mine ? aimFrom(player) : player.aim;
        ctx.beginPath();
        ctx.moveTo(player.x, player.y);
        ctx.lineTo(player.x + Math.cos(aim) * AIM_LENGTH, player.y + Math.sin(aim) * AIM_LENGTH);
        ctx.stroke();
        ctx.fillStyle = mine ? "#f472b6" : "#a8a29e";
        ctx.beginPath();
        ctx.arc(player.x, player.y, world.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        ctx.moveTo(mouse.x + dx * CROSSHAIR_GAP, mouse.y + dy * CROSSHAIR_GAP);
        ctx.lineTo(mouse.x + dx * CROSSHAIR, mouse.y + dy * CROSSHAIR);
      }
      ctx.stroke();
    };

    let raf = requestAnimationFrame(draw);
    const sender = window.setInterval(sendInput, SEND_MS);
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onKey);
    window.addEventListener("pointermove", onPointer);
    window.addEventListener("blur", onBlur);

    this.stop = () => {
      cancelAnimationFrame(raf);
      window.clearInterval(sender);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKey);
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("blur", onBlur);
      this.socket.disconnect();
    };
  },

  destroyed(this: ArenaGameHook) {
    this.stop();
  },
};

export default ArenaGame;
