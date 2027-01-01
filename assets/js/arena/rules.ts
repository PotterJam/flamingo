import type { Firearm, Gun, Input, Piece, Player, World } from "./protocol";
import { drop, lunge, melee, planted, swing } from "./strikes";

export type Position = { x: number; y: number };

const clamp = (value: number, low: number, high: number) => Math.min(Math.max(value, low), high);

const FAR = 1e9;

export const settle = (at: Position, { pieces, radius }: Pick<World, "pieces" | "radius">) => {
  for (const p of pieces) {
    const x = (at.x - p.x) * p.c + (at.y - p.y) * p.s;
    const y = (at.y - p.y) * p.c - (at.x - p.x) * p.s;
    const dx = x - clamp(x, -p.w / 2, p.w / 2);
    const dy = y - clamp(y, -p.h / 2, p.h / 2);
    const d2 = dx * dx + dy * dy;
    if (d2 > 0 && d2 < radius * radius) {
      const k = radius / Math.sqrt(d2) - 1;
      at = { x: at.x + (dx * p.c - dy * p.s) * k, y: at.y + (dx * p.s + dy * p.c) * k };
    }
  }
  return at;
};

export const move = (at: Position, input: Position, world: World, pace = 1): Position => {
  if (input.x === 0 && input.y === 0) return at;
  const step = pace * world.speed / world.tick_rate / Math.sqrt(input.x * input.x + input.y * input.y);
  return settle({ x: at.x + input.x * step, y: at.y + input.y * step }, world);
};

export type Body = Position & Pick<Player, "dash" | "heading" | "strike" | "swing" | "queued" | "weapon">;

export const dashing = (body: Pick<Player, "dash">, world: Pick<World, "dash">) => body.dash > world.dash.recharge;

export const advance = (body: Body, input: Input, world: World): Body => {
  const { ticks, recharge, boost } = world.dash;
  const starts = input.dash && !body.dash;
  const travel = input.x || input.y ? Math.atan2(input.y, input.x) : input.aim;
  const heading = starts ? travel : body.heading;
  const dash = starts ? ticks + recharge : Math.max(0, body.dash - 1);
  const active = dashing({ dash }, world);

  body = { ...body, dash, heading };
  if (melee(body)) {
    body = active ? drop(body) : swing(body, input, world);
    if (planted(body, input, world)) return lunge(body, world);
  }

  const stride = active ? { x: Math.cos(heading), y: Math.sin(heading) } : input;
  const pace = active && body.weapon === "bat" ? world.bat.dash : 1;
  let { x, y }: Position = body;
  for (let i = 0; i < (active ? boost : 1); i++) ({ x, y } = move({ x, y }, stride, world, pace));

  return { ...body, x, y };
};

export const distance = (from: Position, dx: number, dy: number, p: Piece, padding = 0, normal?: Position) => {
  const x = (from.x - p.x) * p.c + (from.y - p.y) * p.s;
  const y = (from.y - p.y) * p.c - (from.x - p.x) * p.s;
  const u = dx * p.c + dy * p.s;
  const v = dy * p.c - dx * p.s;
  const w = p.w / 2 + padding;
  const h = p.h / 2 + padding;
  if ((!u && Math.abs(x) > w) || (!v && Math.abs(y) > h)) return FAR;
  const a = u ? (-w - x) / u : -FAR;
  const b = u ? (w - x) / u : FAR;
  const c = v ? (-h - y) / v : -FAR;
  const d = v ? (h - y) / v : FAR;
  const horizontal = Math.min(a, b);
  const vertical = Math.min(c, d);
  const enter = Math.max(horizontal, vertical);
  if (normal) {
    if (enter < 0) return FAR;
    normal.x = horizontal > vertical ? p.c : -p.s;
    normal.y = horizontal > vertical ? p.s : p.c;
  }
  const reach = Math.max(0, enter);
  return reach <= Math.min(Math.max(a, b), Math.max(c, d)) ? reach : FAR;
};

