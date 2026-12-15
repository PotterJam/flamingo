import type { Animator } from "./animate";
import { active, ball, bridge, lift, mulcher, target, train } from "./course";
import type { Fired, Frame, Platform, Player, Rect, World } from "./protocol";
import { loadWorkers, sprite } from "./worker";

type Pen = CanvasRenderingContext2D;
type Material = "brick" | "stone" | "wood" | "steel" | "concrete" | "corrugated" | "paint";

const ink = "#201611",
  paper = "#ffedc7",
  yellow = "#ffbf38",
  red = "#ec251a",
  shadow = "rgba(120,60,20,.28)",
  sky = ["#f9dfaf", "#ffedc7", "#e6b478"],
  far = "#c99a62";
const tone = {
  brick: "#bd5a36",
  mortar: "#efc58c",
  stone: "#d9bf8f",
  wood: "#cf8b45",
  woodDark: "#7d4318",
  steel: "#7c98a1",
  steelDark: "#465f68",
  concrete: "#d3bd96",
  rust: "#9c4a22",
  livery: "#2f6b45",
  crane: "#7d93a3",
  skip: "#9a5a32",
  water: "#2f6f80",
  glass: "#fff6d8",
};
const paint = [
  "#fa5c35", "#268cdf", "#bd7cfc", "#16ad88", "#f35c99", "#ffba10",
  "#9ccc2c", "#35c6e0", "#a8263e", "#8a5a2b", "#5b6577", "#2a3e8f",
];
export const color = (index: number) => paint[index % paint.length];

const hash = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const mix = (a: string, b: string, t: number) => {
  const parse = (x: string) => [1, 3, 5].map((i) => parseInt(x.slice(i, i + 2), 16));
  const [p, q] = [parse(a), parse(b)];
  return `#${p.map((v, i) => Math.round(v + (q[i] - v) * t).toString(16).padStart(2, "0")).join("")}`;
};
const haze = (t: number) => mix(sky[1], far, t);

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
function ring(c: Pen, x: number, y: number, r: number, fill: string, width = 2.5) {
  circle(c, x, y, r, ink);
  circle(c, x, y, r - width, fill);
}
function shape(c: Pen, fill: string, ...points: number[]) {
  c.fillStyle = fill;
  c.beginPath();
  for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
  c.fill();
}
function line(c: Pen, points: number[][], stroke = ink, width = 3, dash: number[] = []) {
  c.setLineDash(dash);
  c.strokeStyle = stroke;
  c.lineWidth = width;
  c.lineCap = "round";
  c.lineJoin = "round";
  c.beginPath();
  for (const [x, y] of points) c.lineTo(x, y);
  c.stroke();
  c.setLineDash([]);
}
function label(c: Pen, text: string, x: number, y: number, size: number, fill = ink, face = "Georgia, serif") {
  c.textAlign = "center";
  c.fillStyle = fill;
  c.font = `900 ${size}px ${face}`;
  c.fillText(text, x, y);
}
function rounded(x: number, y: number, w: number, h: number, r = 3) {
  const p = new Path2D();
  p.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
  return p;
}

function halftone(c: Pen, x: number, y: number, w: number, h: number) {
  c.fillStyle = "rgba(32,22,17,.2)";
  for (let j = y + 2, k = 0; j < y + h; j += 5, k++)
    for (let i = x + (k % 2) * 2.5; i < x + w; i += 5) {
      c.beginPath();
      c.arc(i, j, 0.4 + (1.4 * (j - y)) / h, 0, 7);
      c.fill();
    }
}

const textures: Record<Material, (c: Pen, x: number, y: number, w: number, h: number) => void> = {
  brick(c, x, y, w, h) {
    box(c, x, y, w, h, tone.mortar);
    for (let j = y, row = 0; j < y + h; j += 11, row++)
      for (let i = x - (row % 2 ? 12 : 0); i < x + w; i += 24) {
        const v = hash(i * 3.1 + j * 7.7);
        box(c, i + 1, j + 1, 21.5, 8.5, mix(tone.brick, v > 0.5 ? ink : paper, Math.abs(v - 0.5) * 0.4));
      }
  },
  stone(c, x, y, w, h) {
    box(c, x, y, w, h, tone.mortar);
    for (let j = y, row = 0; j < y + h; j += 18, row++)
      for (let i = x - (row % 2 ? 22 : 0); i < x + w; i += 44) {
        const v = hash(i * 1.3 + j * 5.1);
        box(c, i + 1.5, j + 1.5, 41, 15, mix(tone.stone, v > 0.5 ? ink : paper, Math.abs(v - 0.5) * 0.3));
        box(c, i + 1.5, j + 12, 41, 4, "rgba(0,0,0,.08)");
      }
  },
  wood(c, x, y, w, h) {
    box(c, x, y, w, h, tone.wood);
    for (let k = 0; k < h; k += 10)
      for (let a = 0; a < w; ) {
        const length = 40 + hash(k * 9 + a + x) * 50;
        box(c, x + a + 0.5, y + k + 0.5, length - 1.5, 8.5, mix(tone.wood, ink, hash(k + a * 0.3) * 0.12));
        c.strokeStyle = mix(tone.woodDark, tone.wood, 0.35);
        c.lineWidth = 0.9;
        c.beginPath();
        for (let t = 0; t < length - 6; t += 4) c.lineTo(x + a + 3 + t, y + k + 4 + Math.sin((t + a + k * 7) / 9) * 1.2);
        c.stroke();
        circle(c, x + a + 3, y + k + 5, 1.2, tone.woodDark);
        a += length;
      }
  },
  steel(c, x, y, w, h) {
    box(c, x, y, w, h, tone.steel);
    for (let i = x + 48; i < x + w - 8; i += 48) {
      box(c, i, y, 1.5, h, tone.steelDark);
      if (hash(i) > 0.4) box(c, i + 2, y + 6, 2.5, Math.min(h - 8, 8 + hash(i + 1) * 12), "rgba(156,74,34,.35)");
    }
    for (const ry of h > 18 ? [y + 5, y + h - 5] : [y + h / 2])
      for (let i = x + 6; i < x + w - 3; i += 11) {
        circle(c, i, ry, 1.9, tone.steelDark);
        box(c, i - 1.2, ry - 1.4, 1, 1, "rgba(255,255,255,.55)");
      }
  },
  concrete(c, x, y, w, h) {
    box(c, x, y, w, h, tone.concrete);
    for (let j = y + 8; j < y + h; j += 9) box(c, x, j, w, 1, "rgba(0,0,0,.06)");
    for (let i = 0; i < (w * h) / 22; i++)
      box(c, x + hash(i + x) * w, y + hash(i * 2.3 + y) * h, 1.5, 1.5, i % 3 ? "rgba(40,25,15,.2)" : "rgba(255,255,255,.3)");
  },
  corrugated(c, x, y, w, h) {
    box(c, x, y, w, h, tone.steel);
    for (let i = x; i < x + w; i += 8) {
      box(c, i, y, 3, h, "rgba(255,255,255,.22)");
      box(c, i + 5, y, 2, h, "rgba(0,0,0,.16)");
    }
  },
  paint(c, x, y, w, h) {
    box(c, x, y, w, h, tone.livery);
    for (let i = x + 20; i < x + w; i += 34) box(c, i, y, 8, h, "rgba(0,0,0,.14)");
  },
};

