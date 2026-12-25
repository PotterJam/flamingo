import type { Pose } from "./animate";
import type { Player } from "./protocol";

type Leg = [kneeX: number, kneeY: number, heelX: number, heelY: number, angle: number];

function leg(hip: number, [x, y, heel, sole, angle]: Leg) {
  return `<path d="M${hip} -13 L${x} ${y} ${heel} ${sole - 3}" fill="none" stroke-width="4"/>
    <use href="#boot" transform="translate(${heel} ${sole}) rotate(${angle})"/>`;
}

const left: Leg = [-5, -7, -7, 0, 0];
const right: Leg = [5, -7, 5, 0, 0];

function pose(back: Leg, front: Leg, lift: number, lean: number, flap: number, eye = "open") {
  return `${leg(-4, back)}${leg(3, front)}
    <g transform="translate(0 ${-lift}) rotate(${lean} 0 -14)">
      <path d="M-12 -17 Q-3 -16 -3 -22 L-3 -26 H10 V-16 C10 -2 -10 -2 -12 -17Z"/>
      <path d="M-9 -11 Q1 -8 9 -15" fill="none" stroke="#fff7e2" stroke-width="2"/>
      <use href="#head"/><use href="#${eye}"/>
      ${eye === "cross" ? "" : '<use href="#hat"/>'}
      <use href="#wing" transform="rotate(${flap} -2 -16)"/>
    </g>`;
}

const frames = {
  idle: pose(left, right, 0, 0, -12),
  blink: pose(left, right, 0, 2, -14, "shut"),
  contact: pose([-6, -9, -13, -4, 38], [8, -8, 9, 0, -8], 0, 13, 8),
  load: pose([-4, -7, -11, -6, 62], [8, -6, 3, 0, 0], -1, 15, -8),
  pass: pose([4, -8, -6, -7, 64], [3, -6, -3, 0, 0], 0, 12, -28),
  push: pose([-5, -8, -10, -2, 24], [9, -12, 5, -5, 20], 1, 11, -15),
  flight: pose([-9, -10, -15, -6, 34], [10, -11, 12, -4, -20], 2, 10, 4),
  rise: pose([-6, -8, -10, -2, 40], [9, -13, 7, -6, 23], 0, -8, -28),
  tuck: pose([-6, -9, -9, -4, 15], [8, -10, 7, -3, -12], 0, 1, 4),
  fall: pose([-7, -8, -10, 0, 12], [8, -7, 9, 0, -15], 0, 10, 54),
  land: pose([-9, -6, -8, 0, 0], [10, -6, 7, 0, 0], -3, 18, 34, "shut"),
  slide: pose([-6, -9, -12, -7, 90], [5, -7, 2, 0, -12], 0, 6, 67),
  kick: pose([-10, -10, -18, -7, 58], [9, -12, 6, -5, 25], 0, 24, 18),
  hit: pose([-10, -9, -13, -4, 32], [10, -9, 13, -4, -32], 0, -15, 68, "cross"),
  limp: pose([-4, -7, -7, 1, -12], [9, -9, 8, -1, 22], 0, -28, -40, "cross"),
  hat: '<use href="#hat" transform="translate(-3 36)"/>',
};

const cells = Object.keys(frames);
const size = 192;
const sheets = new Map<string, HTMLCanvasElement>();

export function loadWorkers(colors: string[]) {
  for (const color of colors) {
    if (sheets.has(color)) continue;
    const sheet = document.createElement("canvas");
    sheet.width = size * cells.length;
    sheet.height = size;
    sheets.set(color, sheet);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${sheet.width}" height="${size}" viewBox="0 0 ${64 * cells.length} 64"
        fill="${color}" stroke="#19292b" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
      <defs>
        <path id="boot" fill="#19292b" stroke="none" d="M-3 0V-6H2L3 -4Q7 -4 7 0Z"/>
        <g id="head">
          <path d="M-3 -21C-10 -30 -2 -36 6 -35C18 -34 17 -19 7 -19H3"/>
          <path fill="#fff7e2" d="M13 -27Q22 -26 19 -17L15 -21H11Z"/>
          <path fill="#19292b" stroke="none" d="M16 -25L20 -26V-17L15 -21Z"/>
        </g>
        <g id="open" stroke="none"><circle fill="#fff7e2" cx="7" cy="-26" r="4"/><circle fill="#19292b" cx="8" cy="-26" r="2"/></g>
        <path id="shut" d="M5 -25H9"/>
        <g id="cross"><circle fill="#fff7e2" stroke="none" cx="6.5" cy="-25.5" r="5"/><path d="M4 -28L9 -23M9 -28L4 -23"/></g>
        <g id="hat" fill="#ffbf26">
          <path d="M-7 -34A10 9 0 0 1 13 -34L17 -33V-30H-9V-34Z"/>
          <path fill="#f18a16" stroke-width="1.5" d="M0 -36V-43H5V-36"/>
        </g>
        <g id="wing">
          <path d="M1 -15C1 -22 -10 -15 -19 -19L-15 -13H-17C-12 -6 1 -7 1 -15Z"/>
          <path d="M-12 -13Q-7 -12 -5 -14" stroke-width="1.5" fill="none"/>
        </g>
      </defs>
      ${Object.values(frames).map((frame, i) => `<g transform="translate(${64 * i + 32} 51)">${frame}</g>`).join("")}
    </svg>`;
    const image = new Image();
    image.onload = () => sheet.getContext("2d")!.drawImage(image, 0, 0);
    image.src = `data:image/svg+xml,${encodeURIComponent(svg)}`;
  }
}

const run = ["contact", "load", "pass", "push", "flight"] as const;

function frame(p: Player, a: Pose) {
  if (p.cause) return a.death < 0.08 ? "hit" : "limp";
  if (p.grounded) {
    if (a.landing > 0) return "land";
    if (p.vx) return run[Math.floor(a.stride / 9) % run.length];
    return a.blink ? "blink" : "idle";
  }
  if (p.lock) return "kick";
  if (a.sliding) return "slide";
  if (p.vy < -5) return "rise";
  return p.vy > 4 ? "fall" : "tuck";
}

export const stamp = (c: CanvasRenderingContext2D, suit: string, cell: keyof typeof frames) =>
  c.drawImage(sheets.get(suit)!, cells.indexOf(cell) * size, 0, size, size, -32, -51, 64, 64);

export function sprite(c: CanvasRenderingContext2D, suit: string, p: Player, a: Pose, pit: number) {
  c.save();
  c.scale(a.face, 1);
  if (p.cause) {
    const t = Math.max(0, a.death);
    if (t < 0.34) {
      c.save();
      c.translate(-110 * t, -24 - 390 * t + 1240 * t * t);
      c.rotate(-17 * t);
      const hat = Math.min(1, (0.34 - t) * 12);
      c.scale(hat, hat);
      stamp(c, suit, "hat");
      c.restore();
    }
    const travel = Math.min(1, t * 18);
    const roll = Math.min(1, t * 6);
    c.translate((p.x - a.hitX) * a.face * travel, (Math.min(pit - 35, p.y) - a.hitY) * travel + roll * 4);
    if (p.grounded) c.scale(2 - a.s, a.s);
    c.rotate(-Math.PI * 0.5 * roll - a.tumble);
    const scale = 1.2 - 0.3 * roll;
    c.scale(scale, scale);
    c.translate(0, 16);
  } else {
    c.scale(2 - a.s, a.s);
  }
  stamp(c, suit, frame(p, a));
  c.restore();
}
