import { inset, wallFixtures } from "./fixtures";
import type { World } from "./protocol";
import { sight } from "./rules";

const moon = { x: -0.6, y: 0.8 };
const bulbs: Record<string, "cold" | "warm"> = { display: "cold", sconce: "warm", globe: "warm", linear: "warm" };
const grottoBulbs: typeof bulbs = {
  ...bulbs, hearth: "warm", dresser: "warm", garland: "warm", striplight: "cold", linear: "cold",
  "post-lantern": "warm",
};

type Bulb = { radius: number; aspect: number; intensity: number };
const standard: Record<string, Bulb> = {
  linear: { radius: 165, aspect: 0.48, intensity: 0.58 },
  display: { radius: 105, aspect: 1, intensity: 0.2 },
  "bay-window": { radius: 310, aspect: 1, intensity: 0.78 },
};
const twilight: Record<string, Bulb> = {
  globe: { radius: 145, aspect: 1, intensity: 0.78 },
  linear: { radius: 226, aspect: 0.56, intensity: 0.79 },
  sconce: { radius: 132, aspect: 1, intensity: 0.74 },
  display: { radius: 126, aspect: 1, intensity: 0.56 },
  "bay-window": { radius: 410, aspect: 1, intensity: 0.89 },
};
const grottoLights: Record<string, Bulb> = {
  ...standard,
  "post-lantern": { radius: 224, aspect: 1, intensity: 0.64 },
  hearth: { radius: 208, aspect: 1, intensity: 0.83 },
  dresser: { radius: 132, aspect: 1, intensity: 0.72 },
  sconce: { radius: 126, aspect: 1, intensity: 0.76 },
  garland: { radius: 144, aspect: 0.64, intensity: 0.58 },
  globe: { radius: 119, aspect: 1, intensity: 0.75 },
  striplight: { radius: 170, aspect: 0.75, intensity: 0.59 },
  linear: { radius: 226, aspect: 0.6, intensity: 0.82 },
};

const moonlight = ["#91caffcf", "#669cff9a", "#526fff56", "#4956d900"];
const firelight = ["#ff601c70", "#ff851ce8", "#ff391380", "#eb163800"];
const daylight = {
  cold: ["#dbffff", "#74e5ffbe", "#438aff69", "#4956d900"],
  warm: ["#ffde89", "#ffad5ebe", "#ff785369", "#ea588000"],
};
const dusk = {
  cold: ["#b0f6ff", "#58d6ffd0", "#437bff85", "#4956d900"],
  warm: ["#ffce75", "#ff9043e0", "#ff563986", "#ea588000"],
};
const winter = {
  cold: ["#abfaff", "#49d5ffd6", "#346aff92", "#3227c400"],
  warm: ["#ffca5c", "#ff8229ed", "#ff472496", "#dc194b00"],
};

type LightMap = Pick<World, "pieces" | "floors" | "decals"> & { level?: string };