function solid(c: Pen, x: number, y: number, w: number, h: number, material: Material, flat = false) {
  const p = rounded(x, y, w, h);
  if (!flat) {
    c.save();
    c.translate(5, 5);
    c.fillStyle = shadow;
    c.fill(p);
    c.restore();
  }
  c.save();
  c.clip(p);
  textures[material](c, x, y, w, h);
  box(c, x, y, w, Math.min(4, h * 0.2), "rgba(255,246,220,.5)");
  if (h > 14) halftone(c, x, y + h * 0.55, w, h * 0.45);
  c.restore();
  c.strokeStyle = ink;
  c.lineWidth = 3;
  c.stroke(p);
}

function brackets(c: Pen, x: number, y: number, w: number, h: number, tint: string | null) {
  for (const bx of [x + 2, x + w - 10]) {
    box(c, bx - 1, y + 2, 10, h - 4, ink);
    box(c, bx, y + 3, 8, h - 6, mix(tone.steelDark, ink, 0.2));
    circle(c, bx + 4, y + 8, 1.6, paper);
    circle(c, bx + 4, y + h - 8, 1.6, paper);
  }
  if (!tint) return;
  line(c, [
    [x + w - 6, y + h - 2],
    [x + w - 6, y + h + 6],
  ], ink, 2);
  c.fillStyle = ink;
  c.fill(rounded(x + w - 13, y + h + 5, 14, 16, 3));
  c.fillStyle = tint;
  c.fill(rounded(x + w - 11, y + h + 7, 10, 12, 2));
}

function flag(c: Pen, x: number, y: number, h = 78) {
  box(c, x - 4, y - h, 9, h, ink);
  box(c, x - 2, y - h, 5, h, tone.steelDark);
  box(c, x - 9, y - 7, 19, 7, ink);
  line(c, [
    [x, y - h + 4],
    [x + 18, y - h + 4],
  ], ink, 4);
  box(c, x + 3, y - h + 7, 44, 29, ink);
  box(c, x + 5, y - h + 9, 40, 25, paper);
  for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) if ((i + j) % 2 === 0) box(c, x + 5 + i * 8, y - h + 9 + j * 8.4, 8, 8.4, ink);
  ring(c, x, y - h, 5, yellow);
}

function skyline(c: Pen, base: number, seed: number, t: number) {
  for (let x = -10; x < 960; ) {
    const w = 40 + hash(x + seed) * 70,
      h = 30 + hash(x * 2 + seed) * 90;
    box(c, x, base - h, w, h + 300, haze(t));
    for (let i = x + 8; i < x + w - 8; i += 14)
      for (let j = base - h + 10; j < base - 8; j += 16) if (hash(i * j + seed) > 0.7) box(c, i, j, 6, 8, haze(t * 1.5));
    x += w + 4;
  }
}

function backdrop(c: Pen) {
  const g = c.createLinearGradient(0, 0, 0, 448);
  sky.forEach((v, i) => g.addColorStop(i / 2, v));
  c.fillStyle = g;
  c.fillRect(0, 0, 960, 448);
  for (let x = 0; x < 960; x += 6) for (let y = 0; y < 448; y += 6) box(c, x + (y % 12 ? 3 : 0), y, 1.4, 1.4, "#8b4d1414");
}

