import type { Animator } from "./animate";
import type { Frame, Platform, Player, World } from "./protocol";

type Pen = CanvasRenderingContext2D;
const ink = "#19292b",
  yellow = "#ffbf26",
  paper = "#fff7e2",
  red = "#ed3826",
  mint = "#61e3c4";
const paint = ["#fa5c35", "#268cdf", "#bd7cfc", "#16ad88", "#f35c99", "#ffba10"];
export const color = (index: number) => paint[index % paint.length];

function box(c: Pen, x: number, y: number, w: number, h: number, fill = ink) {
  c.fillStyle = fill;
  c.fillRect(x, y, w, h);
}
function circle(c: Pen, x: number, y: number, r: number, fill = ink) {
  c.fillStyle = fill;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
}
function shape(c: Pen, fill: string, ...points: number[]) {
  c.fillStyle = fill;
  c.beginPath();
  for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
  c.fill();
}
function label(c: Pen, text: string, x: number, y: number, size: number, fill = ink) {
  c.textAlign = "center";
  c.fillStyle = fill;
  c.font = `900 ${size}px Arial, sans-serif`;
  c.fillText(text, x, y);
}

export function factory(world: World) {
  const bg = document.createElement("canvas");
  bg.width = 1920;
  bg.height = 896;
  const c = bg.getContext("2d")!;
  c.scale(2, 2);
  const far = "#c6d4c6",
    near = "#aec5bd",
    sky = "#e1e6d5";
  box(c, 0, 0, 960, 448, sky);
  circle(c, 775, 99, 63, "#fff2c9");
  for (const [x, y, w] of [
    [32, 86, 220],
    [630, 122, 180],
    [718, 137, 116],
    [332, 64, 110],
  ]) {
    shape(c, "#f6f3df", x, y, x + w, y, x + w - 26, y - 6, x + 30, y - 6);
  }
  for (const [x, y] of [
    [22, 128],
    [66, 162],
    [642, 194],
    [920, 126],
    [328, 246],
  ]) {
    shape(c, far, x, y, x + 21, y, x + 30, 395, x - 8, 395);
    for (let i = 0; i < 3; i++) box(c, x - 2, y + i * 20, 25, 9, sky);
  }
  for (let i = 0; i < 15; i++) {
    const x = i * 68,
      y = 285 + Math.sin(i * 1.5) * 36;
    shape(c, far, x, y, x + 68, y - 32, x + 68, 448, x, 448);
    for (let j = 0; j < 4; j++) box(c, x + 8 + 14 * j, y + 6, 10, 19, sky);
  }
  for (const [x, y] of [
    [147, 187],
    [804, 214],
  ]) {
    box(c, x, y, 73, 68, far);
    shape(c, far, x - 7, y, x + 36, y - 24, x + 80, y);
    for (const offset of [5, 61]) box(c, x + offset, y + 68, 6, 144, far);
    shape(c, far, x + 10, y + 68, x + 64, y + 130, x + 64, y + 138, x + 10, y + 76);
    shape(c, far, x + 64, y + 68, x + 10, y + 130, x + 10, y + 138, x + 64, y + 76);
  }
  for (let i = 0; i < 10; i++) {
    const y = 365 + ((i * 37) % 45);
    box(c, i * 100, y, 100, 90, near);
    for (let j = 0; j < 5; j++) box(c, i * 100 + j * 17 + 9, y + 13, 12, 24, far);
  }
  box(c, 0, 435, 960, 13, ink);
  for (let i = 0; i < 960; i += 24) shape(c, "#ff5a31", i, 448, i + 10, 435, i + 22, 435, i + 12, 448);
  for (const { x, y, w } of world.bases) {
    box(c, x, y, w, 128);
    box(c, x + 4, y + 4, w - 8, 14, yellow);
    for (let i = 10; i < 180; i += 24)
      shape(c, ink, x + i, y + 18, x + i + 9, y + 4, x + i + 21, y + 4, x + i + 12, y + 18);
    box(c, x + 5, y + 23, 182, 100, "#384748");
    for (const dx of [13, 179]) for (const dy of [32, 114]) circle(c, x + dx, y + dy, 4, near);
    label(c, x ? "FINISH" : "START", x + 96, y + 81, 24, paper);
  }
  box(c, 850, 220, 5, 100);
  circle(c, 852.5, 220, 5);
  box(c, 855, 225, 54, 36, paper);
  for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2 === 0) box(c, 855 + 9 * i, 225 + 9 * j, 9, 9);
  return bg;
}