export const createLamps = ({ pieces, floors, decals, level }: LightMap) => {
  const grotto = level === "santas_grotto";
  const tower = level === "twilight_tower";
  const palette = grotto ? winter : tower ? dusk : daylight;
  const profiles = grotto ? grottoLights : tower ? twilight : standard;
  const walls = pieces.flatMap((piece, id) =>
    piece.blocks_view !== false && (piece.material === "concrete" || piece.material === "wood") ? [{ piece, id }] : [],
  );

  const defaults = grotto ? grottoBulbs : bulbs;
  const sources = decals.flatMap(({ at: [x, y], angle, sprite, light = defaults[sprite] }) => {
    const radians = angle * Math.PI / 180;
    const c = Math.cos(radians), s = Math.sin(radians);
    if (sprite === "dresser") {
      x += 32 * c + 12 * s;
      y += 32 * s - 12 * c;
    }
    if (sprite !== "bay-window") return light ? [{ x, y, angle: radians, light, sprite }] : [];

    if (moon.y * c - moon.x * s < 0.3) return [];
    const exterior = pieces.some(p => p.inward &&
      (p.c * c + p.s * s) * p.inward > 0.999 && Math.abs((p.x - x) * s - (p.y - y) * c) < 1 &&
      Math.abs((p.x - x) * c + (p.y - y) * s) <= p.w / 2);
    if (!exterior) return [];

    return [{
      x: x - s * 16, y: y + c * 16,
      angle: radians, light: "cold" as const, sprite,
    }];
  });

  const fixtures = sources.length === 0;
  const mount = fixtures ? inset + 0.01 : 0.01;
  const positions = fixtures ? wallFixtures({ pieces, floors }).map(p => ({ ...p, sprite: "sconce" })) : sources;
  positions.sort((a, b) => Number(b.sprite === "bay-window") - Number(a.sprite === "bay-window"));

  const lamps = positions.map(({ x, y, angle, light, sprite }) => {
    const c = Math.cos(angle), s = Math.sin(angle);
    const window = sprite === "bay-window";
    const { radius, aspect, intensity } = profiles[sprite] ?? { radius: 165, aspect: 1, intensity: 0.43 };
    const depth = window ? radius * (moon.y * c - moon.x * s) : radius;
    const drift = window ? (moon.x * c + moon.y * s) * radius / depth : 0;
    const halfWidth = window ? 61 : sprite === "display" ? 50 : 24;
    const spread = window ? 0 : 94 / radius;
    const overhead = sprite === "globe" || sprite === "linear";
    const radial = overhead || (sprite === "sconce" && !fixtures) ||
      ["hearth", "dresser", "garland", "striplight", "post-lantern"].includes(sprite);
    const nearby = walls.filter(({ piece: p }) => {
      const dx = (Math.abs(p.c) * p.w + Math.abs(p.s) * p.h) / 2;
      const dy = (Math.abs(p.s) * p.w + Math.abs(p.c) * p.h) / 2;
      return Math.abs(p.y - y) < dy + radius && Math.abs(p.x - x) < dx + radius;
    });

    const reach = radius + (window ? halfWidth + 12 : 0);
    return {
      reach, outline: [] as number[],
      x, y, angle, c, s, light, sprite, radius, depth, drift, halfWidth, spread, overhead, radial, aspect, intensity,
      nearby, pieces: nearby.map(({ piece }) => piece),
    };
  });

  let previous = new Map<number, number>();

  const trace = (lamp: typeof lamps[number]) => {
    const { x, y, c, s, radius, depth, drift, halfWidth, spread, aspect } = lamp;
    const points: number[] = [];
    if (lamp.radial) {
      const arc = lamp.sprite === "sconce" ? 180 : 360;
      const origin = { x: x - s * mount, y: y + c * mount };
      for (let i = 0; i <= arc; i++) {
        const dx = Math.cos(i * Math.PI / 180), dy = Math.sin(i * Math.PI / 180);
        const v = dy * aspect;
        const d = Math.min(radius, sight(origin, c * dx - s * v, s * dx + c * v, lamp));
        points.push(dx * d, dy * d);
      }
    } else {
      const samples = Math.ceil(halfWidth + depth * spread);
      points.push(-halfWidth, 0);
      for (let i = -samples; i <= samples; i++) {
        const t = i / samples;
        const dx = drift + spread * t;
        const start = halfWidth * t + mount * dx;
        const from = { x: x + c * start - s * mount, y: y + s * start + c * mount };
        const d = Math.min(depth - mount, sight(from, c * dx - s, s * dx + c, lamp));
        points.push(start + dx * d, mount + d);
      }
      points.push(halfWidth, 0);
    }
    return points;
  };

  for (const lamp of lamps) lamp.outline = trace(lamp);

  const update = (broken: Map<number, number>) => {
    let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
    for (const lamp of lamps) {
      if (!lamp.nearby.some(({ id }) => previous.has(id) !== broken.has(id))) continue;
      lamp.pieces = lamp.nearby.flatMap(({ piece, id }) => broken.has(id) ? [] : [piece]);
      const before = lamp.outline;
      const after = trace(lamp);
      lamp.outline = after;
      const { c, s, aspect, x, y } = lamp;
      for (let i = 0; i < after.length; i += 2) {
        if (before[i] === after[i] && before[i + 1] === after[i + 1]) continue;
        for (const points of [before, after]) {
          for (const index of [i - 2, i, i + 2]) {
            const j = (index + points.length) % points.length;
            const u = points[j], v = points[j + 1] * aspect;
            const px = x + c * u - s * v, py = y + s * u + c * v;
            left = Math.min(left, px);
            right = Math.max(right, px);
            top = Math.min(top, py);
            bottom = Math.max(bottom, py);
          }
        }
      }
    }
    previous = broken;
    if (left <= right) return { left, top, right, bottom };
  };

  const paint = (spill: CanvasRenderingContext2D, area: DOMRect) => {
    for (const lamp of lamps) {
      const { x, y, c, s, light, radius, depth, halfWidth } = lamp;
      if (x + lamp.reach < area.left || x - lamp.reach > area.right || y + lamp.reach < area.top || y - lamp.reach > area.bottom) continue;
      spill.save();
      spill.globalAlpha = lamp.intensity;
      spill.transform(c, s, -s * lamp.aspect, c * lamp.aspect, x, y);
      const window = lamp.sprite === "bay-window";
      const g = window ? spill.createLinearGradient(0, 0, 0, depth) : spill.createRadialGradient(0, 0, 0, 0, 0, radius);
      const colours = window ? moonlight : lamp.sprite === "hearth" ? firelight : palette[light];
      colours.forEach((colour, i) => g.addColorStop([0, 0.28, 0.58, 1][i], colour));
      spill.fillStyle = g;
      spill.beginPath();
      const points = lamp.outline;
      for (let i = 0; i < points.length; i += 2) spill.lineTo(points[i], points[i + 1]);
      if (window) {
        spill.clip();
        spill.clearRect(-radius - halfWidth, 0, 2 * (radius + halfWidth), depth);
        spill.fillRect(-radius - halfWidth, 0, 2 * (radius + halfWidth), depth);
      } else {
        spill.fill();
      }
      spill.restore();
    }
  };

  const at = (x: number, y: number) => {
    let dx = -0.12, dy = -1, strength = 0;
    let overhead = false;
    for (const lamp of lamps) {
      const { c, s, radius, depth, drift, spread, halfWidth, sprite } = lamp;
      const a = lamp.x - x, b = lamp.y - y;
      if (Math.abs(a) > radius + halfWidth || Math.abs(b) > radius + halfWidth) continue;

      const v = c * b - s * a, u = c * a + s * b;
      let power = lamp.intensity * (1 - Math.hypot(u, v / lamp.aspect) / radius);
      if (lamp.radial) {
        if (power <= strength || (sprite === "sconce" && v > 0)) continue;
        const origin = { x: lamp.x - s * mount, y: lamp.y + c * mount };
        if (sight(origin, x - origin.x, y - origin.y, lamp) < 1) continue;
      } else {
        if (v > 0 || v < -depth) continue;
        const offset = u - drift * v;
        const width = halfWidth - v * spread;
        if (Math.abs(offset) >= width + 12) continue;
        if (sprite === "bay-window") power = lamp.intensity * (1 + v / depth);
        power *= Math.min(1, (width + 12 - Math.abs(offset)) / 24);
        if (power <= strength) continue;

        const slope = drift - offset * spread / width;
        const rx = c * slope - s, ry = s * slope + c;
        const from = { x: x + (v + mount) * rx, y: y + (v + mount) * ry };
        if (sight(from, rx, ry, lamp) < -v - mount) continue;
      }

      strength = power;
      overhead = lamp.overhead;
      const weight = Math.min(1, power * 2 / lamp.intensity);
      const bias = overhead ? 0 : 0.1;
      dx = -0.12 * (1 - weight) + (sprite === "bay-window" ? -moon.x : a / 48 + bias * s) * weight;
      dy = -(1 - weight) + (sprite === "bay-window" ? -moon.y : b / 48 - bias * c) * weight;
    }

    const length = Math.max(overhead ? 1 : 0, Math.hypot(dx, dy)) || 1;
    return {
      x: dx / length,
      y: dy / length,
      strength,
      elevation: 0.483 + strength * 0.86,
      level: Math.min(1, 0.312 + strength),
    };
  };

  return { lamps, fixtures, paint, at, update };
};