function station(c: Pen) {
  const qx = (t: number) => (1 - t) ** 2 * -80 + 2 * (1 - t) * t * 480 + t * t * 1040,
    qy = (t: number) => (1 - t) ** 2 * 340 + 2 * (1 - t) * t * -200 + t * t * 340;
  c.fillStyle = haze(0.05);
  c.beginPath();
  c.moveTo(-80, 340);
  c.quadraticCurveTo(480, -200, 1040, 340);
  c.lineTo(1040, -10);
  c.lineTo(-80, -10);
  c.fill();
  for (let t = 0.03; t < 1; t += 0.05) line(c, [[qx(t), qy(t)], [qx(t), -10]], haze(0.13), 1.5);
  for (const off of [0, 20]) {
    c.strokeStyle = haze(0.25);
    c.lineWidth = off ? 2.5 : 5;
    c.beginPath();
    c.moveTo(-80, 340 + off);
    c.quadraticCurveTo(480, -200 + off, 1040, 340 + off);
    c.stroke();
  }
  box(c, 224, 300, 480, 132, haze(0.14));
  for (let x = 580; x <= 684; x += 104) line(c, [[x, -10], [x, 46]], haze(0.3), 2);
  box(c, 560, 46, 144, 40, haze(0.35));
  label(c, "EXPRESS   6 MIN", 632, 62, 11, yellow, "'Courier New', monospace");
  label(c, "PLATFORM  2", 632, 78, 11, yellow, "'Courier New', monospace");
  box(c, 224, 438, 480, 10, mix("#9b8670", ink, 0.15));
  for (let x = 228; x < 704; x += 26) box(c, x, 436, 18, 7, tone.woodDark);
  solid(c, 224, 429, 480, 7, "steel", true);
  solid(c, 0, 336, 224, 112, "brick");
  c.fillStyle = "#1a100b";
  c.beginPath();
  c.moveTo(150, 448);
  c.lineTo(150, 404);
  c.quadraticCurveTo(150, 368, 190, 368);
  c.lineTo(224, 368);
  c.lineTo(224, 448);
  c.fill();
  solid(c, 0, 320, 232, 16, "concrete");
  box(c, 204, 323, 20, 4, yellow);
  for (const x of [32, 164]) solid(c, x, 152, 10, 168, "steel");
  solid(c, 0, 124, 250, 20, "corrugated");
  for (let x = 0; x < 250; x += 12) shape(c, mix(tone.livery, paper, 0.25), x, 144, x + 12, 144, x + 12, 152, x + 6, 160, x, 152);
  box(c, 52, 190, 124, 30, ink);
  box(c, 55, 193, 118, 24, "#24331f");
  label(c, "Platform 1", 114, 211, 15, paper);
  solid(c, 704, 272, 256, 176, "brick");
  box(c, 704, 368, 40, 80, "#1a100b");
  solid(c, 740, 104, 204, 14, "paint");
  solid(c, 744, 116, 196, 146, "paint");
  box(c, 744, 206, 196, 8, mix(paper, tone.livery, 0.1));
  for (const wx of [756, 892]) {
    box(c, wx - 2, 130, 40, 44, ink);
    box(c, wx, 132, 36, 40, tone.glass);
  }
  box(c, 808, 124, 64, 132, ink);
  const door = c.createLinearGradient(0, 128, 0, 254);
  door.addColorStop(0, "#fff3c0");
  door.addColorStop(1, "#ffcf5c");
  c.fillStyle = door;
  c.fillRect(812, 128, 56, 126);
  solid(c, 704, 256, 256, 16, "concrete");
  flag(c, 900, 256);
}

function tower(c: Pen) {
  box(c, 0, 0, 960, 448, haze(0.15));
  c.globalAlpha = 0.25;
  textures.brick(c, 256, 0, 448, 448);
  c.globalAlpha = 1;
  for (const [x0, x1] of [
    [0, 224],
    [736, 960],
  ]) {
    box(c, x0, 0, x1 - x0, 448, mix(tone.brick, sky[1], 0.6));
    c.globalAlpha = 0.2;
    textures.brick(c, x0, 0, x1 - x0, 448);
    c.globalAlpha = 0.45;
    for (let y = 30; y < 448; y += 176)
      for (let wx = x0 + 40; wx < x1 - 60; wx += 110) {
        box(c, wx, y, 56, 80, mix(tone.glass, sky[0], 0.4));
        box(c, wx + 26, y, 4, 80, mix(sky[1], tone.brick, 0.4));
      }
    c.globalAlpha = 1;
  }
  ["3", "2", "1"].forEach((n, k) => label(c, n, 480, 110 + k * 120, 64, haze(0.5)));
  for (const x of [224, 704]) solid(c, x, 0, 32, 448, "brick", true);
  solid(c, 256, 416, 448, 32, "concrete");
  for (const [x, y, w] of [
    [256, 320, 96],
    [416, 240, 96],
    [576, 160, 96],
  ]) {
    line(c, [[x + 8, y + 32], [x + w / 2, y + 60], [x + w - 8, y + 32]], haze(0.4), 3);
    solid(c, x, y, w, 32, "concrete");
  }
  solid(c, 272, 4, 96, 44, "corrugated");
  box(c, 284, 14, 40, 32, "#1a100b");
  ring(c, 304, 28, 12, tone.steelDark);
  solid(c, 256, 64, 128, 32, "concrete");
  flag(c, 360, 64, 60);
}

function canal(c: Pen) {
  for (const [x, w, h] of [
    [-10, 200, 250],
    [200, 150, 190],
    [360, 190, 280],
    [600, 170, 220],
    [780, 190, 150],
  ]) {
    const t = 404 - h;
    c.fillStyle = haze(0.17);
    c.beginPath();
    c.moveTo(x, 404);
    c.lineTo(x, t + 30);
    c.lineTo(x + w / 2, t);
    c.lineTo(x + w, t + 30);
    c.lineTo(x + w, 404);
    c.fill();
    for (let wx = x + 18; wx < x + w - 24; wx += 34)
      for (let wy = t + 50; wy < 380; wy += 46) {
        c.fillStyle = haze(0.24);
        c.beginPath();
        c.moveTo(wx, wy + 28);
        c.lineTo(wx, wy + 8);
        c.arc(wx + 9, wy + 8, 9, Math.PI, 0);
        c.lineTo(wx + 18, wy + 28);
        c.fill();
      }
  }
  box(c, 548, 20, 26, 384, haze(0.22));
  for (const x of [440, 576]) {
    c.strokeStyle = haze(0.27);
    c.lineWidth = 2;
    c.strokeRect(x, 92, 16, 312);
    for (let j = 92; j < 400; j += 16) line(c, [[x, j], [x + 16, j + 16], [x, j + 32]], haze(0.27), 2);
  }
  solid(c, 424, 76, 184, 18, "steel");
  for (const x of [448, 584]) ring(c, x, 100, 11, tone.steel);
  for (const [x, w] of [
    [288, 160],
    [576, 160],
  ])
    solid(c, x, 160, w, 32, "steel");
  for (const [x, w] of [
    [256, 192],
    [576, 160],
  ]) {
    for (let lx = x + 16; lx < x + w; lx += 56) solid(c, lx, 352, 8, 56, "wood", true);
    solid(c, x, 320, w, 32, "wood");
  }
  solid(c, 192, 256, 64, 32, "wood");
  solid(c, 736, 224, 224, 224, "stone");
  solid(c, 800, 120, 144, 104, "brick");
  shape(c, ink, 784, 126, 872, 52, 960, 126);
  shape(c, "#7a2d1d", 792, 122, 872, 58, 952, 122);
  box(c, 816, 158, 32, 66, ink);
  box(c, 820, 162, 24, 62, "#ffcf5c");
  box(c, 864, 146, 50, 42, ink);
  box(c, 866, 148, 46, 38, tone.glass);
  flag(c, 900, 224, 70);
  c.fillStyle = ink;
  c.beginPath();
  c.moveTo(6, 352);
  c.lineTo(194, 352);
  c.lineTo(180, 404);
  c.lineTo(22, 404);
  c.fill();
  c.fillStyle = mix(tone.livery, ink, 0.2);
  c.beginPath();
  c.moveTo(10, 355);
  c.lineTo(190, 355);
  c.lineTo(177, 401);
  c.lineTo(25, 401);
  c.fill();
  box(c, 12, 358, 176, 6, yellow);
  label(c, "Cloud Nine", 100, 390, 14, paper);
  solid(c, 30, 336, 150, 16, "wood");
}

