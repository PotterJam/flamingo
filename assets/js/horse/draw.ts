import type { Animator } from "./animate";
import { active, ball, beam, bridge, crush, lift, mulcher, target, train } from "./course";
import type { Fired, Frame, Platform, Player, Rect, World } from "./protocol";
import { stream } from "./rules";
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

function skyline(c: Pen, base: number, seed: number, t: number, width: number) {
  for (let x = -10; x < width; ) {
    const w = 40 + hash(x + seed) * 70,
      h = 30 + hash(x * 2 + seed) * 90;
    box(c, x, base - h, w, h + 300, haze(t));
    for (let i = x + 8; i < x + w - 8; i += 14)
      for (let j = base - h + 10; j < base - 8; j += 16) if (hash(i * j + seed) > 0.7) box(c, i, j, 6, 8, haze(t * 1.5));
    x += w + 4;
  }
}

function backdrop(c: Pen, width: number, height: number) {
  const g = c.createLinearGradient(0, 0, 0, height);
  sky.forEach((v, i) => g.addColorStop(i / 2, v));
  c.fillStyle = g;
  c.fillRect(0, 0, width, height);
  for (let x = 0; x < width; x += 6) for (let y = 0; y < height; y += 6) box(c, x + (y % 12 ? 3 : 0), y, 1.4, 1.4, "#8b4d1414");
}

const looks = (world: World, look: Platform["look"]) => world.bases.filter((b) => b.look === look);

function finishFlag(c: Pen, world: World, h = 78) {
  const { x, y, w, h: tall } = world.finish;
  flag(c, x + w - 12, y + tall, h);
}