export function piece(c: Pen, p: Platform, elapsed: number) {
  c.save();
  c.translate(p.x, p.y);
  const w = Math.max(p.w, p.h);
  if (p.h > p.w && p.kind !== "charge") {
    c.translate(32, 0);
    c.rotate(Math.PI / 2);
  }
  switch (p.kind) {
    case "spikes":
      box(c, 0, 25, w, 7);
      for (let x = 0; x < w; x += 16) {
        shape(c, ink, x, 26, x + 8, 0, x + 16, 26);
        shape(c, red, x + 3, 26, x + 8, 8, x + 13, 26);
      }
      break;
    case "pulse": {
      const cycle = elapsed % 90;
      box(c, 0, 0, 10, 32);
      box(c, w - 10, 0, 10, 32);
      if (cycle >= 60) {
        box(c, 8, 0, w - 16, 32, red);
        box(c, 8, 13, w - 16, 6, paper);
      } else for (let i = 10; i < w - 10; i += 10) box(c, i, 14, 6, 4, red);
      if (cycle >= 40 && cycle < 60) label(c, "!", w / 2, 12, 18, red);
      break;
    }
    case "saw": {
      const travel = w - 32;
      const t = (Math.max(0, elapsed) * 4) % (2 * travel);
      const at = 16 + (t <= travel ? t : 2 * travel - t);
      box(c, 0, 13, w, 6);
      box(c, 2, 15, w - 4, 2, yellow);
      box(c, 0, 8, 6, 16);
      box(c, w - 6, 8, 6, 16);
      c.save();
      c.translate(at, 16);
      c.rotate(Math.max(0, elapsed) * 0.9);
      const teeth = [];
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        teeth.push(Math.cos(a) * 15, Math.sin(a) * 15, Math.cos(a + 0.32) * 11, Math.sin(a + 0.32) * 11);
      }
      shape(c, ink, ...teeth);
      circle(c, 0, 0, 11, ink);
      circle(c, 0, 0, 9, "#c9d2d0");
      box(c, -1, -9, 2, 18, red);
      circle(c, 0, 0, 3);
      c.restore();
      break;
    }
    case "glue":
      box(c, 0, 0, w, 24);
      box(c, 3, 3, w - 6, 18, "#c56a1c");
      for (let x = 12; x < w - 6; x += 22) {
        shape(c, ink, x - 5, 23, x + 5, 23, x + 4, 30, x, 32, x - 4, 30);
        shape(c, "#c56a1c", x - 3, 20, x + 3, 20, x + 2, 28, x, 30, x - 2, 28);
        box(c, x - 6, 7, 9, 3, "#f0a650");
      }
      break;
    case "charge": {
      const mid = p.w / 2;
      for (const dx of [-14, 0, 14]) {
        box(c, mid + dx - 7, p.h / 2 - 20, 14, 40);
        box(c, mid + dx - 5, p.h / 2 - 18, 10, 36, red);
      }
      box(c, mid - 22, p.h / 2 - 4, 44, 8);
      box(c, mid - 20, p.h / 2 - 2, 40, 4, yellow);
      c.strokeStyle = ink;
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(mid, p.h / 2 - 20);
      c.quadraticCurveTo(mid + 10, p.h / 2 - 32, mid + 18, p.h / 2 - 30);
      c.stroke();
      circle(c, mid + 19, p.h / 2 - 30, 4, yellow);
      break;
    }
    case "remove":
      c.translate(w / 2, 16);
      c.rotate(Math.PI / 4);
      box(c, -17, -5, 34, 10, red);
      box(c, -5, -17, 10, 34, red);
      break;
    case "spring":
      box(c, 0, 0, w, 8);
      box(c, 0, 24, w, 8);
      box(c, 2, 2, w - 4, 4, mint);
      for (let i = 5; i < w - 13; i += 14) shape(c, ink, i, 24, i + 9, 8, i + 15, 8, i + 6, 24);
      break;
    case "beam":
      box(c, 4, 4, w - 8, 24);
      box(c, 7, 7, w - 14, 18, "#e68528");
      for (let x = 16; x < w; x += 32) circle(c, x, 16, 4);
      for (const y of [0, 23]) {
        box(c, 0, y, w, 9);
        box(c, 2, y + 2, w - 4, 5, yellow);
      }
      break;
    default:
      box(c, 0, 0, w, 32);
      box(c, 3, 3, w - 6, 26, p.kind === "ice" ? "#73cff4" : mint);
      for (let i = 16; i < w; i += 32) {
        if (p.kind === "ice") shape(c, paper, i - 11, 27, i + 3, 5, i + 11, 5, i - 3, 27);
        else if (p.kind === "belt") shape(c, ink, i - 9, 6, i, 6, i + 10, 16, i, 26, i - 9, 26, i + 1, 16);
        else {
          shape(c, ink, i - 10, 17, i, 6, i + 10, 17, i + 3, 17, i + 3, 26, i - 3, 26, i - 3, 17);
          if (elapsed >= 0) for (let j = 0; j < 3; j++) box(c, i - 1, -96 + j * 32 + 8, 2, 18, "#158974");
        }
      }
  }
  c.restore();
}