function demolition(c: Pen) {
  c.fillStyle = haze(0.12);
  c.beginPath();
  c.moveTo(0, 440);
  c.lineTo(0, 40);
  c.lineTo(410, -30);
  c.lineTo(820, 40);
  c.lineTo(820, 440);
  c.fill();
  for (const [x, y, w, h, t] of [
    [16, 40, 256, 72, 0.2],
    [272, 40, 300, 90, 0.24],
    [16, 160, 240, 140, 0.24],
    [256, 136, 370, 120, 0.18],
    [16, 300, 236, 132, 0.2],
    [608, 272, 212, 80, 0.17],
  ]) {
    box(c, x, y, w, h, haze(t));
    for (let sx = x + 6; sx < x + w; sx += 18) box(c, sx, y, 5, h, haze(t + 0.05));
  }
  const soot = c.createLinearGradient(0, 330, 0, 432);
  soot.addColorStop(0, "rgba(40,25,20,.05)");
  soot.addColorStop(1, "rgba(40,25,20,.28)");
  c.fillStyle = soot;
  c.beginPath();
  c.moveTo(100, 432);
  c.lineTo(100, 380);
  c.quadraticCurveTo(148, 300, 196, 380);
  c.lineTo(196, 432);
  c.fill();
  solid(c, 0, 40, 16, 392, "brick", true);
  solid(c, 0, 128, 256, 24, "wood");
  box(c, 34, 54, 44, 74, ink);
  box(c, 38, 58, 36, 70, "#ffcf5c");
  const pit = c.createLinearGradient(0, 288, 0, 448);
  pit.addColorStop(0, mix(tone.brick, "#1a100b", 0.75));
  pit.addColorStop(1, "#1a100b");
  c.fillStyle = pit;
  c.beginPath();
  c.moveTo(256, 448);
  c.lineTo(256, 296);
  for (let x = 264; x < 608; x += 16) c.lineTo(x, 292 + hash(x) * 22);
  c.lineTo(608, 448);
  c.fill();
  c.fillStyle = mix(tone.concrete, ink, 0.55);
  c.beginPath();
  c.moveTo(256, 448);
  for (let x = 256; x <= 608; x += 12) c.lineTo(x, 420 - Math.sin(((x - 256) / 352) * Math.PI) * 22 - hash(x * 3) * 10);
  c.lineTo(608, 448);
  c.fill();
  solid(c, 0, 432, 256, 16, "concrete");
  solid(c, 608, 352, 192, 16, "concrete");
  solid(c, 608, 368, 192, 80, "brick", true);
  box(c, 640, 288, 140, 56, mix(tone.glass, sky[1], 0.5));
  label(c, "Rose & Sons", 710, 282, 12, haze(0.6));
  for (let j = 28; j < 448; j += 20) {
    c.strokeStyle = mix(tone.crane, ink, 0.2);
    c.lineWidth = 2;
    c.strokeRect(938, j, 20, 20);
    line(c, [[938, j], [958, j + 20]], mix(tone.crane, ink, 0.2), 2);
  }
  box(c, 420, 10, 540, 18, ink);
  box(c, 422, 12, 536, 14, tone.crane);
  for (let x = 430; x < 960; x += 20) line(c, [[x, 14], [x + 10, 25], [x + 20, 14]], mix(tone.crane, ink, 0.4), 1.5);
  c.fillStyle = ink;
  c.beginPath();
  c.moveTo(806, 414);
  c.lineTo(946, 414);
  c.lineTo(932, 448);
  c.lineTo(820, 448);
  c.fill();
  c.fillStyle = tone.skip;
  c.beginPath();
  c.moveTo(810, 417);
  c.lineTo(942, 417);
  c.lineTo(929, 448);
  c.lineTo(823, 448);
  c.fill();
  box(c, 800, 416, 160, 4, ink);
  flag(c, 900, 416, 64);
}

export function factory(world: World) {
  loadWorkers(paint);
  const bg = document.createElement("canvas");
  bg.width = 1920;
  bg.height = 896;
  const c = bg.getContext("2d")!;
  c.scale(2, 2);
  backdrop(c);
  if (world.id === "station") {
    skyline(c, 300, 3, 0.1);
    station(c);
  } else if (world.id === "tower") tower(c);
  else if (world.id === "canal") canal(c);
  else demolition(c);
  return bg;
}

function wire(c: Pen, from: number[], to: Platform, tint: string, live: boolean) {
  const [x, y] = from,
    tx = to.x + to.w / 2,
    ty = to.y;
  const points = [
    [x, y],
    [x, Math.min(y, ty) - 12],
    [tx, Math.min(y, ty) - 12],
    [tx, ty],
  ];
  line(c, points, ink, 6);
  line(c, points, tint, 3, live ? [] : [7, 6]);
}

