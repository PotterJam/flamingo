import type { Rush } from "./rush";

const INK = "#1b1226";
const FRONT = 20;
const BACK = -46;

const cels = [
  { keep: 0.92, spent: 0, thick: 1 },
  { keep: 0.7, spent: 0.3, thick: 0.88 },
  { keep: 0.42, spent: 0.55, thick: 0.76 },
];

export const LINGER = 0.19;

export type Stroke = { y: number; tail: number; head: number; colour: string; dark: boolean };

type Run = { r: number; g: number; b: number; tail: number; head: number };

export const sampleStrokes = (tile: CanvasRenderingContext2D) => {
  const { data, width } = tile.getImageData(0, 0, 384, 384);
  const strokes: Stroke[] = [];

  const finish = (y: number, run?: Run) => {
    if (!run || run.head - run.tail <= 1) return;
    const { r, g, b, tail, head } = run;
    strokes.push({ y, tail, head, colour: `rgb(${r} ${g} ${b})`, dark: r + g + b < 190 });
  };

  for (let y = -34; y < 34; y += 0.7) {
    const row = Math.round((y + 48) * 4) * width;
    const front = Math.abs(y) < 12 ? 12 : FRONT;
    let run: Run | undefined;

    for (let x = BACK; x < front; x += 0.5) {
      const [r, g, b, alpha] = data.subarray((row + (x + 48) * 4) * 4);
      const solid = alpha >= 250;

      if (solid && run && Math.abs(run.r - r) + Math.abs(run.g - g) + Math.abs(run.b - b) < 90) {
        run.head = x + 0.5;
        continue;
      }
      finish(y, run);
      run = solid ? { r, g, b, tail: x, head: x + 0.5 } : undefined;
    }
    finish(y, run);
  }
  return strokes;
};

const bristle = (c: CanvasRenderingContext2D, tail: number, head: number, y: number, half: number, slant: number) => {
  const long = head - tail;
  const nose = Math.min(16, long * 0.3);

  c.beginPath();
  c.moveTo(tail, y + slant);
  c.quadraticCurveTo(tail + long * 0.3, y - half * 0.7, head - nose, y - half);
  c.quadraticCurveTo(head - nose * 0.4, y - half * 0.8, head, y - slant * 0.6);
  c.quadraticCurveTo(head - nose * 0.5, y + half * 0.9, head - nose, y + half);
  c.quadraticCurveTo(tail + long * 0.35, y + half * 0.9, tail, y + slant);
  c.fill();
};

export const drawSmear = (c: CanvasRenderingContext2D, { from, to, heading, end, cel, strokes }: Rush, time: number) => {
  const fall = time > end ? Math.floor(((time - end) / LINGER) * cels.length) : 0;
  const length = (to.x - from.x) * Math.cos(heading) + (to.y - from.y) * Math.sin(heading);
  if (!cels[fall] || length < 6) return;

  const { keep, spent, thick } = cels[fall];
  const back = Math.min(...strokes.map(({ tail }) => tail));
  const pull = (x: number) => 8 - (length + 34) * ((FRONT - x) / (FRONT - back)) ** 0.62;
  const limit = pull(back) * (1 - spent);

  let seed = 977 + cel * 131 + fall * 53;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  c.save();
  c.translate(to.x, to.y);
  c.rotate(heading);

  for (const { y, tail, head, colour, dark } of strokes) {
    const [chance, ragged, reach, weight] = [random(), random(), random(), random()];
    if (chance > keep) continue;

    const start = Math.max(pull(tail) - 3 - ragged ** 2 * 34, limit - ragged * 24);
    const stop = pull(head) + 3 + reach ** 2 * 20;
    if (stop - start < 7) continue;

    const half = (0.4 + weight * 0.75) * (dark ? 0.75 : 1) * thick;
    const across = y + (reach - 0.5) * 0.8;
    c.fillStyle = colour;
    bristle(c, start, stop, across, half, (ragged - 0.5) * 0.9);
    if (weight < 0.9) continue;

    c.fillStyle = INK;
    bristle(c, start - 6 - ragged * 14, stop - (stop - start) * 0.25, across + half, 0.32, 0);
  }
  c.restore();
};
