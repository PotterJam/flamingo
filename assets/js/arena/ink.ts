import type { Effects } from "./effects";
import type { Shot, World } from "./protocol";

type Brush = CanvasRenderingContext2D;
export type Tracer = Pick<Shot, "x1" | "x2" | "y1" | "y2" | "hit"> & { age: number };

const INK = "#1d142e";
const PAPER = "#fff8d8";
const PEACH = "#ff995e";
const RED = "#f32b49";
const flare = new Path2D("M-3 0L4 -4 1 -14 10 -5 21 -8 16 -3 42 0 13 3 18 8 8 5 4 13 4 4Z");
const slash = new Path2D(`
  M-284 4 Q-114 1 -48 -5 L-68 -1 Q-17 -9 6 -15 L-9 -9
  Q27 -17 54 -28 L32 -16 84 -26 Q50 -12 30 -8 L46 -9 12 1
  Q24 7 109 7 L55 10 183 16 Q60 12 18 15 L43 19 1 15 Q-13 7 -104 8 L-51 4Z
  M-105 0 Q-72 -5 -54 -5 L-76 -4Z M-83 11 L-17 8 -28 11Z
  M40 -12 Q81 -24 153 -47 L76 -20Z M72 -13 L114 -23 89 -15Z
  M24 19 Q48 21 76 32 L41 23Z M99 19 L224 29 143 21Z
`);
const sweep = new Path2D(`
  M-38 68 Q-17 47 2 12 L-3 17 Q19 -29 28 -83 L24 -48 42 -123
  Q37 -61 23 -21 L31 -35 Q12 11 -14 38 L-11 30Z
  M-45 70 Q-18 35 -16 30 L-22 43Z M35 -52 Q46 -99 52 -153 L45 -86Z
  M-12 43 Q6 24 11 17 L0 34Z
`);

export const drawStains = (c: Brush, stains: Effects["splats"]) => {
  c.fillStyle = "#811e39";
  c.beginPath();
  for (const { x, y, angle, size } of stains) {
    c.moveTo(x, y);
    c.ellipse(x, y, size * 1.65, size, angle, 0, Math.PI * 2);
  }
  c.fill();
};

export const drawSpray = (c: Brush, drops: Effects["specks"], silhouette: boolean) => {
  for (const { x, y, angle, size, tail } of drops) {
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.beginPath();
    c.moveTo(-tail - size, 0);
    c.quadraticCurveTo(-tail * 0.2, size * 0.2, 0, -size);
    c.arc(0, 0, size, -Math.PI / 2, Math.PI / 2);
    c.quadraticCurveTo(-tail * 0.3, size * 1.8, -tail - size, 0);
    c.closePath();
    if (silhouette) {
      c.fillStyle = "black";
      c.fill();
    } else {
      c.strokeStyle = "#651734";
      c.lineWidth = 1.4;
      c.stroke();
      c.fillStyle = size > 2 ? RED : "#ae153c";
      c.fill();
      c.fillStyle = "#ffae87";
      c.fillRect(-size, -size * 0.8, size, 0.75);
    }
    c.restore();
  }
};

export const drawTracer = (c: Brush, shot: Tracer, ms: number, reduced: boolean) => {
  if (ms >= 130) return;
  const dx = shot.x2 - shot.x1;
  const dy = shot.y2 - shot.y1;
  const length = Math.hypot(dx, dy);
  const start = Math.min(34, length);
  const travel = reduced ? 0 : Math.min(56, 20 + (length - start) / 8);
  const head = ms >= travel ? length : start + (length - start) * (0.44 + 0.56 * ms / travel);
  c.save();
  c.translate(shot.x1, shot.y1);
  c.rotate(Math.atan2(dy, dx));
  c.globalAlpha = 1 - ms / 130;
  c.fillStyle = PAPER;
  c.fillRect(start, -0.8, head - start, 1.6);
  if (!reduced) {
    if (ms < travel && head - start > 16) {
      c.fillStyle = PEACH;
      c.beginPath();
      c.moveTo(Math.max(start, head - 128), 0);
      c.lineTo(head - 5, -3.5);
      c.lineTo(head, 0);
      c.lineTo(head - 5, 3.5);
      c.fill();
      c.fillStyle = PAPER;
      c.fillRect(head - 16, -1.5, 15, 3);
    }
    if (ms < 57 && length > 34) {
      c.save();
      c.translate(start, 0);
      const scale = ms < 30 ? 1 : 0.55;
      c.scale(Math.min(scale, (length - start) / 42), scale);
      c.fillStyle = PEACH;
      c.fill(flare);
      c.scale(0.78, 0.65);
      c.fillStyle = PAPER;
      c.fill(flare);
      c.restore();
    }
    if (ms >= travel) {
      const t = (ms - travel) / (130 - travel);
      c.translate(length, 0);
      c.globalAlpha = 1 - t;
      for (const a of [-1.35, -0.92, -0.38, 0.67, 1.2]) {
        c.save();
        c.rotate(a + Math.PI);
        c.translate((shot.hit ? 16 : 2) + t * (32 + a * 9), 0);
        c.scale((1 - t) * 0.62, (1 - t) * 0.24);
        c.fillStyle = shot.hit ? PAPER : PEACH;
        c.fill(flare);
        c.restore();
      }
    }
  }
  c.restore();
};