function station(c: Pen, world: World) {
  const { width: W, height: H } = world;
  const [y0, y1] = [H * 0.76, -H * 0.45];
  const qx = (t: number) => (1 - t) ** 2 * -80 + 2 * (1 - t) * t * (W / 2) + t * t * (W + 80),
    qy = (t: number) => (1 - t) ** 2 * y0 + 2 * (1 - t) * t * y1 + t * t * y0;
  c.fillStyle = haze(0.05);
  c.beginPath();
  c.moveTo(-80, y0);
  c.quadraticCurveTo(W / 2, y1, W + 80, y0);
  c.lineTo(W + 80, -10);
  c.lineTo(-80, -10);
  c.fill();
  for (let t = 0.015; t < 1; t += 0.025) line(c, [[qx(t), qy(t)], [qx(t), -10]], haze(0.13), 1.5);
  for (const off of [0, 20]) {
    c.strokeStyle = haze(0.25);
    c.lineWidth = off ? 2.5 : 5;
    c.beginPath();
    c.moveTo(-80, y0 + off);
    c.quadraticCurveTo(W / 2, y1 + off, W + 80, y0 + off);
    c.stroke();
  }
  for (const t of looks(world, "track")) {
    box(c, t.x, t.y - 132, t.w, 132, haze(0.14));
    for (let x = t.x + t.w - 124; x <= t.x + t.w - 20; x += 104) line(c, [[x, -10], [x, 46]], haze(0.3), 2);
    box(c, t.x + t.w - 144, 46, 144, 40, haze(0.35));
    label(c, "EXPRESS   6 MIN", t.x + t.w - 72, 62, 11, yellow, "'Courier New', monospace");
    label(c, "PLATFORM  2", t.x + t.w - 72, 78, 11, yellow, "'Courier New', monospace");
    box(c, t.x, t.y + 6, t.w, H - t.y - 6, mix("#9b8670", ink, 0.15));
    for (let x = t.x + 4; x < t.x + t.w; x += 26) box(c, x, t.y + 4, 18, 7, tone.woodDark);
    solid(c, t.x, t.y - 3, t.w, 7, "steel", true);
  }
  for (const g of looks(world, "girder")) {
    for (const x of [g.x + 24, g.x + g.w - 28]) line(c, [[x, -10], [x, g.y]], ink, 3);
    solid(c, g.x, g.y, g.w, g.h, "steel");
    box(c, g.x + 6, g.y + 3, g.w - 12, 3, yellow);
  }
  const [start, end] = looks(world, "platform").sort((a, b) => a.x - b.x);
  const { x, y, w } = start;
  solid(c, x, y + 16, w, H - y - 16, "brick");
  c.fillStyle = "#1a100b";
  c.beginPath();
  c.moveTo(x + w - 74, H);
  c.lineTo(x + w - 74, y + 84);
  c.quadraticCurveTo(x + w - 74, y + 48, x + w - 34, y + 48);
  c.lineTo(x + w, y + 48);
  c.lineTo(x + w, H);
  c.fill();
  solid(c, x, y, w + 8, 16, "concrete");
  box(c, x + w - 20, y + 3, 20, 4, yellow);
  for (const px of [x + 32, x + w - 60]) solid(c, px, y - 168, 10, 168, "steel");
  solid(c, x, y - 196, w + 26, 20, "corrugated");
  for (let sx = x; sx < x + w + 26; sx += 12)
    shape(c, mix(tone.livery, paper, 0.25), sx, y - 176, sx + 12, y - 176, sx + 12, y - 168, sx + 6, y - 160, sx, y - 168);
  box(c, x + 52, y - 130, 124, 30, ink);
  box(c, x + 55, y - 127, 118, 24, "#24331f");
  label(c, "Platform 1", x + 114, y - 109, 15, paper);
  const e = end;
  const [track] = looks(world, "track");
  for (let px = e.x + 24; px < e.x + e.w; px += 96) {
    box(c, px, e.y + 32, 14, track.y - e.y - 35, haze(0.3));
    for (let j = e.y + 40; j < track.y - 24; j += 36) line(c, [[px, j], [px + 14, j + 18]], haze(0.38), 2);
  }
  const cx = e.x + 36;
  solid(c, cx, e.y - 152, 204, 14, "paint");
  solid(c, cx + 4, e.y - 140, 196, 146, "paint");
  box(c, cx + 4, e.y - 50, 196, 8, mix(paper, tone.livery, 0.1));
  for (const wx of [cx + 16, cx + 152]) {
    box(c, wx - 2, e.y - 126, 40, 44, ink);
    box(c, wx, e.y - 124, 36, 40, tone.glass);
  }
  box(c, cx + 68, e.y - 132, 64, 132, ink);
  const door = c.createLinearGradient(0, e.y - 128, 0, e.y - 2);
  door.addColorStop(0, "#fff3c0");
  door.addColorStop(1, "#ffcf5c");
  c.fillStyle = door;
  c.fillRect(cx + 72, e.y - 128, 56, 126);
  solid(c, e.x, e.y, e.w, 16, "concrete");
  solid(c, e.x + 8, e.y + 16, e.w - 8, 16, "steel");
  finishFlag(c, world);
}

function tower(c: Pen, world: World) {
  const { width: W, height: H } = world;
  const [left, right] = looks(world, "wall").sort((a, b) => a.x - b.x);
  const [inner, outer] = [left.x + left.w, right.x];
  box(c, 0, 0, W, H, haze(0.15));
  c.globalAlpha = 0.25;
  textures.brick(c, inner, 0, outer - inner, H);
  c.globalAlpha = 1;
  for (const [x0, x1] of [
    [0, left.x],
    [outer + right.w, W],
  ]) {
    box(c, x0, 0, x1 - x0, H, mix(tone.brick, sky[1], 0.6));
    c.globalAlpha = 0.2;
    textures.brick(c, x0, 0, x1 - x0, H);
    c.globalAlpha = 0.45;
    for (let y = 30; y < H; y += 176)
      for (let wx = x0 + 40; wx < x1 - 60; wx += 110) {
        box(c, wx, y, 56, 80, mix(tone.glass, sky[0], 0.4));
        box(c, wx + 26, y, 4, 80, mix(sky[1], tone.brick, 0.4));
      }
    c.globalAlpha = 1;
  }
  const [roof] = looks(world, "roof");
  const [floor] = looks(world, "floor");
  const storeys = Math.floor((floor.y - roof.y) / 120);
  for (let k = 0; k < storeys; k++) label(c, String(storeys - k), (inner + outer) / 2, roof.y + 110 + k * 120, 64, haze(0.5));
  for (const wall of [left, right]) solid(c, wall.x, 0, wall.w, H, "brick", true);
  solid(c, floor.x, floor.y, floor.w, floor.h, "concrete");
  for (const { x, y, w } of looks(world, "ledge")) {
    const brace = x === inner ? [[x, y + 60], [x + w - 8, y + 32]] : x + w === outer ? [[x + 8, y + 32], [x + w, y + 60]] : [[x + 8, y + 32], [x + w / 2, y + 60], [x + w - 8, y + 32]];
    line(c, brace, haze(0.4), 3);
    solid(c, x, y, w, 32, "concrete");
  }
  solid(c, roof.x + 16, roof.y - 60, 96, 44, "corrugated");
  box(c, roof.x + 28, roof.y - 50, 40, 32, "#1a100b");
  ring(c, roof.x + 48, roof.y - 36, 12, tone.steelDark);
  solid(c, roof.x, roof.y, roof.w, roof.h, "concrete");
  finishFlag(c, world, 60);
}

