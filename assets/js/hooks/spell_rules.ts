import type { Point } from "./spell_timeline";

export type Physics = {
  dt: number;
  gravity: number;
  max_speed: number;
  wind_accel: number;
  playback_speed: number;
  place_range: number;
  grand_intro_ms?: number;
  intro_step_ms?: number;
  max_climb?: number;
  egg_radius?: number;
  flap?: { first: number; every: number; ms: number };
};

export type World = {
  width: number;
  height: number;
  water_level: number;
  wind: number;
  physics: Physics;
  solid: (x: number, y: number) => boolean;
};

export type Body = { x: number; y: number; kind?: string };

// `Units.hit_parts`: {half width, bottom, top} in cells above the feet.
const FLAMINGO_PARTS = [[0.9, -0.2, 2.6], [1.7, 2.6, 5.2], [1.3, 5.2, 8.1]];
const OTHER_PARTS = [[1.6, -0.2, 2.4]];

function onUnit(unit: Body, px: number, py: number) {
  const dx = Math.abs(px - unit.x - 0.5);
  const up = unit.y + 1 - py;
  const parts = unit.kind === "wizard" ? FLAMINGO_PARTS : OTHER_PARTS;
  return parts.some(([half, bottom, top]) => dx <= half && up >= bottom && up <= top);
}

export function flightPreview(
  world: World,
  units: Body[],
  caster: Body,
  spell: { speed: number; wind: number; gravity: number },
  angle: number,
  power: number,
  steps: number,
) {
  const p = world.physics;
  const speed = (p.max_speed * spell.speed * Math.max(power, 5)) / 100;
  const rad = (angle * Math.PI) / 180;
  const ax = world.wind * p.wind_accel * spell.wind;
  const ay = p.gravity * spell.gravity;
  let vx = Math.cos(rad) * speed;
  let vy = -Math.sin(rad) * speed;
  let x = caster.x + 0.5;
  let y = caster.y - 2;
  let near: Body | null = caster;
  const points: Point[] = [];
  for (let i = 0; i < steps; i++) {
    vx += ax * p.dt;
    vy += ay * p.dt;
    const n = Math.max(1, Math.ceil((Math.hypot(vx, vy) * p.dt) / 0.5));
    for (let j = 1; j <= n; j++) {
      const px = x + (vx * p.dt * j) / n;
      const py = y + (vy * p.dt * j) / n;
      if (near && !onUnit(near, px, py)) near = null;
      if (px < 0 || px >= world.width || py >= world.water_level || world.solid(Math.floor(px), Math.floor(py))) return points;
      if (units.some((u) => u !== near && onUnit(u, px, py))) return points;
    }
    x += vx * p.dt;
    y += vy * p.dt;
    points.push([x, y]);
  }
  return points;
}

export function blocked(world: World, x: number, y: number) {
  return x < 0 || x >= world.width || world.solid(x, y) || world.solid(x, y - 1) || world.solid(x, y - 2);
}

export function predictStep(world: World, from: { x: number; y: number }, dir: number, floating: boolean) {
  const x = from.x + dir;
  const maxClimb = world.physics.max_climb ?? 2;
  const climb = floating ? 6 : maxClimb;
  let y: number | null = null;
  for (let c = 0; c <= climb; c++) {
    if (!blocked(world, x, from.y - c)) {
      y = from.y - c;
      break;
    }
  }
  if (y === null) return null;
  const top: number = y;
  if (!floating) while (y + 1 < world.height && y < world.water_level && !world.solid(x, y + 1)) y++;
  if (y - top > maxClimb) return { x, y: top, drop: true };
  return { x, y };
}