const washes: Record<string, [string, string]> = {
  flamingo: ["#ff3984", "#94043e"],
  penguin: ["#939aff", "#34278b"],
  axolotl: ["#36f5d7", "#006076"],
  cat: ["#db6bff", "#672080"],
  frog: ["#cbf738", "#36802b"],
  bunny: ["#429aff", "#162f98"],
  duck: ["#ffe247", "#c26307"],
  dog: ["#ff2637", "#840427"],
  bear: ["#ff832b", "#9e3014"],
  pig: ["#ff9e94", "#b23159"],
  death: ["#efefef", "#555555"],
};

export const drawImpactFrame = (c: Brush, { width, height }: World["view"], x: number, y: number, strike: boolean, palette: string) => {
  c.save();
  c.resetTransform();
  if (strike) {
    c.filter = "grayscale(1) brightness(2.9) contrast(1.65)";
    c.drawImage(c.canvas, 0, 0);
    c.filter = "none";
    c.globalCompositeOperation = "multiply";
  }
  c.scale(c.canvas.width / width, c.canvas.height / height);
  const wash = c.createRadialGradient(x, y, 40, x, y, width * 0.7);
  const [core, edge] = washes[palette];
  wash.addColorStop(0, core);
  wash.addColorStop(1, edge);
  c.fillStyle = wash;
  c.fillRect(0, 0, width, height);
  c.globalCompositeOperation = "source-over";
  c.translate(x, y);
  if (!strike) c.scale(0.54, 0.54);
  let seed = 21;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  c.fillStyle = "#120919";
  for (const angle of [-2.84, -2.68, -0.57, -0.41, 0.15, 0.86, 2.43, 2.85]) {
    c.save();
    c.rotate(angle);
    for (let i = 0; i < 24; i++) {
      c.rotate(random() ** 3 * 0.026);
      const start = 60 + random() * 380;
      const end = start + 45 + random() * 320;
      const weight = 0.45 + random() ** 5 * 6;
      c.globalAlpha = 0.28 + random() * 0.7;
      c.beginPath();
      c.moveTo(start, 0);
      c.quadraticCurveTo(end - 30, -weight, end + 60, -weight);
      c.lineTo(end - 35, -weight * 0.45);
      c.lineTo(end + 85, -weight * 0.6);
      c.fill();
    }
    c.restore();
  }
  c.restore();
};

const remnants = new Path2D(`
  M-172 2 L-63 -2 -101 1Z M-68 5 L-26 2 -49 5Z
  M40 -16 Q76 -27 164 -46 L93 -26Z M72 -19 L142 -39 108 -27Z
  M28 13 L142 20 65 18Z M101 24 L211 32 125 24Z
  M-42 68 Q-20 47 -16 34 L-24 45Z M34 -61 L51 -142 42 -88Z
`);

export const drawImpact = (c: Brush, { angle, cel }: NonNullable<Effects["impact"]>) => {
  const scale = c.getTransform().a;
  c.save();
  c.rotate(angle);
  if (cel === "release") {
    c.fillStyle = "#fff4bfb0";
    c.fill(remnants);
  } else if (cel === "strike") {
    c.fillStyle = INK;
    c.fill(sweep);
    c.shadowColor = "#ff9856";
    c.shadowBlur = 7 * scale;
    c.fillStyle = PAPER;
    c.fill(slash);
    c.translate(-9, 0);
    c.scale(0.58, 0.76);
    c.fill(sweep);
  } else {
    if (cel === "ink") c.scale(0.24, 0.46);
    else c.scale(0.52, 0.7);
    c.fillStyle = "#100919";
    c.fill(slash);
    c.fill(sweep);
  }
  c.restore();
};