function worker(c: Pen, p: Player, suit: string, own: boolean, anim: Animator) {
  if (p.status === "waiting" || p.status === "gone") return;
  const a = anim.pose(p.id);
  if (p.status === "out") {
    c.save();
    c.translate(p.x + 12, Math.min(416, p.y) + 16);
    circle(c, 0, 0, 14, ink);
    circle(c, 0, 0, 12, red);
    label(c, "×", 0, 7, 22, paper);
    c.restore();
    return;
  }
  const face = a?.face ?? 1;
  const s = a?.s ?? 1;
  const stride = a?.stride ?? 0;
  const running = p.grounded && p.vx !== 0;
  if (a)
    a.trail.forEach(([x, y], i) => {
      c.globalAlpha = 0.28 - i * 0.05;
      circle(c, x + 12, y + 16, 12 - i, suit);
    });
  c.globalAlpha = 1;
  c.save();
  c.translate(p.x + 12, p.y + 32);
  c.rotate(Math.max(-1, Math.min(1, p.vx / 12)) * (p.grounded ? 0.14 : 0.08));
  c.scale(face * (2 - s), s);
  c.translate(0, -16 - (running ? Math.abs(Math.sin(stride)) * 2.5 : 0));
  for (const d of [-1, 1]) {
    const step = stride + (d > 0 ? 0 : Math.PI);
    const [x, lift] = !p.grounded
      ? p.vy < 0
        ? [d * 3 - 2, 5]
        : [d * 7, 0]
      : running
        ? [Math.sin(step) * 7, Math.max(0, -Math.cos(step)) * 5]
        : [d * 5, 0];
    shape(c, ink, d * 3, 3, x - 2, 16 - lift, x + 3, 16 - lift, d * 7, 3);
    box(c, x - 3, 12 - lift, 10, 4);
  }
  circle(c, -2, -1, 11);
  circle(c, -2, -1, 8, suit);
  const flap = !p.grounded ? (p.vy < 0 ? -6 : 4) : running ? Math.sin(stride * 2) * 2 : 0;
  shape(c, ink, -8, 0, -17, -5 + flap, -11, 5 + flap / 2, -5, 6);
  circle(c, 4, -11, 10);
  circle(c, 4, -11, 8, suit);
  box(c, 1, -6, 6, 9, suit);
  circle(c, 7, -12, 3, paper);
  circle(c, 8, -12, 1.6);
  shape(c, ink, 11, -12, 19, -9, 18, -2, 14, -6, 11, -6);
  circle(c, 3, -18, 10);
  circle(c, 3, -18, 8, yellow);
  box(c, -8, -20, 26, 5);
  box(c, -6, -19, 22, 2, yellow);
  box(c, 1, -26, 4, 7, "#f19418");
  c.restore();
  if (own) shape(c, ink, p.x + 6, p.y - 22, p.x + 18, p.y - 22, p.x + 12, p.y - 14);
}

export function draw(
  c: Pen,
  bg: HTMLCanvasElement,
  f: Frame,
  players: Player[],
  you: string,
  preview: Platform | null,
  elapsed: number,
  anim: Animator,
) {
  anim.update(players, you, color);
  const [dx, dy] = anim.offset();
  c.setTransform(2, 0, 0, 2, dx * 2, dy * 2);
  c.drawImage(bg, 0, 0, 960, 448);
  if (f.phase === "build") {
    for (let x = 256; x <= 704; x += 32) box(c, x, 32, 1, 384, "#19292b26");
    for (let y = 32; y <= 416; y += 32) box(c, 256, y, 448, 1, "#19292b26");
    for (const [x, y] of f.ghost) circle(c, x, y, 3, "#19292b65");
  }
  for (const p of f.pieces) piece(c, p, elapsed);
  if (f.coin) {
    const { x, y } = f.coin;
    circle(c, x + 12, y + 12, 14);
    circle(c, x + 12, y + 12, 12, yellow);
    circle(c, x + 12, y + 12, 9, "#e48a13");
    label(c, "1", x + 12, y + 17, 15, paper);
  }
  if (preview) {
    const overlap = f.pieces.some(
      (p) =>
        preview.x < p.x + p.w && preview.x + preview.w > p.x && preview.y < p.y + p.h && preview.y + preview.h > p.y,
    );
    const tool = preview.kind === "remove" || preview.kind === "charge";
    const valid =
      preview.x >= 256 &&
      preview.x + preview.w <= 704 &&
      preview.y >= 32 &&
      preview.y + preview.h <= 416 &&
      overlap === tool;
    c.globalAlpha = 0.7;
    piece(c, preview, 0);
    c.globalAlpha = 1;
    c.strokeStyle = valid ? "#008866" : red;
    c.lineWidth = 3;
    c.strokeRect(preview.x, preview.y, preview.w, preview.h);
  }
  players.forEach((p, i) => {
    if (p.id !== you) worker(c, p, color(i), false, anim);
  });
  const i = players.findIndex((p) => p.id === you);
  if (i >= 0) worker(c, players[i], color(i), true, anim);
  anim.paint(c);
  if (f.phase === "ready") {
    circle(c, 480, 105, 43, ink);
    label(c, String(Math.ceil(f.remaining / 30)), 480, 124, 54, yellow);
  }
}