function canal(c: Pen, world: World) {
  const { width: W } = world;
  const water = world.pit + 4;
  for (let x = -10, k = 0; x < W; k++) {
    const w = 150 + hash(k * 3.7) * 50,
      h = (0.4 + hash(k * 1.3) * 0.25) * water;
    const t = water - h;
    c.fillStyle = haze(0.17);
    c.beginPath();
    c.moveTo(x, water);
    c.lineTo(x, t + 30);
    c.lineTo(x + w / 2, t);
    c.lineTo(x + w, t + 30);
    c.lineTo(x + w, water);
    c.fill();
    for (let wx = x + 18; wx < x + w - 24; wx += 34)
      for (let wy = t + 50; wy < water - 24; wy += 46) {
        c.fillStyle = haze(0.24);
        c.beginPath();
        c.moveTo(wx, wy + 28);
        c.lineTo(wx, wy + 8);
        c.arc(wx + 9, wy + 8, 9, Math.PI, 0);
        c.lineTo(wx + 18, wy + 28);
        c.fill();
      }
    x += w + 10;
  }
  for (const b of world.bridges) {
    const top = Math.min(b.a, b.b) - 84;
    box(c, b.x + b.w - 28, top - 56, 26, water - top + 56, haze(0.22));
    for (const x of [b.x - 8, b.x + b.w]) {
      c.strokeStyle = haze(0.27);
      c.lineWidth = 2;
      c.strokeRect(x, top + 16, 16, water - top - 16);
      for (let j = top + 16; j < water - 4; j += 16) line(c, [[x, j], [x + 16, j + 16], [x, j + 32]], haze(0.27), 2);
    }
    solid(c, b.x - 24, top, b.w + 56, 18, "steel");
    for (const x of [b.x, b.x + b.w + 8]) ring(c, x, top + 24, 11, tone.steel);
  }
  for (const { x, y, w } of looks(world, "steel")) solid(c, x, y, w, 32, "steel");
  for (const { x, y, w } of looks(world, "wood")) {
    for (let lx = x + 16; lx < x + w; lx += 56) solid(c, lx, y + 32, 8, water - y - 28, "wood", true);
    solid(c, x, y, w, 32, "wood");
  }
  for (const { x, y, w, h } of looks(world, "step")) solid(c, x, y, w, h, "wood");
  for (const { x, y, w, h } of looks(world, "bank")) {
    solid(c, x, y, w, h, "stone");
    const hx = x + w - 160;
    solid(c, hx, y - 104, 144, 104, "brick");
    shape(c, ink, hx - 16, y - 98, hx + 72, y - 172, hx + 160, y - 98);
    shape(c, "#7a2d1d", hx - 8, y - 102, hx + 72, y - 166, hx + 152, y - 102);
    box(c, hx + 16, y - 66, 32, 66, ink);
    box(c, hx + 20, y - 62, 24, 62, "#ffcf5c");
    box(c, hx + 64, y - 78, 50, 42, ink);
    box(c, hx + 66, y - 76, 46, 38, tone.glass);
  }
  finishFlag(c, world, 70);
  for (const { x, y, w } of looks(world, "boat")) {
    c.fillStyle = ink;
    c.beginPath();
    c.moveTo(x + 6, y);
    c.lineTo(x + w + 2, y);
    c.lineTo(x + w - 12, water);
    c.lineTo(x + 22, water);
    c.fill();
    c.fillStyle = mix(tone.livery, ink, 0.2);
    c.beginPath();
    c.moveTo(x + 10, y + 3);
    c.lineTo(x + w - 2, y + 3);
    c.lineTo(x + w - 15, water - 3);
    c.lineTo(x + 25, water - 3);
    c.fill();
    box(c, x + 12, y + 6, w - 16, 6, yellow);
    label(c, "Cloud Nine", x + w / 2, y + 38, 14, paper);
    solid(c, x + 30, y - 16, w - 42, 16, "wood");
  }
}