function blade(c: Pen, x: number, y: number, spin: number) {
  c.save();
  c.translate(x, y);
  c.rotate(spin);
  const teeth = new Path2D();
  for (let j = 0; j < 12; j++) {
    const a = (j * Math.PI) / 6;
    teeth.lineTo(17 * Math.cos(a), 17 * Math.sin(a));
    teeth.lineTo(11 * Math.cos(a + 0.4), 11 * Math.sin(a + 0.4));
  }
  teeth.closePath();
  c.fillStyle = red;
  c.fill(teeth);
  c.strokeStyle = ink;
  c.lineWidth = 2;
  c.stroke(teeth);
  ring(c, 0, 0, 9, mix(tone.steel, paper, 0.3), 1.5);
  circle(c, 0, 0, 3);
  c.restore();
}

function wreck(c: Pen, px: number, py: number, b: Platform, r: number) {
  line(c, [[px, py], [b.x + b.w / 2, b.y + b.h / 2]], ink, 4);
  ring(c, b.x + b.w / 2, b.y + b.h / 2, r, mix(tone.steelDark, ink, 0.25), 3);
  circle(c, b.x + b.w / 2 - r / 3, b.y + b.h / 2 - r / 3, r / 5, "rgba(255,255,255,.4)");
}

export function piece(c: Pen, p: Platform, elapsed: number, fired: Fired, tint: string | null, pieces: Platform[] = []) {
  const t = Math.max(0, elapsed);
  const { x, y } = p;
  const w = Math.max(p.w, p.h);
  switch (p.kind) {
    case "beam": {
      c.save();
      if (p.h > p.w) {
        c.translate(x + 32, y);
        c.rotate(Math.PI / 2);
      } else c.translate(x, y);
      const body = rounded(0, 0, w, 32);
      c.save();
      c.translate(5, 5);
      c.fillStyle = shadow;
      c.fill(body);
      c.restore();
      box(c, 0, 0, w, 32, mix(tone.steelDark, ink, 0.25));
      box(c, 0, 8, w, 16, mix(tone.steel, tone.steelDark, 0.25));
      for (let i = 20; i < w - 12; i += 32) {
        c.fillStyle = haze(0.3);
        c.beginPath();
        c.ellipse(i + 4, 16, 8, 4.5, 0, 0, 7);
        c.fill();
      }
      textures.steel(c, 0, 0, w, 8);
      textures.steel(c, 0, 24, w, 8);
      c.strokeStyle = ink;
      c.lineWidth = 3;
      c.stroke(body);
      brackets(c, 0, 0, w, 32, tint);
      c.restore();
      break;
    }
    case "spring":
      for (let j = x + 9; j < x + 58; j += 15) {
        line(c, [[j, y + 26], [j + 8, y + 6]], ink, 8);
        line(c, [[j, y + 26], [j + 8, y + 6]], tone.steel, 4);
      }
      solid(c, x + 1, y, 62, 9, "steel", true);
      solid(c, x + 1, y + 23, 62, 9, "steel", true);
      box(c, x + 6, y + 2, 52, 3, yellow);
      brackets(c, x, y + 22, 64, 10, tint);
      break;
    case "belt":
    case "ice":
    case "vent":
    case "glue": {
      const fill = { belt: tone.steelDark, ice: "#8fd6ef", vent: tone.steel, glue: "#c56a1c" }[p.kind];
      solid(c, x, y, p.w, p.kind === "glue" ? 24 : 32, "steel");
      c.save();
      c.clip(rounded(x + 4, y + 4, p.w - 8, (p.kind === "glue" ? 24 : 32) - 8));
      box(c, x, y, p.w, 32, fill);
      if (p.kind === "belt") for (let i = -32 + ((t * 5) % 32); i < p.w; i += 32) shape(c, yellow, x + i + 6, y + 8, x + i + 14, y + 8, x + i + 22, y + 16, x + i + 14, y + 24, x + i + 6, y + 24, x + i + 14, y + 16);
      if (p.kind === "ice") for (let i = 16; i < p.w; i += 32) shape(c, "#ffffffcc", x + i - 11, y + 27, x + i + 3, y + 5, x + i + 11, y + 5, x + i - 3, y + 27);
      if (p.kind === "vent") for (let i = 6; i < p.w; i += 8) box(c, x + i, y + 6, 3, 20, ink);
      c.restore();
      if (p.kind === "vent" && elapsed >= 0)
        for (let k = 0; k < 3; k++) line(c, [[x + 14 + k * 18, y - 8], [x + 18 + k * 18, y - 104]], "rgba(32,22,17,.25)", 3, [8, 10]);
      if (p.kind === "glue") for (let i = 12; i < p.w - 6; i += 22) shape(c, "#c56a1c", x + i - 4, y + 22, x + i + 4, y + 22, x + i + 2, y + 30, x + i, y + 32, x + i - 2, y + 30);
      brackets(c, x, y, p.w, p.kind === "glue" ? 24 : 32, tint);
      break;
    }
    case "lift": {
      const dy = lift(t);
      for (const rx of [x + 4, x + p.w - 6]) line(c, [[rx, y - 128], [rx, y + 32]], ink, 3);
      line(c, [[x + p.w / 2, y - 140], [x + p.w / 2, y - dy - 30]], ink, 2);
      ring(c, x + p.w / 2, y - 140, 8, tone.steel);
      solid(c, x, y - dy, p.w, 12, "steel", true);
      for (let i = x + 4; i < x + p.w - 2; i += 7) line(c, [[i, y - dy + 2], [i, y - dy + 10]], ink, 1);
      line(c, [[x + 2, y - dy - 28], [x + 2, y - dy], [x + p.w - 2, y - dy], [x + p.w - 2, y - dy - 28], [x + 2, y - dy - 28]], ink, 3);
      brackets(c, x, y - dy, p.w, 12, tint);
      break;
    }
    case "spikes":
      solid(c, x, y + 24, p.w, 8, "steel", true);
      for (let j = x; j < x + p.w; j += 16) {
        shape(c, ink, j - 1, y + 26, j + 8, y - 1, j + 17, y + 26);
        shape(c, mix(tone.steel, paper, 0.3), j + 2, y + 25, j + 8, y + 4, j + 14, y + 25);
        shape(c, red, j + 5, y + 12, j + 8, y + 2, j + 11, y + 12);
      }
      brackets(c, x, y + 24, p.w, 8, tint);
      break;
    case "pulse": {
      const live = t % 90 >= 60 || active(fired, p, t, 30);
      const warn = !live && t % 90 >= 40;
      for (const j of [x, x + p.w - 12]) {
        solid(c, j, y + 6, 12, 26, "steel", true);
        for (let k = 0; k < 2; k++) box(c, j - 2, y + k * 5, 16, 4, live || warn ? red : paper);
      }
      if (live) {
        box(c, x + 12, y + 2, p.w - 24, 26, "#ec251a55");
        const bolt = [x + 12, y + 15, x + 28, y + 8, x + 26, y + 18, x + 48, y + 6, x + 44, y + 20, x + p.w - 12, y + 13];
        const points = [];
        for (let i = 0; i < bolt.length; i += 2) points.push([bolt[i], bolt[i + 1]]);
        line(c, points, red, 6);
        line(c, points, paper, 2);
      } else for (let j = x + 16; j < x + p.w - 14; j += 10) box(c, j, y + 13, 5, 3, red);
      brackets(c, x, y + 26, p.w, 6, tint);
      break;
    }
    case "saw": {
      const travel = p.w - 32,
        s = (t * 4) % (2 * travel),
        at = 16 + (s <= travel ? s : 2 * travel - s);
      for (const hx of [x + 6, x + p.w - 6]) line(c, [[hx, y + 8], [hx, y - 24]], ink, 3);
      box(c, x, y + 13, p.w, 6);
      box(c, x + 2, y + 15, p.w - 4, 2, tone.steel);
      blade(c, x + at, y + 16, t * 0.9);
      brackets(c, x, y + 10, p.w, 12, tint);
      break;
    }
    case "flamer": {
      const live = t % 120 >= 90 || active(fired, p, t, 30);
      const warn = !live && t % 120 >= 70 && elapsed >= 0;
      solid(c, x + 4, y + 8, 24, 24, "steel", true);
      box(c, x + 9, y, 14, 10, ink);
      box(c, x + 11, y + 2, 10, 8, warn || live ? red : tone.steelDark);
      if (live)
        for (let k = 0; k < 3; k++) {
          const h = 96 - k * 22,
            wob = Math.sin(t * 1.7 + k) * 3;
          shape(c, k === 0 ? red : k === 1 ? "#ff7a2a" : yellow, x + 6 + k * 3, y, x + 16 + wob, y - h, x + 26 - k * 3, y);
        }
      else if (warn) circle(c, x + 16, y - 6, 3, red);
      brackets(c, x + 2, y + 8, 28, 24, tint);
      break;
    }
    case "trapdoor": {
      const open = active(fired, p, t, 45);
      c.save();
      c.translate(x, y);
      c.rotate(open ? 1.45 : 0);
      solid(c, 0, 0, p.w, 24, "wood", true);
      for (const bx of [6, p.w - 36]) box(c, bx, 3, 30, 6, tone.steelDark);
      c.restore();
      box(c, x - 4, y - 4, 8, 12, tone.steelDark);
      box(c, x + p.w - 4, y, 8, 24, open ? "transparent" : tone.steelDark);
      if (tint) brackets(c, x, y, p.w, 24, tint);
      break;
    }
    case "crumble": {
      const at = fired[String(p.id)];
      if (at !== undefined && t >= at + 18) {
        for (const [bx, d] of [
          [x, 1],
          [x + p.w, -1],
        ]) {
          box(c, d > 0 ? bx : bx - 12, y + 20, 12, 10, tone.steelDark);
          solid(c, d > 0 ? bx : bx - 18, y, 18, 20, "wood", true);
        }
        break;
      }
      const shake = at !== undefined && t >= at ? Math.sin(t * 3) * 1.5 : 0;
      solid(c, x + shake, y, p.w, 20, "wood");
      line(c, [[x + 20, y + 3], [x + 30, y + 11], [x + 26, y + 18]], ink, at !== undefined ? 3 : 1.5);
      line(c, [[x + p.w - 30, y + 2], [x + p.w - 38, y + 10], [x + p.w - 28, y + 18]], ink, at !== undefined ? 3 : 1.5);
      brackets(c, x, y, p.w, 20, tint);
      break;
    }
    case "swing": {
      solid(c, x, y, 32, 32, "steel");
      ring(c, x + 16, y + 32, 6, tone.steelDark);
      wreck(c, x + 16, y + 32, ball(x + 16, y + 32, 64, 60, 1.2, elapsed >= 0 ? t : 15), 16);
      brackets(c, x, y, 32, 32, tint);
      break;
    }
    case "plate": {
      const pressed = active(fired, p, t, 30);
      solid(c, x, y + 20, p.w, 12, "steel", true);
      c.fillStyle = ink;
      c.fill(rounded(x + 4, y + (pressed ? 14 : 8), p.w - 8, pressed ? 8 : 14, 3));
      c.fillStyle = yellow;
      c.fill(rounded(x + 6, y + (pressed ? 16 : 10), p.w - 12, pressed ? 4 : 10, 2));
      for (let i = x + 12; i < x + p.w - 10; i += 8) box(c, i, y + (pressed ? 17 : 13), 4, 2, ink);
      brackets(c, x, y + 20, p.w, 12, tint);
      break;
    }
    case "tripwire": {
      const tripped = active(fired, p, t, 12);
      for (const bx of [x + 2, x + 24]) solid(c, bx, y, 6, 64, "wood", true);
      line(c, [[x + 8, y + 40], [x + 24, y + 40]], tripped ? red : yellow, tripped ? 4 : 2.5, tripped ? [] : [4, 3]);
      box(c, x, y + 58, 32, 6, tone.steelDark);
      if (tint) brackets(c, x, y + 54, 32, 10, tint);
      break;
    }
    case "panic": {
      const hit = fired.panic !== undefined && t >= fired.panic;
      solid(c, x, y + 20, 32, 12, "steel", true);
      c.fillStyle = ink;
      c.beginPath();
      c.ellipse(x + 16, y + (hit ? 20 : 16), 13, hit ? 5 : 10, 0, Math.PI, 0);
      c.fill();
      c.fillStyle = yellow;
      c.beginPath();
      c.ellipse(x + 16, y + (hit ? 20 : 16), 10, hit ? 3 : 7, 0, Math.PI, 0);
      c.fill();
      brackets(c, x, y + 20, 32, 12, tint);
      break;
    }
    case "charge": {
      const mid = p.w / 2;
      c.save();
      c.translate(x, y);
      for (const dx of [-14, 0, 14]) {
        box(c, mid + dx - 7, p.h / 2 - 20, 14, 40);
        box(c, mid + dx - 5, p.h / 2 - 18, 10, 36, red);
      }
      box(c, mid - 22, p.h / 2 - 4, 44, 8);
      box(c, mid - 20, p.h / 2 - 2, 40, 4, yellow);
      line(c, [[mid, p.h / 2 - 20], [mid + 10, p.h / 2 - 32], [mid + 18, p.h / 2 - 30]], ink, 3);
      circle(c, mid + 19, p.h / 2 - 30, 4, yellow);
      c.restore();
      break;
    }
    case "remove":
      c.save();
      c.translate(x + w / 2, y + 16);
      c.rotate(Math.PI / 4);
      box(c, -19, -7, 38, 14);
      box(c, -7, -19, 14, 38);
      box(c, -17, -5, 34, 10, red);
      box(c, -5, -17, 10, 34, red);
      c.restore();
      break;
  }
  if ((p.kind === "plate" || p.kind === "tripwire") && tint) {
    const to = target(pieces, p);
    if (to) wire(c, [x + p.w / 2, y + (p.kind === "plate" ? 26 : 4)], to, tint, active(fired, p, t, 30));
  }
}

