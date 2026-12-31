import type { Blow } from "./blows";
import { FLIGHT, SLAM } from "./choreography";
import type { Player } from "./protocol";
import { ahead } from "./strikes";

type Brush = CanvasRenderingContext2D;
type Stroke = (x: number, y: number, radius: number, draw: (c: Brush) => void) => void;

const out = (t: number) => 1 - (1 - Math.min(1, Math.max(0, t))) ** 3;
const seeded = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

type Shed = { shape: Path2D; fill: string; sheen: string };
type Colours = { edge: string; limb: string; cloth: string; shed?: Shed };

const plume = new Path2D("M-10 1.4Q-7 .4 -5.5 -.6Q-3 -3.6 2 -3.7Q7 -3.6 10 -.4L6.4 -.2L8.2 1.8L4 1.1L4.6 3L.4 1.8Q-3 1.9 -5.4 .4Q-7.4 1 -10 2Z");
const tuft = new Path2D("M-8 1.2Q-5 -3 1 -3.6Q6 -4 10 -2.4Q6 -2 4.4 -.8Q7 -.6 9 .8Q5 .6 3 1.4Q4.6 2 5.6 3.4Q0 3.8 -3.4 2.6Q-6 2.4 -8 1.2Z");

const colours: Record<string, Colours> = {
  flamingo: { edge: "#e23b4a", limb: "#a8364f", cloth: "#5a2b48", shed: { shape: plume, fill: "#f4596f", sheen: "#ffb49b" } },
  penguin: { edge: "#ff9526", limb: "#4a5aa2", cloth: "#2b2e5a", shed: { shape: plume, fill: "#515789", sheen: "#ffecd0" } },
  duck: { edge: "#ff8b29", limb: "#855047", cloth: "#2a4160", shed: { shape: plume, fill: "#ffc23a", sheen: "#fff08c" } },
  cat: { edge: "#ffb941", limb: "#6c5a86", cloth: "#372f4a", shed: { shape: tuft, fill: "#6c5a86", sheen: "#d9c2dc" } },
  dog: { edge: "#d8383f", limb: "#9e4d33", cloth: "#49303f", shed: { shape: tuft, fill: "#f59e46", sheen: "#ffe4bf" } },
  bunny: { edge: "#dc3b38", limb: "#3f58c8", cloth: "#1f2566", shed: { shape: tuft, fill: "#fce6cb", sheen: "#ffffff" } },
  bear: { edge: "#ffa733", limb: "#b8542d", cloth: "#454238", shed: { shape: tuft, fill: "#b8542d", sheen: "#ffb24e" } },
  pig: { edge: "#ff6c78", limb: "#5478cf", cloth: "#40427a" },
  frog: { edge: "#8cb93b", limb: "#4f7c30", cloth: "#4b4560" },
  axolotl: { edge: "#78cfb5", limb: "#2f7c8a", cloth: "#2b3a56" },
};

