// The server's rules the arena runs ahead of it: where a thrown spell will fly, for the
// aiming arc, and where a held walk steps next, so a flamingo moves the moment a key
// goes down. The server stays the authority (`Physics.fly`, `Units.step`); anything
// these get wrong is corrected by its next snapshot. Nothing here touches the canvas.

import type { Point } from "./spell_timeline";

// The engine's numbers, as each snapshot carries them (`physics` in `Spellslingers.view`).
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
  // A dropping flamingo beats its wings for `ms` every `every` ms from `first`, braking.
  flap?: { first: number; every: number; ms: number };
};

// The board a rule is asked about: its size, sea and wind, and which cells are land.
export type World = {
  width: number;
  height: number;
  water_level: number;
  wind: number;
  physics: Physics;
  solid: (x: number, y: number) => boolean;
};

// A unit standing with its feet in cell (x, y).
export type Body = { x: number; y: number; kind?: string };

// `Units.hit_parts`: {half width, bottom, top} in cells above the feet.
const FLAMINGO_PARTS = [[0.9, -0.2, 2.6], [1.7, 2.6, 5.2], [1.3, 5.2, 8.1]];
const OTHER_PARTS = [[1.6, -0.2, 2.4]];

// Whether a point is on the unit as drawn (`Units.distance_to` of 0).
function onUnit(unit: Body, px: number, py: number) {
  const dx = Math.abs(px - unit.x - 0.5);
  const up = unit.y + 1 - py;
  const parts = unit.kind === "wizard" ? FLAMINGO_PARTS : OTHER_PARTS;
  return parts.some(([half, bottom, top]) => dx <= half && up >= bottom && up <= top);
}

// The points a spell thrown by `caster` at `angle` degrees and `power` flies through, a
// point a step for up to `steps` steps, stopping short of whatever it would strike: the
// map's sides, the sea, land, or one of `units` (the living ones), the caster only once
// the spell is clear of them. This is the server's flight step (`Physics.fly`): wind and
// gravity change the velocity, then it moves, in sub-steps so thin walls and flamingos
// stop the arc where they stop the shot.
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

// Whether a wizard, 3 cells tall, has no room to stand with its feet in (x, y)
// (`Units.blocked?`). The map's sides count as walls.
export function blocked(world: World, x: number, y: number) {
  return x < 0 || x >= world.width || world.solid(x, y) || world.solid(x, y - 1) || world.solid(x, y - 2);
}

// Where one step sideways takes a wizard (`Units.step`): it climbs up to max_climb cells
// (6 in flight), then, on foot, walks down to the ground. Null when the way is too steep.
// More than a climb's height down is a drop: the step stops at the edge (`drop`), and the
// fall is the server's to play.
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