function machinery(c: Pen, world: World, t: number, fired: Fired, run: boolean) {
  if (world.id === "station" && run) {
    const front = train(t);
    if (front) {
      c.save();
      c.beginPath();
      c.rect(224, 0, 480, 448);
      c.clip();
      const { x } = front;
      solid(c, x, 372, 236, 52, "paint");
      box(c, x, 398, 236, 6, mix(paper, tone.livery, 0.1));
      for (let k = 0; k < 5; k++) {
        box(c, x + 12 + k * 42, 380, 28, 14, ink);
        box(c, x + 14 + k * 42, 382, 24, 10, tone.glass);
      }
      for (let k = 0; k < 4; k++) ring(c, x + 30 + k * 56, 426, 9, mix(tone.steelDark, ink, 0.3));
      shape(c, ink, x + 232, 370, x + 248, 370, x + 284, 428, x + 232, 428);
      shape(c, red, x + 235, 373, x + 246, 373, x + 278, 425, x + 235, 425);
      circle(c, x + 240, 382, 4, "#fff3a0");
      c.restore();
    }
  }
  if (world.id === "tower" && run) {
    const top = mulcher(t, fired);
    if (top < 448) {
      box(c, 256, top, 448, 460 - top, mix(red, ink, 0.45));
      for (let x = 256; x < 704; x += 24) {
        const ph = Math.sin(x * 0.21 + t * 0.3);
        shape(c, ink, x - 1, top + 6, x + 12, top - 42 - 8 * ph, x + 25, top + 6);
        shape(c, red, x + 2, top + 4, x + 12, top - 36 - 8 * ph, x + 22, top + 4);
      }
      box(c, 256, top + 14, 448, 14, ink);
      c.save();
      c.beginPath();
      c.rect(256, top + 16, 448, 10);
      c.clip();
      box(c, 256, top + 16, 448, 10, yellow);
      for (let x = 240; x < 720; x += 24) shape(c, ink, x, top + 26, x + 12, top + 16, x + 22, top + 16, x + 10, top + 26);
      c.restore();
    }
  }
  if (world.id === "canal") {
    const by = bridge(t, fired);
    for (const [px, ex] of [
      [448, 456],
      [584, 576],
    ])
      line(c, [[px, 100], [ex, by]], ink, 3);
    solid(c, 448, by, 128, 22, "wood");
    solid(c, 448, by + 20, 128, 8, "steel", true);
    const flipped = (fired.flips ?? 0) % 2 === 1;
    for (const lever of world.levers) {
      const { x, y } = lever;
      box(c, x, y + 26, 32, 6, tone.steelDark);
      c.save();
      c.translate(x + 16, y + 28);
      c.rotate(flipped ? 0.6 : -0.6);
      line(c, [[0, 0], [0, -26]], ink, 7);
      line(c, [[0, 0], [0, -26]], yellow, 3);
      ring(c, 0, -28, 7, yellow);
      c.restore();
    }
    box(c, 0, 404, 960, 44, tone.water);
    box(c, 0, 404, 960, 3, ink);
    for (let x = -40; x < 960; x += 40) {
      const o = (t * 0.8) % 40;
      line(c, [[x + o, 414], [x + o + 8, 410], [x + o + 16, 414]], "rgba(255,255,255,.45)", 2);
    }
  }
  if (world.id === "demolition") {
    if (t < 180) {
      solid(c, 256, 256, 352, 32, "concrete");
      const crack = run ? Math.max(0, (t - 90) / 90) : 0;
      if (crack > 0)
        for (let i = 0; i < 4; i++)
          line(c, [[300 + i * 80, 258], [320 + i * 80, 270], [312 + i * 80, 286]], ink, 1 + crack * 2.5);
    } else
      for (let i = 0; i < 4; i++) {
        const f = Math.min(1, (t - 180) / 20);
        c.save();
        c.translate(300 + i * 88, 272 + f * 150 + i * f * 10);
        c.rotate(f * (i % 2 ? 0.7 : -0.6));
        solid(c, -40, -12, 80, 24, "concrete", true);
        c.restore();
      }
    const n = Math.max(0, Math.ceil((180 - t) / 30));
    box(c, 760, 40, 48, 30, ink);
    box(c, 764, 44, 40, 22, "#24331f");
    label(c, String(run ? n : 6), 784, 62, 16, run && t > 90 ? red : yellow);
    box(c, 610, 24, 20, 10, tone.steelDark);
    wreck(c, 620, 28, ball(620, 28, 170, 90, 0.9, run ? t : 22), 22);
  }
}