const bristle = (c: Brush, radius: number, from: number, to: number, half: number) => {
  const steps = 12;
  c.beginPath();
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, a = from + (to - from) * t, r = radius - half * Math.sin(Math.PI * t ** 1.6);
    c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  for (let i = steps; i >= 0; i--) {
    const t = i / steps, a = from + (to - from) * t, r = radius + half * Math.sin(Math.PI * t ** 1.6);
    c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  c.fill();
};

type Blade = { inner: number; outer: number; paint: (radius: number, weight: number) => string };

const leg = ({ edge, limb, cloth }: Colours): Blade => ({
  inner: 16,
  outer: 47,
  paint: (r, weight) =>
    r > 42 ? "#fff1cd" : r > 37 ? edge : r > 34 ? "#fff1cd" : weight > 0.86 ? "#1b1226" : weight > 0.7 ? limb : cloth,
});

const club: Blade = {
  inner: 25,
  outer: 49,
  paint: (r, weight) =>
    r > 46 ? "#fff1cd" : r > 36 && r < 39 ? "#f44522" : weight > 0.88 ? "#1b1226" : weight > 0.62 ? "#ffe89b" : weight > 0.3 ? "#f8ac39" : "#a34c30",
};

const drawSweep = (c: Brush, { inner, outer, paint }: Blade, from: number, to: number, keep: number, seed: number) => {
  const random = seeded(seed);
  for (let r = inner; r < outer; r += 0.85) {
    const [chance, start, stop, weight] = [random(), random(), random(), random()];
    if (chance > keep) continue;
    const span = to - from;
    const near = (r - inner) / (outer - inner);
    c.fillStyle = paint(r, weight);
    bristle(c, r, from + span * (start * 0.5 + (1 - near) * 0.3), to - span * stop * 0.1, 0.5 + weight * 0.65);
  }
};

const drawPunch = (c: Brush, { limb }: Colours, reach: number, side: number, keep: number, seed: number) => {
  const random = seeded(seed);
  for (let y = -5; y <= 5; y += 0.8) {
    const [chance, start, stop, weight] = [random(), random(), random(), random()];
    if (chance > keep) continue;
    const head = reach - 5 - stop * 5, tail = 3 + start * 14, half = 0.35 + weight * 0.6;
    c.fillStyle = Math.abs(y) > 4 ? "#1b1226" : weight > 0.6 ? "#fff1cd" : limb;
    c.beginPath();
    c.moveTo(tail, side + y * 1.1);
    c.quadraticCurveTo(head - 8, side + y - half, head, side + y);
    c.quadraticCurveTo(head - 8, side + y + half, tail, side + y * 1.1);
    c.fill();
  }
};

const spikes = [[0, 1], [0.42, 0.52], [0.8, 0.78], [1.35, 0.4], [1.9, 0.62], [2.6, 0.36], [3.3, 0.5], [4.05, 0.4], [4.6, 0.7], [5.15, 0.44], [5.65, 0.86]];
const star = (c: Brush, reach: number, waist: number) => {
  c.beginPath();
  spikes.forEach(([a, length], i) => {
    const next = spikes[(i + 1) % spikes.length][0] + (i === spikes.length - 1 ? Math.PI * 2 : 0);
    c.lineTo(Math.cos(a) * reach * length, Math.sin(a) * reach * length);
    c.lineTo(Math.cos((a + next) / 2) * waist, Math.sin((a + next) / 2) * waist);
  });
  c.closePath();
};

const drawBurst = (c: Brush, age: number, size: number) => {
  c.scale(size, size);
  if (age < 2) {
    c.fillStyle = "#1b1226";
    star(c, 33, 8.4);
    c.fill();
    c.fillStyle = "#ff7a45";
    star(c, 29, 7);
    c.fill();
    c.fillStyle = "#fff8d8";
    star(c, 23, 5);
    c.fill();
    return;
  }
  const far = age < 4 ? 20 : 29, long = age < 4 ? 13 : 6;
  for (const [a, length] of spikes) {
    if (age >= 4 && length < 0.5) continue;
    c.save();
    c.rotate(a);
    c.translate(far * length, 0);
    for (const [colour, w] of [["#1b1226", 2.1], ["#fff1cd", 1.2]] as const) {
      c.fillStyle = colour;
      c.beginPath();
      c.moveTo(-long * 0.5 - w, 0);
      c.quadraticCurveTo(0, -w, long * length + w, 0);
      c.quadraticCurveTo(0, w, -long * 0.5 - w, 0);
      c.fill();
    }
    c.restore();
  }
};

const vane = new Path2D("M-5.5 -.2Q0 -1.8 6 -1.7Q0 -1 -5.5 .3Z");
const drawShed = (c: Brush, { shape, fill, sheen }: Shed, size: number) => {
  c.scale(size / 6.4, size / 6.4);
  c.lineWidth = 1.8;
  c.lineJoin = "round";
  c.strokeStyle = "#1b1226";
  c.stroke(shape);
  c.fillStyle = fill;
  c.fill(shape);
  c.fillStyle = sheen;
  c.fill(vane);
};

const drawDust = (c: Brush, age: number) => {
  const random = seeded(77);
  const grow = out(age / 9);
  for (let i = 0; i < 11; i++) {
    const a = -2.1 + (i / 11) * 3 + random() * 0.3, d = 24 + random() * 9 + grow * (8 + random() * 14), span = (0.26 + random() * 0.2) * (1 - grow * 0.45);
    const thick = (4.6 - grow * 3.6) * (0.6 + random() * 0.7);
    if (random() < grow * 0.35) continue;
    c.fillStyle = "#a9a4d8";
    bristle(c, d, a - span, a + span, thick * 0.5);
  }
};

const scraps = Array.from({ length: 10 }, (_, i) => {
  const random = seeded(311 + i * 97);
  const late = i > 6;
  random();
  return {
    late,
    born: late ? SLAM : FLIGHT - (i % 3 ? 0 : 1),
    angle: -0.42 + (random() - 0.5) * (late ? 5.5 : 2.2),
    far: 20 + random() * (late ? 24 : 54),
    turn: random() * 6.28,
    spin: (random() - 0.5) * 9,
    size: 2.9 + random() * 2.3,
  };
});

const barrel = new Path2D("M-9 -1.6L-6.2 -1L-8 .2L-5.4 .6L-7 1.7Q0 2.6 8 2.7Q10.6 2.4 10.6 0Q10.6 -2.4 8 -2.7Q0 -2.5 -9 -1.6Z");
const barrelShade = new Path2D("M-7 1.7Q0 2.6 8 2.7Q10.6 2.4 10.6 .8Q0 1.4 -5.4 .6Z");
const barrelBand = new Path2D("M-2.6 -2.2L-.4 -2.4V2.3L-2.6 2.1Z");
const splinter = new Path2D("M-5 -.3L-1 -1.1L5 0L0 .9Z");

const splinters = Array.from({ length: 9 }, (_, i) => {
  const random = seeded(907 + i * 131);
  random();
  return {
    barrel: i === 0,
    angle: i === 0 ? -0.75 : -0.5 + (random() - 0.5) * 2.4,
    far: i === 0 ? 74 : 16 + random() * 50,
    turn: random() * 6.28,
    spin: i === 0 ? -9 : (random() - 0.5) * 12,
    size: i === 0 ? 1 : 0.55 + random() * 0.5,
  };
});

const drawSplinter = (c: Brush, whole: boolean) => {
  const shape = whole ? barrel : splinter;
  c.lineWidth = 1.6;
  c.lineJoin = "round";
  c.strokeStyle = "#19152c";
  c.stroke(shape);
  c.fillStyle = "#f8ac39";
  c.fill(shape);
  if (!whole) return;
  c.fillStyle = "#a34c30";
  c.fill(barrelShade);
  c.fillStyle = "#f44522";
  c.fill(barrelBand);
};

const bursts = { jab: { angle: 0, size: 0.6 }, cross: { angle: -0.35, size: 0.82 }, kick: { angle: -0.5, size: 1.25 }, bat: { angle: -0.5, size: 0.95 } };

type Smear = { from: number; to: number; draw: (c: Brush, colours: Colours, age: number) => void };

const smears: Record<NonNullable<Player["strike"]>, Smear[]> = {
  jab: [{ from: 3, to: 6, draw: (c, colours, age) => drawPunch(c, colours, 36, -2.5, [0.95, 0.6, 0.3][age], 58) }],
  cross: [{ from: 4, to: 7, draw: (c, colours, age) => drawPunch(c, colours, 41, 2.5, [0.95, 0.6, 0.3][age], 65) }],
  kick: [
    { from: 3, to: 5, draw: (c, colours) => { c.scale(0.84, 0.84); drawSweep(c, leg(colours), 1.75, 0.3, 0.9, 19); } },
    { from: 5, to: 7, draw: (c, colours) => drawSweep(c, leg(colours), 1.75, 0.08, 0.94, 23) },
    { from: 7, to: 9, draw: (c, colours) => drawSweep(c, leg(colours), 1.2, 0.05, 0.4, 29) },
    { from: 9, to: 13, draw: (c, colours, age) => drawSweep(c, leg(colours), 0.1, -0.82, age < 2 ? 0.92 : 0.42, 37) },
  ],
  bat: [
    { from: 5, to: 6, draw: (c) => { c.scale(0.86, 0.86); drawSweep(c, club, 1.75, 0.8, 0.85, 41); } },
    { from: 6, to: 8, draw: (c) => drawSweep(c, club, 1.7, 0.12, 0.95, 43) },
    { from: 8, to: 11, draw: (c, _, age) => drawSweep(c, club, 0.4, -0.95, [0.9, 0.55, 0.3][age], 47) },
  ],
};

export const drawSwing = (stroke: Stroke, { animal, x, y, strike, swing, heading }: Player) => {
  const smear = strike && smears[strike].find(({ from, to }) => swing >= from && swing < to);
  if (!smear) return;

  stroke(x, y, 56, (c) => {
    c.rotate(heading);
    smear.draw(c, colours[animal], swing - smear.from);
  });
};

export const drawBlow = (stroke: Stroke, { strike, heading, contact, from, at, confirmed }: Blow, now: number, tickRate: number) => {
  const ticks = (since: number) => Math.max(0, ((now - since) * tickRate) / 1000);
  const age = ticks(at);
  const { angle, size } = bursts[strike];
  if (age < 6) {
    stroke(contact.x, contact.y, 64, (c) => {
      c.rotate(heading + angle);
      drawBurst(c, age, size);
    });
  }
  if (confirmed?.broke) {
    const t = out(ticks(confirmed.at) / 18);
    for (const { barrel, angle, far, turn, spin, size } of splinters) {
      const { x, y } = ahead(contact, heading + angle, far * t);
      stroke(x, y, 16, (c) => {
        c.rotate(heading + turn + spin * t);
        c.scale(size, size);
        drawSplinter(c, barrel);
      });
    }
  }
  if (!confirmed || confirmed.to.alive) return;

  const elapsed = ticks(confirmed.at);
  const { to } = confirmed;
  if (elapsed >= SLAM && elapsed < SLAM + 9) {
    stroke(to.x, to.y, 64, (c) => {
      c.rotate(heading);
      drawDust(c, elapsed - SLAM);
    });
  }

  const { shed } = colours[to.animal];
  if (!shed) return;

  for (const { late, born, angle, far, turn, spin, size } of scraps) {
    if (elapsed < born) continue;
    const t = out((elapsed - born) / 26);
    const sway = Math.sin(Math.min(elapsed - born, 26) * 0.32 + turn) * 3 * (1 - t);
    const { x, y } = ahead(late ? to : from, heading + angle, far * t);
    stroke(x, y + sway, 16, (c) => {
      c.rotate(heading + turn + spin * t);
      drawShed(c, shed, size);
    });
  }
};
