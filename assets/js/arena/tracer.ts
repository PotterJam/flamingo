import type { Shot } from "./protocol";

const flashScale = { pistol: 0.78, shotgun: 1 };

export type Tracer = Pick<Shot, "x1" | "x2" | "y1" | "y2" | "hit" | "expired" | "flash"> & {
  age: number;
};

const PAPER = "#fffbdc";
const PEACH = "#ff995e";
const burst = new Path2D(`
  M-4 -3 Q6 -5 -6 -31 Q5 -16 12 -13 L8 -22 Q17 -10 23 -12
  Q20 -9 16 -10 Q23 -5 52 -16 L32 -6 Q44 -3 79 0 L34 3 47 6
  Q24 4 20 8 Q22 13 37 19 Q21 16 13 10 L16 16 Q9 13 4 26 Q6 6 -4 3Z
  M21 -15 Q31 -18 38 -26 L31 -16Z M46 9 L68 14 54 9Z
`);
const core = new Path2D(`
  M-4 -2 Q7 -3 0 -18 L10 -8 10 -12 Q14 -3 35 -9 L23 -4 64 0
  Q32 0 16 5 L23 12 11 6 6 15 Q7 4 -4 2Z
`);
const echo = new Path2D(`
  M-2 -2 Q8 -1 4 -13 L13 -6 34 -9 22 -4 49 0 14 4 22 10 9 6 6 11 5 3Z
  M1 -19 Q3 -26 -6 -36 L6 -27Z M14 15 Q17 24 12 30 L13 22Z
  M37 12 Q52 14 63 23 L51 17Z M45 -15 L63 -24 54 -16Z
`);
const embers = new Path2D(`
  M6 -29 L1 -41 8 -35Z M20 25 L19 34 23 29Z
  M58 20 L74 28 69 23Z M61 -23 L75 -30 68 -24Z M24 -9 L39 -12 31 -8Z
`);
const streak = new Path2D(`
  M0 0 L69 -3 58 -1 92 -6 Q98 -6 100 0 L95 4 77 4 85 2Z
  M24 -4 L51 -5 42 -3Z M48 4 L75 6 69 4Z M82 -7 L89 -10 87 -7Z
`);
const filament = new Path2D("M22 0 L93 -3 Q97 -3 99 0 L94 2Z");
const fragments = new Path2D(`
  M0 -1 L37 0 8 2Z M15 -4 L28 -3 19 -2Z M42 1 L71 0 48 3Z
  M59 -5 L65 -6 78 -4Z M81 0 L100 1 84 2Z M72 5 L79 6 75 7Z
`);
const spark = new Path2D("M0 0 Q7 -3 16 -2 L12 -1 32 0 9 2Z M20 3 L27 5 25 3Z");
const spray = [[-1.35, 26], [-0.92, 14], [-0.38, 36], [0.67, 21], [1.2, 40]];

export const drawTracer = (c: CanvasRenderingContext2D, shot: Tracer, ms: number, reduced: boolean) => {
  if (ms >= 130) return;

  const dx = shot.x2 - shot.x1;
  const dy = shot.y2 - shot.y1;
  const length = Math.hypot(dx, dy);
  const angle = Math.atan2(dy, dx);
  const pellet = shot.flash === "shotgun" || shot.flash === null;
  const start = Math.min(34, length);
  const span = length - start;
  const travel = reduced ? 0 : Math.min(56, 20 + span / 8);
  const head = ms >= travel ? span : span * (0.44 + 0.56 * ms / travel);
  const fade = Math.max(0, ms - travel) / (130 - travel);
  const wake = reduced ? 0 : head * fade;

  c.save();
  c.translate(shot.x1, shot.y1);
  c.rotate(angle);
  c.translate(start, 0);
  c.globalAlpha = 1 - ms / 130;

  if (pellet && span > 0) {
    const trail = c.createLinearGradient(0, 0, reduced ? span : 100, 0);
    trail.addColorStop(0, PAPER);
    trail.addColorStop(0.45, "#ffbe78cf");
    trail.addColorStop(1, "#ff774420");
    c.fillStyle = trail;
    if (reduced) {
      c.fillRect(0, -0.5, span, 1);
    } else {
      const variation = Math.sin(angle * 73);
      const reach = head + (span - head) * (0.25 + 0.4 * variation);
      c.save();
      c.translate(wake, 0);
      c.scale((reach - wake) / 100, 0.85 + variation * 0.35);
      c.fill(fragments);
      c.restore();
    }
  } else {
    c.fillStyle = PAPER;
    c.fillRect(wake, -0.8, head - wake, 1.6);
  }

  if (!pellet && !reduced && head > 16) {
    c.save();
    const tail = Math.min(head, 188) * (1 - fade);
    c.translate(head - tail, 0);
    c.scale(tail / 100, Math.min(1, tail / 90));
    c.fillStyle = "#ff7744";
    c.fill(streak);
    c.fillStyle = PAPER;
    c.fill(filament);
    c.restore();
  }

  if (!reduced && ms < 104 && span > 0 && shot.flash !== null) {
    const scale = flashScale[shot.flash ?? "pistol"];
    c.save();
    c.scale(Math.min(scale, span / 80), Math.min(scale, span / 48));

    if (ms < 70) {
      const light = c.createRadialGradient(12, 0, 3, 12, 0, 68);
      light.addColorStop(0, "#fff6c2");
      light.addColorStop(0.4, "#ff963d88");
      light.addColorStop(1, "#ff521100");
      c.save();
      c.globalCompositeOperation = "screen";
      c.globalAlpha = 1 - ms / 70;
      c.fillStyle = light;
      c.fillRect(-56, -68, 136, 136);
      c.restore();
    }

    if (ms < 36) {
      c.strokeStyle = "#ed543d";
      c.lineJoin = "round";
      c.lineWidth = 2;
      c.stroke(burst);
      c.fillStyle = PEACH;
      c.fill(burst);
      c.fillStyle = PAPER;
      c.fill(core);
    } else if (ms < 70) {
      c.fillStyle = PEACH;
      c.fill(echo);
      c.scale(0.54, 0.38);
      c.fillStyle = PAPER;
      c.fill(core);
    } else {
      c.fillStyle = "#ffb159";
      c.fill(embers);
    }
    c.restore();
  }

  if (!reduced && !shot.expired && ms >= travel) {
    c.translate(span, 0);
    c.globalAlpha = 1 - fade;
    if (pellet) {
      c.scale(0.45, 0.45);
      c.globalAlpha *= 0.6;
    }
    c.fillStyle = shot.hit ? PAPER : PEACH;
    for (const [angle, reach] of spray) {
      c.save();
      c.rotate(angle + Math.PI);
      c.translate((shot.hit ? 16 : 2) + fade * reach, 0);
      c.scale((1 - fade) * reach / 32, 1 - fade);
      c.fill(spark);
      c.restore();
    }
  }
  c.restore();
};