function impact(c: Pen, cause: Player["cause"], t: number) {
  if (t < 0 || t >= 0.5 || cause === "time") return;
  const p = t / 0.5;
  c.save();
  c.globalAlpha = 1 - p;
  for (let k = 0; k < 8; k++) {
    const a = k * 0.8 + 0.3,
      d = 6 + p * 30;
    ring(c, Math.cos(a) * d, Math.sin(a) * d * 0.6 - p * 8, 5 + p * 9, mix(paper, far, 0.35), 1.2);
  }
  c.restore();
}

function worker(c: Pen, p: Player, suit: string, own: boolean, anim: Animator, named = false) {
  if (p.status === "waiting" || p.status === "gone") return;
  const a = anim.pose(p.id)!;
  if (p.cause) {
    c.save();
    c.translate(a.hitX + 12, a.hitY + 16);
    impact(c, p.cause, a.death);
    sprite(c, suit, p, a);
    c.restore();
    return;
  }
  a.trail.forEach(([x, y], i) => {
    c.globalAlpha = 0.28 - i * 0.05;
    circle(c, x + 12, y + 16, 12 - i, suit);
  });
  c.globalAlpha = 1;
  c.save();
  c.translate(p.x + 12, p.y + 32);
  sprite(c, suit, p, a);
  c.restore();
  const y = p.y + 32 - 48 * a.s;
  if (own) shape(c, ink, p.x + 6, y - 8, p.x + 18, y - 8, p.x + 12, y);
  else if (named) {
    c.font = "700 9px sans-serif";
    c.textAlign = "center";
    c.lineWidth = 3;
    c.strokeStyle = paper;
    c.strokeText(p.name, p.x + 12, y - 2);
    c.fillStyle = ink;
    c.fillText(p.name, p.x + 12, y - 2);
  }
}