function demolition(c: Pen, world: World) {
  const { width: W, height: H } = world;
  const [floor] = looks(world, "floor");
  const [roof] = looks(world, "roof");
  const [skip] = looks(world, "skip");
  const edge = roof.x + roof.w;
  c.fillStyle = haze(0.12);
  c.beginPath();
  c.moveTo(0, H - 8);
  c.lineTo(0, floor.y - 88);
  c.lineTo(edge / 2, floor.y - 158);
  c.lineTo(edge, floor.y - 88);
  c.lineTo(edge, H - 8);
  c.fill();
  for (let y = floor.y - 88, row = 0; y < H - 40; y += 130, row++)
    for (let x = 16 + (row % 2) * 60, k = 0; x < edge - 60; k++) {
      const w = 180 + hash(x + y) * 160;
      const t = 0.17 + hash(k + row * 9) * 0.08;
      box(c, x, y, Math.min(w, edge - 20 - x), 100, haze(t));
      for (let sx = x + 6; sx < Math.min(x + w, edge - 20); sx += 18) box(c, sx, y, 5, 100, haze(t + 0.05));
      x += w + 20;
    }
  const ground = H - 16;
  const soot = c.createLinearGradient(0, ground - 100, 0, ground);
  soot.addColorStop(0, "rgba(40,25,20,.05)");
  soot.addColorStop(1, "rgba(40,25,20,.28)");
  c.fillStyle = soot;
  c.beginPath();
  c.moveTo(100, ground);
  c.lineTo(100, ground - 52);
  c.quadraticCurveTo(148, ground - 132, 196, ground - 52);
  c.lineTo(196, ground);
  c.fill();
  solid(c, 0, floor.y - 88, 16, ground - floor.y + 88, "brick", true);
  solid(c, floor.x, floor.y, floor.w, 24, "wood");
  box(c, 34, floor.y - 74, 44, 74, ink);
  box(c, 38, floor.y - 70, 36, 70, "#ffcf5c");
  const [x0, x1] = [floor.x + floor.w, roof.x];
  const top = floor.y + 160;
  const pit = c.createLinearGradient(0, top, 0, H);
  pit.addColorStop(0, mix(tone.brick, "#1a100b", 0.75));
  pit.addColorStop(1, "#1a100b");
  c.fillStyle = pit;
  c.beginPath();
  c.moveTo(x0, H);
  c.lineTo(x0, top + 8);
  for (let x = x0 + 8; x < x1; x += 16) c.lineTo(x, top + 4 + hash(x) * 22);
  c.lineTo(x1, H);
  c.fill();
  c.fillStyle = mix(tone.concrete, ink, 0.55);
  c.beginPath();
  c.moveTo(x0, H);
  for (let x = x0; x <= x1; x += 12) c.lineTo(x, H - 28 - Math.sin(((x - x0) / (x1 - x0)) * Math.PI) * 30 - hash(x * 3) * 10);
  c.lineTo(x1, H);
  c.fill();
  solid(c, 0, ground, x0, 16, "concrete");
  solid(c, roof.x, roof.y, roof.w, 16, "concrete");
  solid(c, roof.x, roof.y + 16, roof.w, H - roof.y - 16, "brick", true);
  box(c, roof.x + 16, roof.y - 64, roof.w - 32, 56, mix(tone.glass, sky[1], 0.5));
  label(c, "Rose & Sons", roof.x + roof.w / 2, roof.y - 70, 12, haze(0.6));
  for (let j = 28; j < H; j += 20) {
    c.strokeStyle = mix(tone.crane, ink, 0.2);
    c.lineWidth = 2;
    c.strokeRect(W - 22, j, 20, 20);
    line(c, [[W - 22, j], [W - 2, j + 20]], mix(tone.crane, ink, 0.2), 2);
  }
  const jib = Math.min(...world.balls.map((b) => b.x)) - 200;
  box(c, jib, 10, W - jib, 18, ink);
  box(c, jib + 2, 12, W - jib - 4, 14, tone.crane);
  for (let x = jib + 10; x < W; x += 20) line(c, [[x, 14], [x + 10, 25], [x + 20, 14]], mix(tone.crane, ink, 0.4), 1.5);
  const { x, y, w } = skip;
  c.fillStyle = ink;
  c.beginPath();
  c.moveTo(x + 6, y - 2);
  c.lineTo(x + w - 14, y - 2);
  c.lineTo(x + w - 28, H);
  c.lineTo(x + 20, H);
  c.fill();
  c.fillStyle = tone.skip;
  c.beginPath();
  c.moveTo(x + 10, y + 1);
  c.lineTo(x + w - 18, y + 1);
  c.lineTo(x + w - 31, H);
  c.lineTo(x + 23, H);
  c.fill();
  box(c, x, y, w, 4, ink);
  finishFlag(c, world, 64);
}