export const sight = (from: Position, dx: number, dy: number, world: Pick<World, "pieces">, exposed?: Set<Piece>) => {
  let nearest = FAR;
  let hit: Piece | undefined;
  for (const p of world.pieces) {
    if (p.material === "glass") continue;
    const reach = distance(from, dx, dy, p);
    if (reach < nearest) {
      nearest = reach;
      hit = p;
    }
  }
  if (hit?.sprite) exposed?.add(hit);
  return nearest;
};

export type Trigger = "fired" | "reloading" | "dry" | null;

export const trigger = (held: Gun, input: Input, world: World): { gun: Gun; event: Trigger } => {
  const gun: Gun =
    world.practice && input.reload ? { ...held, weapon: world.practice, ammo: world[world.practice].magazine, reloading: 0 } : held;
  const { weapon } = gun;
  if (weapon === "fists" || input.toss) return { gun: { weapon: "fists", ammo: 0, cooldown: 0, reloading: 0 }, event: null };
  if (weapon === "bat") return { gun: { ...gun, cooldown: 0 }, event: null };

  const { magazine, reload } = world.pistol;
  const reloads = weapon === "pistol" && world.magazines === "infinite";
  const cooldown = Math.max(gun.cooldown - 1, 0);
  const reloading = Math.max(gun.reloading - 1, 0);
  const ammo = gun.reloading === 1 ? magazine : gun.ammo;
  const next = { weapon, ammo, cooldown, reloading };

  if (reloading > 0) return { gun: next, event: input.fire ? "dry" : null };
  if (input.fire && cooldown === 0 && ammo > 0) {
    const left = ammo - 1;
    return {
      gun: { weapon, ammo: left, cooldown: world[weapon].cooldown, reloading: reloads && left === 0 ? reload : 0 },
      event: "fired",
    };
  }
  if (reloads && input.reload && ammo < magazine) return { gun: { ...next, reloading: reload }, event: "reloading" };
  return { gun: next, event: input.fire && cooldown === 0 ? "dry" : null };
};

export const shoot = (from: Position, aim: number, targets: Player[], world: World, weapon: Firearm, seq: number) => {
  const { spread, range, variation } = world[weapon];
  const seed = Math.imul(seq, 0x9e3779b9);
  const sample = Math.imul(seed ^ (seed >>> 16), 0x85ebca6b) >>> 0;
  const centre = aim + (sample / 0x80000000 - 1) * variation;

  return spread.map((offset) => {
    const jitter = Math.abs(offset) > Math.PI / 36 ? Math.sin(seq + offset * 100) * 0.035 : 0;
    const path = ray(from, centre + offset + jitter, targets, world, range);
    return { ...path, flash: offset === 0 ? weapon : null };
  });
};

const ray = (from: Position, aim: number, targets: Player[], world: World, range: number) => {
  const dx = Math.cos(aim);
  const dy = Math.sin(aim);
  let wall = range;
  let solid: Piece | null = null;
  const panes: { piece: Piece; t: number }[] = [];
  for (const piece of world.pieces) {
    const t = distance(from, dx, dy, piece);
    if (t >= wall) continue;
    if (piece.material === "glass") {
      if (piece.hits) panes.push({ piece, t });
    } else {
      wall = t;
      solid = piece;
    }
  }
  const hits = targets.flatMap((target) => {
    const ox = target.x - from.x;
    const oy = target.y - from.y;
    const t = ox * dx + oy * dy;
    const crosses = t > 0 && t < wall && ox * ox + oy * oy - t * t <= world.hit_radius ** 2;
    return crosses ? [{ target, t }] : [];
  });
  const nearest = hits.sort((a, b) => a.t - b.t)[0];
  const length = nearest?.t ?? wall;
  const impacts = panes.filter(({ t }) => t <= length).map(({ piece }) => piece);
  if (!nearest && solid?.hits) impacts.push(solid);
  return { aim, expired: length === range, hit: nearest?.target ?? null, to: { x: from.x + dx * length, y: from.y + dy * length }, impacts };
};
