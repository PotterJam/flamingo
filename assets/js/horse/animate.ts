import type { Player, World } from "./protocol";
import type { Sounds } from "./sound";

type Mote = { x: number; y: number; vx: number; vy: number; r: number; age: number; life: number; fill: string; fall: number };
export type Pose = {
  x: number;
  y: number;
  vy: number;
  grounded: boolean;
  status: Player["status"];
  s: number;
  ds: number;
  face: number;
  stride: number;
  blink: boolean;
  sliding: boolean;
  landing: number;
  death: number;
  tumble: number;
  hitX: number;
  hitY: number;
  trail: [number, number][];
};

const clamp = (n: number, low: number, high: number) => Math.max(low, Math.min(n, high));

export const animator = (sounds: Sounds) => {
  const poses = new Map<string, Pose>();
  let motes: Mote[] = [];
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let shake = 0;
  let last = performance.now();
  let clock = 0;

  const burst = (x: number, y: number, n: number, speed: number, fill: string, fall: number, life: number, r: number) => {
    for (let i = 0; i < n; i++) {
      const angle = Math.random() * Math.PI * 2;
      const v = speed * (0.4 + Math.random() * 0.6);
      motes.push({ x, y, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v - speed * 0.3, r: r * (0.6 + Math.random() * 0.6), age: 0, life: life * (0.7 + Math.random() * 0.6), fill, fall });
    }
  };

  const dust = (x: number, y: number, n: number, spread: number) => {
    for (let i = 0; i < n; i++) {
      const side = i % 2 ? 1 : -1;
      motes.push({ x: x + side * 6, y, vx: side * spread * (0.5 + Math.random()), vy: -20 - Math.random() * 30, r: 2.5 + Math.random() * 2.5, age: 0, life: 0.28 + Math.random() * 0.15, fill: "#fff7e2", fall: 0 });
    }
  };

  const update = (players: Player[], you: string, world: World) => {
    const now = performance.now();
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    clock += dt;
    shake = Math.max(0, shake - dt);
    for (const [i, p] of players.entries()) {
      let a = poses.get(p.id);
      const feet = p.y + 32;
      const warped = !!a && p.status === "running" && Math.hypot(a.x - p.x, a.y - p.y) > 96;
      if (warped) sounds.play("tube", { gain: p.id === you ? 0.8 : 0.35, pan: ((p.x + 12) / 480 - 1) * 0.7 });
      if (!a || (p.status !== "out" && Math.hypot(a.x - p.x, a.y - p.y) > 96)) {
        a = {
          x: p.x, y: p.y, vy: p.vy, grounded: p.grounded, status: p.status,
          hitX: p.x, hitY: p.y, tumble: 0,
          s: 1, ds: 0, face: 1, stride: 0, trail: [], blink: false, sliding: false, landing: 0, death: 1,
        };
        poses.set(p.id, a);
      }
      a.death += dt;
      a.landing -= dt;
      a.blink = (clock + i) % 3.2 < 0.09;
      const own = p.id === you;
      const pan = ((2 * (p.x + 12)) / world.width - 1) * 0.7;
      const gain = own ? 1 : 0.35;
      if (a.status === "running" && p.status === "out") {
        a.death = reduced.matches ? 1 : -0.04;
        a.hitX = p.x;
        a.hitY = Math.min(world.pit - 38, p.y);
        if (own && !reduced.matches && p.cause !== "time") shake = 0.14;
        sounds.death(p.cause, own, pan);
      }
      if (a.status === "out" && a.y < world.pit && p.y >= world.pit) sounds.play("land", { gain, pan });
      if (a.status !== "clear" && p.status === "clear") {
        burst(p.x + 12, p.y, 16, 220, "#ffbf26", 300, 0.7, 3);
        sounds.play("finish", { gain: own ? 0.8 : 0.4, pan });
      }
      if (p.status === "running" || (p.cause && !reduced.matches)) {
        if (!a.grounded && p.grounded) {
          const impact = clamp(a.vy / 24, 0.25, 1);
          a.landing = 0.04 + 0.045 * impact;
          a.s = 1 - 0.29 * impact;
          a.ds = 0;
          dust(p.x + 12, feet, 4 + Math.round(impact * 4), 60 + impact * 60);
          sounds.play("land", { gain: gain * (0.3 + 0.7 * impact), pan });
          if (p.surface === "belt" || p.surface === "ice" || p.surface === "glue") sounds.play(p.surface, { gain: gain * 0.6, pan });
        } else if (p.vy < a.vy - 12 && p.vy < 0) {
          a.s = p.vy <= -30 ? 1.35 : 1.23;
          a.ds = 0;
          if (a.grounded || p.vy <= -30) dust(p.x + 12, feet, 4, 50);
          const lift =
            p.vy <= -30 ? "spring" : p.lock > 0 ? "kick" : p.vy === -18 ? "vent" : !a.grounded && a.vy >= 6 ? "rubber" : "jump";
          sounds.play(lift, { gain: gain * 0.7, pan });
        }
      }
      const moved = p.x - a.x;
      if (p.cause && !p.grounded && p.y < world.pit && !reduced.matches && a.death > 0) {
        a.tumble += Math.hypot(moved, p.y - a.y) / 40;
      } else {
        a.tumble = 0;
      }
      a.sliding = !p.grounded && p.vy === 4 && p.vx !== 0 && moved === 0;
      sounds.slide(p.id, a.sliding && p.status === "running", gain * 0.5, pan);
      if (p.vx) a.face = Math.sign(p.vx) * (a.sliding ? -1 : 1);
      if (p.grounded) a.stride = p.vx ? a.stride + Math.abs(moved) : 0;
      if (p.status === "running" && (Math.abs(p.vx) >= 10 || Math.abs(p.vy) >= 18)) a.trail.unshift([p.x, p.y]);
      else a.trail.pop();
      a.trail.length = Math.min(a.trail.length, 5);
      const air = p.grounded ? 0 : clamp(Math.abs(p.vy) / 24, 0, 1) * 0.12;
      const breathe = p.grounded && !p.vx && !p.cause ? Math.sin(clock * 4 + i) * 0.025 : 0;
      for (let remaining = dt; remaining > 0; remaining -= 1 / 120) {
        const step = Math.min(remaining, 1 / 120);
        a.ds += ((1 + air + breathe - a.s) * 900 - a.ds * 22) * step;
        a.s += a.ds * step;
      }
      Object.assign(a, { x: p.x, y: p.y, vy: p.vy, grounded: p.grounded, status: p.status });
    }
    for (const m of motes) {
      m.age += dt;
      m.vy += m.fall * dt;
      m.vx *= 1 - dt * 3;
      m.x += m.vx * dt;
      m.y += m.vy * dt;
    }
    motes = motes.filter((m) => m.age < m.life);
  };

  const paint = (c: CanvasRenderingContext2D) => {
    for (const m of motes) {
      c.globalAlpha = 1 - m.age / m.life;
      c.fillStyle = m.fill;
      c.beginPath();
      c.arc(m.x, m.y, m.r * (m.fall ? 1 : 1 + m.age * 3), 0, Math.PI * 2);
      c.fill();
    }
    c.globalAlpha = 1;
  };

  const offset = () => [shake * 18 * Math.cos(shake * 90), shake * 32 * Math.sin(shake * 120)];

  return { update, paint, offset, pose: (id: string) => poses.get(id) };
};

export type Animator = ReturnType<typeof animator>;