export function factory(world: World) {
  loadWorkers(paint);
  const bg = document.createElement("canvas");
  bg.width = world.width * 2;
  bg.height = world.height * 2;
  const c = bg.getContext("2d")!;
  c.scale(2, 2);
  backdrop(c, world.width, world.height);
  if (world.id === "station") {
    skyline(c, world.height * 0.67, 3, 0.1, world.width);
    station(c, world);
  } else if (world.id === "tower") tower(c, world);
  else if (world.id === "canal") canal(c, world);
  else demolition(c, world);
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

export function piece(
  c: Pen,
  p: Platform,
  elapsed: number,
  fired: Fired,
  tint: string | null,
  pieces: Platform[] = [],
  bases: Platform[] = [],
) {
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
    case "catwalk": {
      for (let i = x + 12; i < x + p.w - 8; i += 32) line(c, [[i, y + 10], [i + 10, y + 26], [i + 20, y + 10]], tone.steelDark, 2);
      solid(c, x, y, p.w, 10, "steel", true);
      for (let i = x + 6; i < x + p.w - 4; i += 6) box(c, i, y + 2, 2, 6, ink);
      brackets(c, x, y, p.w, 10, tint);
      break;
    }
    case "ladder": {
      for (const rx of [x + 3, x + 23]) solid(c, rx, y, 6, p.h, "wood", true);
      for (let j = y + 10; j < y + p.h - 4; j += 14) {
        box(c, x + 8, j - 1, 16, 6, ink);
        box(c, x + 9, j, 14, 4, tone.wood);
      }
      if (tint) brackets(c, x, y + p.h - 10, 32, 10, tint);
      break;
    }
    case "tube": {
      const up = p.h > p.w;
      c.save();
      if (up) {
        c.translate(x + 32, y);
        c.rotate(Math.PI / 2);
      } else c.translate(x, y);
      const body = rounded(6, 5, w - 12, 22, 11);
      c.save();
      c.translate(5, 5);
      c.fillStyle = shadow;
      c.fill(body);
      c.restore();
      c.save();
      c.clip(body);
      box(c, 0, 0, w, 32, tone.steel);
      box(c, 0, 7, w, 5, "rgba(255,246,220,.55)");
      box(c, 0, 21, w, 6, "rgba(32,22,17,.25)");
      for (let i = 40; i < w - 32; i += 32) box(c, i, 0, 3, 32, tone.steelDark);
      c.restore();
      c.strokeStyle = ink;
      c.lineWidth = 3;
      c.stroke(body);
      for (const mx of [16, w - 16]) {
        circle(c, mx, 16, 15, ink);
        circle(c, mx, 16, 12.5, yellow);
        circle(c, mx, 16, 8, "#1a100b");
      }
      const flow = (t * 6) % (w - 64);
      if (elapsed >= 0) for (const f of [flow, (flow + (w - 64) / 2) % (w - 64)]) circle(c, 32 + f, 16, 3, yellow);
      brackets(c, 0, 0, w, 32, tint);
      c.restore();
      break;
    }
    case "fan": {
      const dir = p.dir ?? 1;
      if (elapsed >= 0) {
        const s = stream(p);
        for (let k = 0; k < 3; k++) {
          const o = (t * 6 + k * 40) % 120;
          const from = dir > 0 ? s.x + o : s.x + s.w - o;
          line(c, [[from, y + 8 + k * 8], [from + dir * 18, y + 8 + k * 8]], "rgba(32,22,17,.3)", 3);
        }
      } else line(c, [[x + 16 + dir * 24, y + 16], [x + 16 + dir * 60, y + 16]], "rgba(32,22,17,.35)", 3, [8, 6]);
      solid(c, x, y, 32, 32, "steel");
      ring(c, x + 16, y + 16, 12, tone.steelDark, 2);
      c.save();
      c.translate(x + 16, y + 16);
      c.rotate(t * 0.9);
      for (let k = 0; k < 3; k++) {
        c.rotate((Math.PI * 2) / 3);
        shape(c, yellow, 0, 0, 9, -3, 9, 3);
      }
      c.restore();
      circle(c, x + 16, y + 16, 2.5);
      shape(c, yellow, x + 16 + dir * 14, y + 10, x + 16 + dir * 20, y + 16, x + 16 + dir * 14, y + 22);
      brackets(c, x, y, 32, 32, tint);
      break;
    }
    case "rubber": {
      solid(c, x, y + 14, p.w, 18, "steel", true);
      c.fillStyle = ink;
      c.fill(rounded(x + 2, y + 4, p.w - 4, 14, 7));
      c.fillStyle = "#4a3a34";
      c.fill(rounded(x + 4, y + 6, p.w - 8, 10, 5));
      for (let i = x + 16; i < x + p.w - 8; i += 24) shape(c, yellow, i - 6, y + 13, i, y + 8, i + 6, y + 13, i, y + 11);
      brackets(c, x, y + 18, p.w, 14, tint);
      break;
    }
    case "laser": {
      const dir = p.dir ?? 1;
      const live = elapsed >= 0 && (t % 75 >= 50 || active(fired, p, t, 30));
      const warn = elapsed >= 0 && !live && t % 75 >= 35;
      const ray = elapsed >= 0 ? beam(p, pieces, bases) : { x: dir > 0 ? x + 32 : x - 64, y: y + 12, w: 64, h: 8 };
      if (live) {
        box(c, ray.x, ray.y - 2, ray.w, 12, "#ec251a55");
        box(c, ray.x, ray.y + 1, ray.w, 6, red);
        box(c, ray.x, ray.y + 3, ray.w, 2, paper);
      } else line(c, [[ray.x, y + 16], [ray.x + ray.w, y + 16]], warn ? red : "rgba(236,37,26,.35)", warn ? 2 : 1.5, [4, 6]);
      solid(c, x, y + 2, 32, 28, "steel");
      box(c, dir > 0 ? x + 24 : x - 2, y + 8, 10, 16, ink);
      box(c, dir > 0 ? x + 26 : x, y + 10, 6, 12, live || warn ? red : tone.steelDark);
      brackets(c, x, y + 2, 32, 28, tint);
      break;
    }
    case "crusher": {
      const reach = elapsed >= 0 ? crush(p, t, fired) : 0;
      for (const rx of [x + 18, x + p.w - 22]) {
        box(c, rx, y + 20, 4, reach + 4, ink);
        box(c, rx + 1, y + 20, 2, reach + 4, tone.steel);
      }
      const head = y + 16 + reach;
      box(c, x + 3, head - 1, p.w - 6, 12, ink);
      box(c, x + 5, head + 1, p.w - 10, 8, tone.steelDark);
      for (let i = x + 4; i < x + p.w - 6; i += 8) shape(c, red, i, head + 10, i + 4, head + 17, i + 8, head + 10);
      solid(c, x, y, p.w, 22, "steel");
      c.save();
      c.clip(rounded(x + 4, y + 4, p.w - 8, 10));
      box(c, x, y, p.w, 22, yellow);
      for (let i = x - 8; i < x + p.w; i += 12) shape(c, ink, i, y + 14, i + 8, y + 4, i + 14, y + 4, i + 6, y + 14);
      c.restore();
      brackets(c, x, y, p.w, 22, tint);
      break;
    }
    case "weld":
      c.save();
      c.translate(x + 16, y + 16);
      c.rotate(-Math.PI / 5);
      box(c, -16, -5, 24, 10);
      box(c, -14, -3, 20, 6, tone.steel);
      box(c, 6, -3, 8, 6);
      c.restore();
      for (let k = 0; k < 6; k++) {
        const a = k * 1.05;
        line(c, [[x + 24, y + 6], [x + 24 + Math.cos(a) * 9, y + 6 + Math.sin(a) * 9]], yellow, 2.5);
      }
      circle(c, x + 24, y + 6, 4, paper);
      break;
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
  const front = run ? train(world, t) : null;
  if (front) {
    const [track] = world.bases.filter((b) => b.look === "track");
    c.save();
    c.beginPath();
    c.rect(track.x, 0, track.w, world.height);
    c.clip();
    const { x, y } = front;
    solid(c, x, y + 4, 236, 52, "paint");
    box(c, x, y + 30, 236, 6, mix(paper, tone.livery, 0.1));
    for (let k = 0; k < 5; k++) {
      box(c, x + 12 + k * 42, y + 12, 28, 14, ink);
      box(c, x + 14 + k * 42, y + 14, 24, 10, tone.glass);
    }
    for (let k = 0; k < 4; k++) ring(c, x + 30 + k * 56, y + 58, 9, mix(tone.steelDark, ink, 0.3));
    shape(c, ink, x + 232, y + 2, x + 248, y + 2, x + 284, y + 60, x + 232, y + 60);
    shape(c, red, x + 235, y + 5, x + 246, y + 5, x + 278, y + 57, x + 235, y + 57);
    circle(c, x + 240, y + 14, 4, "#fff3a0");
    c.restore();
  }
  if (world.mulcher && run) {
    const top = mulcher(world, t, fired);
    const { x: mx, w: mw } = world.mulcher;
    if (top < world.height) {
      box(c, mx, top, mw, world.height + 12 - top, mix(red, ink, 0.45));
      for (let x = mx; x < mx + mw; x += 24) {
        const ph = Math.sin(x * 0.21 + t * 0.3);
        shape(c, ink, x - 1, top + 6, x + 12, top - 42 - 8 * ph, x + 25, top + 6);
        shape(c, red, x + 2, top + 4, x + 12, top - 36 - 8 * ph, x + 22, top + 4);
      }
      box(c, mx, top + 14, mw, 14, ink);
      c.save();
      c.beginPath();
      c.rect(mx, top + 16, mw, 10);
      c.clip();
      box(c, mx, top + 16, mw, 10, yellow);
      for (let x = mx - 16; x < mx + mw + 16; x += 24) shape(c, ink, x, top + 26, x + 12, top + 16, x + 22, top + 16, x + 10, top + 26);
      c.restore();
    }
  }
  if (world.bridges.length) {
    for (const b of world.bridges) {
      const by = bridge(b, t, fired);
      const top = Math.min(b.a, b.b) - 60;
      for (const [px, ex] of [
        [b.x, b.x + 8],
        [b.x + b.w + 8, b.x + b.w],
      ])
        line(c, [[px, top], [ex, by]], ink, 3);
      solid(c, b.x, by, b.w, 22, "wood");
      solid(c, b.x, by + 20, b.w, 8, "steel", true);
    }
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
    const water = world.pit + 4;
    box(c, 0, water, world.width, world.height - water, tone.water);
    box(c, 0, water, world.width, 3, ink);
    for (let x = -40; x < world.width; x += 40) {
      const o = (t * 0.8) % 40;
      line(c, [[x + o, water + 10], [x + o + 8, water + 6], [x + o + 16, water + 10]], "rgba(255,255,255,.45)", 2);
    }
  }
  for (const l of world.landings) {
    if (t < l.at) {
      solid(c, l.x, l.y, l.w, 32, "concrete");
      const crack = run ? Math.max(0, (t - (l.at - 90)) / 90) : 0;
      if (crack > 0)
        for (let i = 0; i * 80 + 44 < l.w; i++)
          line(c, [[l.x + 44 + i * 80, l.y + 2], [l.x + 64 + i * 80, l.y + 14], [l.x + 56 + i * 80, l.y + 30]], ink, 1 + crack * 2.5);
    } else
      for (let i = 0; i * 88 + 44 < l.w; i++) {
        const f = Math.min(1, (t - l.at) / 20);
        c.save();
        c.translate(l.x + 44 + i * 88, l.y + 16 + f * 150 + i * f * 10);
        c.rotate(f * (i % 2 ? 0.7 : -0.6));
        solid(c, -40, -12, 80, 24, "concrete", true);
        c.restore();
      }
    const n = Math.max(0, Math.ceil((l.at - t) / 30));
    const bx = l.x + l.w - 56;
    box(c, bx, l.y - 60, 48, 30, ink);
    box(c, bx + 4, l.y - 56, 40, 22, "#24331f");
    label(c, String(run ? n : l.at / 30), bx + 24, l.y - 38, 16, run && l.at - t < 90 ? red : yellow);
  }
  for (const b of world.balls) {
    box(c, b.x - 10, b.y - 4, 20, 10, tone.steelDark);
    wreck(c, b.x, b.y, ball(b.x, b.y, b.length, b.period, b.swing, run ? t : Math.round(b.period / 4)), 22);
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

function worker(c: Pen, p: Player, suit: string, own: boolean, anim: Animator, pit: number, named = false) {
  if (p.status === "waiting" || p.status === "gone") return;
  const a = anim.pose(p.id)!;
  if (p.cause) {
    c.save();
    c.translate(a.hitX + 12, a.hitY + 16);
    impact(c, p.cause, a.death);
    sprite(c, suit, p, a, pit);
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
  sprite(c, suit, p, a, pit);
  c.restore();
  const y = p.y + 32 - 48 * a.s;
  if (own) shape(c, ink, p.x + 6, y - 8, p.x + 18, y - 8, p.x + 12, y);
  else if (named) {
    c.font = `700 ${Math.max(9, 16 / c.getTransform().a)}px sans-serif`;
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

export type View = { x: number; y: number; z: number };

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
  view: View,
) {
  anim.update(players, you, world);
  const [dx, dy] = anim.offset();
  c.setTransform(2, 0, 0, 2, 0, 0);
  box(c, 0, 0, 960, 448, sky[2]);
  c.setTransform(2 * view.z, 0, 0, 2 * view.z, (dx - view.x * view.z) * 2, (dy - view.y * view.z) * 2);
  c.drawImage(bg, 0, 0, world.width, world.height);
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
  for (const p of f.pieces) piece(c, p, run ? elapsed : -1, fired, owner(p), f.pieces, world.bases);
  machinery(c, world, t, fired, run);
  if (f.coin) {
    const { x, y } = f.coin;
    ring(c, x + 12, y + 12, 14, yellow);
    circle(c, x + 12, y + 12, 9, "#e48a13");
    label(c, "1", x + 12, y + 17, 15, paper);
  }
  if (preview) {
    const tool = preview.kind === "remove" || preview.kind === "charge" || preview.kind === "weld";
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
    if (p.cause) worker(c, p, color(i), false, anim, world.pit);
  });
  players.forEach((p, i) => {
    if (!p.cause && p.id !== you) worker(c, p, color(i), false, anim, world.pit, f.phase === "run");
  });
  const i = players.findIndex((p) => p.id === you);
  if (i >= 0 && !players[i].cause) worker(c, players[i], color(i), true, anim, world.pit);
  anim.paint(c);
  if (f.phase === "ready") {
    c.setTransform(2, 0, 0, 2, 0, 0);
    ring(c, 480, 105, 43, paper, 4);
    label(c, String(Math.ceil(f.remaining / 30)), 480, 124, 54, ink);
  }
}