const inside = (a: Rect, b: Rect) => a.x >= b.x && a.y >= b.y && a.x + a.w <= b.x + b.w && a.y + a.h <= b.y + b.h;
const overlaps = (a: Rect, b: Rect) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

export function draw(
  c: Pen,
  bg: HTMLCanvasElement,
  f: Frame,
  players: Player[],
  you: string,
  preview: Platform | null,
  elapsed: number,
  anim: Animator,
  world: World,
) {
  anim.update(players, you, color);
  const [dx, dy] = anim.offset();
  c.setTransform(2, 0, 0, 2, dx * 2, dy * 2);
  c.drawImage(bg, 0, 0, 960, 448);
  const run = f.phase === "run" || f.phase === "score" || f.phase === "ended";
  const fired = run ? (f.fired ?? {}) : {};
  const t = run ? elapsed : 0;
  if (f.phase === "build") {
    const { x, y, w, h } = world.build;
    for (let gx = x; gx <= x + w; gx += 32) box(c, gx, y, 1, h, "#20161126");
    for (let gy = y; gy <= y + h; gy += 32) box(c, x, gy, w, 1, "#20161126");
    c.setLineDash([8, 6]);
    c.strokeStyle = "#20161188";
    c.lineWidth = 2;
    c.strokeRect(x, y, w, h);
    c.setLineDash([]);
    for (const [gx, gy] of f.ghost) circle(c, gx, gy, 3, "#20161165");
  }
  const owner = (p: Platform) => {
    const i = f.players.findIndex((q) => q.id === p.owner);
    return i >= 0 ? color(i) : null;
  };
  for (const p of f.pieces) piece(c, p, run ? elapsed : -1, fired, owner(p), f.pieces);
  machinery(c, world, t, fired, run);
  if (f.coin) {
    const { x, y } = f.coin;
    ring(c, x + 12, y + 12, 14, yellow);
    circle(c, x + 12, y + 12, 9, "#e48a13");
    label(c, "1", x + 12, y + 17, 15, paper);
  }
  if (preview) {
    const tool = preview.kind === "remove" || preview.kind === "charge";
    const hits = f.pieces.some((p) => overlaps(preview, p));
    const valid = inside(preview, world.build) && (tool ? hits : !hits && !world.bases.some((b) => overlaps(preview, b)));
    c.globalAlpha = 0.7;
    piece(c, preview, -1, {}, null);
    c.globalAlpha = 1;
    c.strokeStyle = valid ? "#2f6b45" : red;
    c.lineWidth = 3;
    c.strokeRect(preview.x, preview.y, preview.w, preview.h);
  }
  players.forEach((p, i) => {
    if (p.cause) worker(c, p, color(i), false, anim);
  });
  players.forEach((p, i) => {
    if (!p.cause && p.id !== you) worker(c, p, color(i), false, anim, f.phase === "run");
  });
  const i = players.findIndex((p) => p.id === you);
  if (i >= 0 && !players[i].cause) worker(c, players[i], color(i), true, anim);
  anim.paint(c);
  if (f.phase === "ready") {
    ring(c, 480, 105, 43, paper, 4);
    label(c, String(Math.ceil(f.remaining / 30)), 480, 124, 54, ink);
  }
}
