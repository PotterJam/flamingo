// What the Spellslingers arena throws up around the action: sparks and clods of land,
// the painted explosion, its ring and smoke, glowing scars, the numbers that pop over
// units, and the shake and zoom punch of an impact. It owns all of them and draws them
// in screen pixels on the arena's canvas; it knows nothing of the game.

import { BOOM_CELL, BOOM_FRAMES, ready } from "./arena_art";

type Floater = { x: number; y: number; text: string; color: string; size: number; life: number; max: number };

type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  color: string;
  size: number;
  chunk?: boolean;
  // A clod's outline, as radii around it, and how often it has hit the ground.
  shape?: number[];
  bounces?: number;
  rot?: number;
};

// The leftovers of a blast: a flash ring that races out, and smoke that drifts with the wind.
type Ring = { x: number; y: number; r: number; born: number; color: string };
type Smoke = { x: number; y: number; r: number; vx: number; vy: number; life: number; max: number };

type Rgb = [number, number, number];

// `cell` is how many pixels a cell of the world is drawn across, `boom` the painted
// explosion sheet once it has loaded, and `solid` whether a cell is land, for clods to
// bounce on.
export function createEffects(
  ctx: CanvasRenderingContext2D,
  env: { cell: () => number; boom: () => HTMLImageElement | null | undefined; solid: (x: number, y: number) => boolean },
) {
  const scale = env.cell;
  const solidAt = env.solid;
  let particles: Particle[] = [];
  let floaters: Floater[] = [];
  let rings: Ring[] = [];
  // Painted explosions playing out, each its size across in screen pixels.
  let booms: { x: number; y: number; size: number; born: number; flip: number }[] = [];
  let smokes: Smoke[] = [];
  // Glowing rims a grand blast leaves behind (in cells), cooling over a few seconds.
  let scars: { x: number; y: number; r: number; born: number }[] = [];
  let shakeUntil = 0;
  let shakePower = 0;

  // A quick zoom punch on impact, decaying back to nothing. It eases up to its size over
  // PUNCH_RISE ms rather than jumping there in one frame, and a second impact while one
  // is still showing only tops it up to the bigger of the two instead of stacking.
  const PUNCH_RISE = 90;
  let punch = { from: 0, to: 0, at: -1e9 };
  const punchAt = (now: number) => {
    const t = Math.max(0, now - punch.at);
    if (t >= PUNCH_RISE) return punch.to * Math.exp(-(t - PUNCH_RISE) / 110);
    const k = t / PUNCH_RISE;
    return punch.from + (punch.to - punch.from) * k * k * (3 - 2 * k);
  };
  const kick = (size: number) => {
    const now = performance.now();
    const level = punchAt(now);
    if (size > level) punch = { from: level, to: size, at: now };
  };

  const burst = (x: number, y: number, color: string, count: number, power: number) => {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = Math.random() * power;
      const max = 400 + Math.random() * 500;
      particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - power * 0.3, life: max, max, color, size: 2 + Math.random() * 3 });
    }
  };


  // Text that pops at (x, y) and drifts up for `life` ms.
  const float = (x: number, y: number, text: string, color: string, size: number, life: number) => {
    floaters.push({ x, y, text, color, size, life, max: life });
  };

  // A flash ring racing out from (x, y) from the moment `born`.
  const ring = (x: number, y: number, r: number, born: number, color: string) => {
    rings.push({ x, y, r, born, color });
  };

  const scar = (x: number, y: number, r: number, born: number) => {
    scars.push({ x, y, r, born });
  };

  const shake = (power: number, ms: number) => {
    shakePower = Math.max(shakePower, power);
    shakeUntil = Math.max(shakeUntil, performance.now() + ms);
  };

  // How far the view is jolted this frame, or null when nothing is shaking it.
  const shakeOffset = (now: number): [number, number] | null => {
    if (now >= shakeUntil) {
      shakePower = 0;
      return null;
    }
    const k = Math.min(1, (shakeUntil - now) / 450);
    const amp = shakePower * k * k * 0.75;
    // Slow enough (4 to 7 shakes a second) that 60 frames a second still show it as
    // a shake rather than the view jumping about.
    return [(Math.sin(now / 42) + Math.sin(now / 29) * 0.6) * amp, (Math.cos(now / 37) + Math.sin(now / 23) * 0.6) * amp];
  };

  // A blast at cell (x, y): the fireball and ring flash out, clods in the colours of
  // the `land` and smoke on the `wind` fly, and the view punches in.
  const blast = (x: number, y: number, radius: number, color: string, land: Rgb[], wind: number) => {
  const s = scale();
  rings.push({ x: x * s, y: y * s, r: (radius + 2) * s * 1.5, born: performance.now(), color });
  booms.push({ x: x * s, y: y * s, size: (radius + 3) * s * 2.6, born: performance.now(), flip: Math.random() < 0.5 ? -1 : 1 });
  kick(Math.min(0.09, 0.015 + radius * 0.006));
  // Clods of the land itself, a cell or two across, thrown out of the hole. They
  // bounce where they come down and lie there a moment, so the ground visibly went somewhere.
  for (let i = 0; i < 6 + radius * 2; i++) {
    const a = -Math.PI * (0.08 + Math.random() * 0.84);
    const v = 70 + Math.random() * (80 + radius * 20);
    const [r, g, b] = land[i % land.length];
    const max = 1800 + Math.random() * 1200;
    const size = s * (i % 3 === 0 ? 1.4 + Math.random() * 1.2 : 0.6 + Math.random() * 0.7);
    const shape = Array.from({ length: 6 }, () => 0.7 + Math.random() * 0.45);
    particles.push({ x: x * s, y: y * s, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: max, max, color: `rgb(${r},${g},${b})`, size, chunk: true, shape, bounces: 0 });
  }
  for (let i = 0; i < 4 + radius; i++) {
    const max = 1600 + Math.random() * 1400;
    smokes.push({
      x: x * s + (Math.random() - 0.5) * radius * s,
      y: y * s - Math.random() * radius * s * 0.6,
      r: 4 + Math.random() * radius * 1.4,
      vx: wind * 4 + (Math.random() - 0.5) * 10,
      vy: -10 - Math.random() * 12,
      life: max,
      max,
    });
  }
  };

  // Glowing rims the biggest blasts leave behind, cooling over a few seconds.
  const drawScars = (t: number, frame: number) => {
    const s = scale();
    for (const scar of scars) {
      const k = 1 - (t - scar.born) / 5000;
      if (k <= 0) continue;
      ctx.strokeStyle = `rgba(251, 146, 60, ${k * 0.9})`;
      ctx.lineWidth = 3 + 3 * k;
      ctx.beginPath();
      ctx.arc(scar.x * s, scar.y * s, scar.r * s, 0, Math.PI * 2);
      ctx.stroke();
      if (frame % 3 === 0 && Math.random() < k) {
        const a = Math.random() * Math.PI * 2;
        burst((scar.x + Math.cos(a) * scar.r) * s, (scar.y + Math.sin(a) * scar.r) * s, "#fb923c", 1, 20);
      }
    }
    scars = scars.filter((scar) => t - scar.born < 5000);
  };

  const drawFloaters = (dt: number) => {
    floaters = floaters.filter((f) => (f.life -= dt) > 0);
    ctx.textAlign = "center";
    for (const f of floaters) {
      const k = 1 - f.life / f.max;
      const pop = k < 0.12 ? 0.6 + (k / 0.12) * 0.6 : 1.2 - Math.min(0.2, (k - 0.12) * 0.5);
      ctx.globalAlpha = Math.min(1, (f.life / f.max) * 2.5);
      ctx.font = `900 ${Math.round(f.size * pop)}px ui-sans-serif, system-ui`;
      const y = f.y - k * 34;
      ctx.lineWidth = 4;
      ctx.strokeStyle = "#111827";
      ctx.strokeText(f.text, f.x, y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, y);
    }
    ctx.globalAlpha = 1;
  };

  // The painted explosion plays through its frames: a flash, the fireball swelling to
  // its peak, then breaking up into smoke that drifts off. The frames are very different
  // drawings 85 ms apart, so each one is mixed into the next on a scratch canvas (added
  // together, weighted, so the blend stays solid where both are) while the cloud keeps
  // swelling: one motion instead of a cut every frame.
  const BOOM_MS = 85;
  let boomMix: HTMLCanvasElement | null = null;
  const drawBooms = (now: number) => {
    booms = booms.filter((b) => now - b.born < BOOM_MS * BOOM_FRAMES);
    const img = env.boom();
    if (!ready(img)) return;
    boomMix ??= Object.assign(document.createElement("canvas"), { width: BOOM_CELL, height: BOOM_CELL });
    const mix = boomMix.getContext("2d")!;
    for (const b of booms) {
      const age = Math.max(0, now - b.born);
      const at = age / BOOM_MS;
      const n = Math.min(BOOM_FRAMES - 1, Math.floor(at));
      const f = n + 1 < BOOM_FRAMES ? at - n : 0;
      const grow = 0.7 + (1 - (1 - Math.min(1, age / (BOOM_MS * 3))) ** 3) * 0.42 + (0.1 * at) / BOOM_FRAMES;
      const size = b.size * grow;
      const fade = at >= 5 ? Math.max(0, 1 - (age - BOOM_MS * 5) / (BOOM_MS * 3)) : 1;
      mix.globalCompositeOperation = "copy";
      mix.globalAlpha = 1 - f;
      mix.drawImage(img, n * BOOM_CELL, 0, BOOM_CELL, BOOM_CELL, 0, 0, BOOM_CELL, BOOM_CELL);
      if (f > 0) {
        mix.globalCompositeOperation = "lighter";
        mix.globalAlpha = f;
        mix.drawImage(img, (n + 1) * BOOM_CELL, 0, BOOM_CELL, BOOM_CELL, 0, 0, BOOM_CELL, BOOM_CELL);
      }
      ctx.save();
      ctx.translate(b.x, b.y - size * 0.12 * (at / BOOM_FRAMES));
      ctx.scale(b.flip, 1);
      ctx.globalAlpha = fade;
      ctx.drawImage(boomMix, -size / 2, -size / 2, size, size);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  };

  const drawRings = (now: number) => {
    rings = rings.filter((ring) => now - ring.born < 320);
    for (const ring of rings) {
      const k = Math.max(0, (now - ring.born) / 320);
      if (k === 0 && now < ring.born) {
        // The frozen beat: a white-hot core where the blast is about to go off.
        ctx.fillStyle = "rgba(255,255,255,0.9)";
        ctx.beginPath();
        ctx.arc(ring.x, ring.y, ring.r * 0.35, 0, Math.PI * 2);
        ctx.fill();
        continue;
      }
      // A fireball that swells and burns out, when the painted explosion isn't loaded.
      if (k < 0.65 && !ready(env.boom())) {
        const f = k / 0.65;
        const fr = ring.r * (0.55 + f * 0.55);
        const g = ctx.createRadialGradient(ring.x, ring.y, 0, ring.x, ring.y, fr);
        g.addColorStop(0, "#fffbeb");
        g.addColorStop(0.3, "#fde047");
        g.addColorStop(0.65, "#f97316");
        g.addColorStop(1, "rgba(234,88,12,0)");
        ctx.globalAlpha = 1 - f * f;
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(ring.x, ring.y, fr, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1 - k;
      ctx.fillStyle = "rgba(255,255,255,0.35)";
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, ring.r * (0.3 + k * 0.7), 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 4 * (1 - k) + 1;
      ctx.stroke();
      ctx.strokeStyle = ring.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, ring.r * (0.2 + k * 0.85), 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  };

  const drawSmoke = (dt: number) => {
    smokes = smokes.filter((m) => (m.life -= dt) > 0);
    for (const m of smokes) {
      const k = 1 - m.life / m.max;
      m.x += m.vx * (dt / 1000);
      m.y += m.vy * (dt / 1000);
      m.vy *= 0.995;
      ctx.globalAlpha = 0.45 * (1 - k) * Math.min(1, k * 8);
      ctx.fillStyle = k < 0.15 ? "#78716c" : "#a8a29e";
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r * (1 + k * 1.8), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  };

  const drawParticles = (dt: number) => {
    particles = particles.filter((p) => (p.life -= dt) > 0);
    const s = scale();
    for (const p of particles) {
      const resting = p.chunk && (p.bounces ?? 0) >= 3;
      if (!resting) {
        p.vy += (p.chunk ? 420 : 220) * (dt / 1000);
        p.x += p.vx * (dt / 1000);
        p.y += p.vy * (dt / 1000);
        // Clods tumble with their sideways speed, so they stop turning as they settle.
        p.rot = (p.rot ?? 0) + (p.vx * dt) / 3000;
      }
      // A clod that comes down on land bounces, loses most of its speed, and settles.
      // Not in its first moments: the hole it flew out of may not be carved yet.
      if (p.chunk && !resting && p.vy > 0 && p.max - p.life > 150) {
        const foot = p.y + p.size * 0.4;
        if (solidAt(Math.floor(p.x / s), Math.floor(foot / s))) {
          p.y -= p.vy * (dt / 1000);
          p.vy = -p.vy * 0.32;
          p.vx *= 0.5;
          p.bounces = Math.abs(p.vy) < 25 ? 3 : (p.bounces ?? 0) + 1;
        }
      }
      // Clods stay solid until their last half second; sparks fade all along.
      ctx.globalAlpha = p.chunk ? Math.min(1, p.life / 500) : Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      if (p.chunk) {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot ?? 0);
        const shape = p.shape ?? [1, 1, 1, 1, 1, 1];
        ctx.beginPath();
        shape.forEach((k, i) => {
          const a = (i / shape.length) * Math.PI * 2;
          ctx.lineTo(Math.cos(a) * k * p.size * 0.5, Math.sin(a) * k * p.size * 0.5);
        });
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = "#1c1917";
        ctx.lineWidth = Math.max(1, p.size * 0.14);
        ctx.stroke();
        ctx.restore();
      } else {
        ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      }
    }
    ctx.globalAlpha = 1;
  };

  return { burst, float, ring, scar, blast, shake, shakeOffset, kick, punchAt, drawScars, drawFloaters, drawBooms, drawRings, drawSmoke, drawParticles };
}
