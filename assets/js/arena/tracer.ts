import type { Shot } from "./protocol";

export type Tracer = Pick<Shot, "x1" | "x2" | "y1" | "y2" | "hit"> & { age: number };

const PAPER = "#fffbdc";
const PEACH = "#ff995e";
const burst = new Path2D(`
  M-4 -2 Q5 -4 -2 -26 L10 -10 9 -16 Q17 -7 38 -12 L24 -5 65 0
  Q28 2 19 6 L26 8 13 8 24 18 Q11 10 7 11 L3 16 3 6 -4 3Z
  M18 -12 L36 -23 24 -13Z M35 7 L55 13 41 7Z
`);
const core = new Path2D(`
  M-4 -1 L6 -4 3 -14 12 -5 24 -7 18 -3 53 0 13 4 18 8 9 5 5 12 5 3 -4 2Z
`);
const echo = new Path2D(`
  M-2 1 L5 -6 11 -4 25 -6 17 -2 39 0 11 3 16 8Z
  M9 -13 L4 -27 13 -16Z M28 -10 L51 -15 36 -10Z M22 13 L39 23 30 15Z
`);
const streak = new Path2D("M0 0 L76 -3 64 -1 96 -5 Q104 0 96 4 L43 1 53 3Z");
const spark = new Path2D("M-3 0L4 -4 1 -14 10 -5 21 -8 16 -3 42 0 13 3 18 8 8 5 4 13 4 4Z");

export const drawTracer = (c: CanvasRenderingContext2D, shot: Tracer, ms: number, reduced: boolean) => {
  if (ms >= 130) return;

  const dx = shot.x2 - shot.x1;
  const dy = shot.y2 - shot.y1;
  const length = Math.hypot(dx, dy);
  const start = Math.min(34, length);
  const span = length - start;
  const travel = reduced ? 0 : Math.min(56, 20 + span / 8);
  const head = ms >= travel ? span : span * (0.44 + 0.56 * ms / travel);

  c.save();
  c.translate(shot.x1, shot.y1);
  c.rotate(Math.atan2(dy, dx));
  c.translate(start, 0);
  c.globalAlpha = 1 - ms / 130;
  c.fillStyle = PAPER;
  c.fillRect(0, -0.8, head, 1.6);

  const fade = Math.max(0, ms - travel) / (130 - travel);
  if (!reduced && head > 16) {
    c.save();
    const tail = Math.min(head, 156) * (1 - fade);
    c.translate(head - tail, 0);
    c.scale(tail / 100, 1 - fade);
    c.fillStyle = "#ff7744";
    c.fill(streak);
    c.scale(0.98, 0.54);
    c.fillStyle = PAPER;
    c.fill(streak);
    c.restore();
  }

  if (!reduced && ms < 70 && span > 0) {
    c.save();
    c.scale(Math.min(1, span / 66), Math.min(1, span / 38));
    if (ms < 36) {
      c.strokeStyle = "#ed543d";
      c.lineJoin = "round";
      c.lineWidth = 2;
      c.stroke(burst);
      c.fillStyle = PEACH;
      c.fill(burst);
      c.fillStyle = PAPER;
      c.fill(core);
    } else {
      c.fillStyle = PEACH;
      c.fill(echo);
    }
    c.restore();
  }

  if (!reduced && ms >= travel) {
    c.translate(span, 0);
    c.globalAlpha = 1 - fade;
    c.fillStyle = shot.hit ? PAPER : PEACH;
    for (const a of [-1.35, -0.92, -0.38, 0.67, 1.2]) {
      c.save();
      c.rotate(a + Math.PI);
      c.translate((shot.hit ? 16 : 2) + fade * (32 + a * 9), 0);
      c.scale((1 - fade) * 0.62, (1 - fade) * 0.24);
      c.fill(spark);
      c.restore();
    }
  }
  c.restore();
};
