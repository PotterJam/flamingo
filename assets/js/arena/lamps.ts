import { inset, wallFixtures } from "./fixtures";
import type { World } from "./protocol";
import { sight } from "./rules";

const moon = { x: -0.6, y: 0.8 };
const bulbs: Record<string, "cold" | "warm"> = { display: "cold", sconce: "warm", globe: "warm", linear: "warm" };

export const createLamps = ({ pieces, floors, decals }: Pick<World, "pieces" | "floors" | "decals">) => {
  const walls = pieces.flatMap((piece, id) =>
    piece.blocks_view !== false && (piece.material === "concrete" || piece.material === "wood") ? [{ piece, id }] : [],
  );

  const sources = decals.flatMap(({ at: [x, y], angle, sprite, light = bulbs[sprite] }) => {
    const radians = angle * Math.PI / 180;
    if (sprite !== "bay-window") return light ? [{ x, y, angle: radians, light, sprite }] : [];

    const c = Math.cos(radians), s = Math.sin(radians);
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
    const radius = window ? 310 : sprite === "display" ? 105 : 165;
    const depth = window ? radius * (moon.y * c - moon.x * s) : radius;
    const drift = window ? (moon.x * c + moon.y * s) * radius / depth : 0;
    const halfWidth = window ? 61 : sprite === "display" ? 50 : 24;
    const spread = window ? 0 : 94 / radius;
    const radial = sprite === "globe" || sprite === "linear" || (sprite === "sconce" && !fixtures);
    const aspect = sprite === "linear" ? 0.48 : 1;
    const intensity = window ? 0.78 : sprite === "display" ? 0.2 : sprite === "linear" ? 0.58 : 0.43;
    const nearby = walls.filter(({ piece: p }) => {
      const dx = (Math.abs(p.c) * p.w + Math.abs(p.s) * p.h) / 2;
      const dy = (Math.abs(p.s) * p.w + Math.abs(p.c) * p.h) / 2;
      return Math.abs(p.y - y) < dy + radius && Math.abs(p.x - x) < dx + radius;
    });

    return {
      x, y, angle, c, s, light, sprite, radius, depth, drift, halfWidth, spread, radial, aspect, intensity,
      nearby, pieces: nearby.map(({ piece }) => piece),
    };
  });

  let previous = new Map<number, number>();

  const update = (broken: Map<number, number>) => {
    let changed = false;
    for (const lamp of lamps) {
      if (!lamp.nearby.some(({ id }) => previous.has(id) !== broken.has(id))) continue;
      lamp.pieces = lamp.nearby.flatMap(({ piece, id }) => broken.has(id) ? [] : [piece]);
      changed = true;
    }
    previous = broken;
    return changed;
  };

  const paint = (spill: CanvasRenderingContext2D) => {
    spill.clearRect(0, 0, spill.canvas.width, spill.canvas.height);
    for (const lamp of lamps) {
      const { x, y, c, s, light, radius, depth, drift, halfWidth, spread } = lamp;
      spill.save();
      spill.globalAlpha = lamp.intensity;
      spill.transform(c, s, -s * lamp.aspect, c * lamp.aspect, x, y);
      const cold = light === "cold";
      const window = lamp.sprite === "bay-window";
      const g = window ? spill.createLinearGradient(0, 0, 0, depth) : spill.createRadialGradient(0, 0, 0, 0, 0, radius);
      g.addColorStop(0, window ? "#91caffcf" : cold ? "#dbffff" : "#ffde89");
      g.addColorStop(0.28, window ? "#669cff9a" : cold ? "#74e5ffbe" : "#ffad5ebe");
      g.addColorStop(0.58, window ? "#526fff56" : cold ? "#438aff69" : "#ff785369");
      g.addColorStop(1, cold ? "#4956d900" : "#ea588000");
      spill.fillStyle = g;
      spill.beginPath();
      if (lamp.radial) {
        const arc = lamp.sprite === "sconce" ? 180 : 360;
        const origin = { x: x - s * mount, y: y + c * mount };
        for (let i = 0; i <= arc; i++) {
          const dx = Math.cos(i * Math.PI / 180), dy = Math.sin(i * Math.PI / 180);
          const v = dy * lamp.aspect;
          const d = Math.min(radius, sight(origin, c * dx - s * v, s * dx + c * v, lamp));
          spill.lineTo(dx * d, dy * d);
        }
      } else {
        const samples = Math.ceil(halfWidth + depth * spread);
        spill.moveTo(-halfWidth, 0);
        for (let i = -samples; i <= samples; i++) {
          const t = i / samples;
          const dx = drift + spread * t;
          const start = halfWidth * t + mount * dx;
          const from = { x: x + c * start - s * mount, y: y + s * start + c * mount };
          const d = Math.min(depth - mount, sight(from, c * dx - s, s * dx + c, lamp));
          spill.lineTo(start + dx * d, mount + d);
        }
        spill.lineTo(halfWidth, 0);
      }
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
      const weight = Math.min(1, power * 2 / lamp.intensity);
      dx = -0.12 * (1 - weight) + (sprite === "bay-window" ? -moon.x : a / 48 + 0.1 * s) * weight;
      dy = -(1 - weight) + (sprite === "bay-window" ? -moon.y : b / 48 - 0.1 * c) * weight;
    }

    const length = Math.hypot(dx, dy) || 1;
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
