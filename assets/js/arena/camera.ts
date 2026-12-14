import type { Player, World } from "./protocol";
import type { Position } from "./rules";

type Bounds = Pick<World, "width" | "height" | "view">;
type Subject = Pick<Player, "id" | "alive" | "x" | "y">;

const DEAD_ZONE = 0.16;
const FULL_PULL = 0.74;

const SPRING_MS = 26;
const LOOK_AHEAD_MS = 76;

const HIT_OFFSET = 6;
const PAN_MS = 1000;

const MAX_PIXELS = 3840 * 2160;

export const renderSize = (width: number, height: number, pixelRatio: number) => {
  const scale = Math.min(pixelRatio, Math.sqrt(MAX_PIXELS / (width * height)));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
};

export const viewport = (world: Bounds, aspect: number) => {
  const area = world.view.width * world.view.height;
  const height = Math.min(Math.sqrt(area / aspect), world.height, world.width / aspect);

  return {
    width: 2 * Math.round((height * aspect) / 2),
    height: 2 * Math.round(height / 2),
  };
};

const axis = () => {
  let previous = 0;
  let speed = 0;
  let centre = 0;
  let velocity = 0;

  return (player: number, lead: number, dt: number) => {
    const delta = player - previous;
    previous = player;

    if (!dt) {
      speed = 0;
      velocity = 0;
      centre = player + lead;

      return centre;
    }

    speed += (delta / dt - speed) * (1 - Math.exp(-dt / 90));
    const target = player + lead + speed * LOOK_AHEAD_MS;

    const error = centre - target;
    const change = velocity + error / SPRING_MS;
    const decay = Math.exp(-dt / SPRING_MS);

    centre = target + (error + change * dt) * decay;
    velocity = (velocity - (change * dt) / SPRING_MS) * decay;

    return centre;
  };
};

export const createCamera = () => {
  const horizontal = axis();
  const vertical = axis();

  let centre: Position | null = null;
  let target: string | undefined;
  let scale = 1;
  let last: number | null = null;
  let impact = { x: 0, y: 0, at: 0 };

  const hit = (angle: number, at: number) => {
    impact = { x: Math.cos(angle) * HIT_OFFSET, y: Math.sin(angle) * HIT_OFFSET, at };
  };

  const follow = (
    world: Bounds,
    view: World["view"],
    player: Position,
    mouse: Position | null,
    now: number,
    peek: boolean,
  ) => {
    const elapsed = last === null ? 0 : now - last;
    const dt = mouse && elapsed < 250 ? elapsed : 0;
    last = now;

    const dx = mouse ? mouse.x - view.width / 2 : 0;
    const dy = mouse ? mouse.y - view.height / 2 : 0;
    const distance = Math.hypot(dx, dy);

    const span = Math.min(view.width, view.height);
    const t = Math.max(0, Math.min(1, (distance / span - DEAD_ZONE) / (FULL_PULL - DEAD_ZONE)));
    const lead = span * (peek ? 0.26 : 0.12) * t * t * (3 - 2 * t);
    const pull = distance ? lead / distance : 0;

    const recoil = mouse ? Math.exp(-Math.max(0, now - impact.at) / 38) : 0;
    const x = horizontal(player.x, dx * pull, dt) + impact.x * recoil - view.width / 2;
    const y = vertical(player.y, dy * pull, dt) + impact.y * recoil - view.height / 2;

    return {
      x: Math.round(Math.max(0, Math.min(x, world.width - view.width))),
      y: Math.round(Math.max(0, Math.min(y, world.height - view.height))),
    };
  };

  const watch = (id: string) => {
    target = id;
  };

  const spectate = <T extends Subject>(
    world: Bounds,
    view: World["view"],
    player: Position,
    others: T[],
    controls: { move: Position | null; wheel: number; selected?: string },
    now: number,
  ) => {
    const dt = centre && last !== null ? Math.min(100, now - last) : 0;
    last = now;

    let subject: T | undefined;
    if (!controls.move) {
      subject = others.find((p) => p.id === (controls.selected ?? target) && p.alive) ?? others.find((p) => p.alive);
      if (subject) {
        target = subject.id;
        centre = { x: subject.x, y: subject.y };
      }
    }

    centre ??= {
      x: Math.max(view.width / 2, Math.min(player.x, world.width - view.width / 2)),
      y: Math.max(view.height / 2, Math.min(player.y, world.height - view.height / 2)),
    };

    const limit = Math.min(world.width / view.width, world.height / view.height);
    scale = Math.max(0.5, Math.min(limit, scale * Math.exp(controls.wheel / 600)));
    const width = 2 * Math.round(view.width * scale / 2);
    const height = 2 * Math.round(view.height * scale / 2);

    const move = controls.move ?? { x: 0, y: 0 };
    const step = (dt * Math.min(width, height)) / (PAN_MS * Math.max(1, Math.hypot(move.x, move.y)));
    centre.x = Math.max(width / 2, Math.min(centre.x + move.x * step, world.width - width / 2));
    centre.y = Math.max(height / 2, Math.min(centre.y + move.y * step, world.height - height / 2));

    const offset = { width, height, x: Math.round(centre.x - width / 2), y: Math.round(centre.y - height / 2) };
    return { offset, subject };
  };

  return { follow, hit, watch, spectate, listener: () => centre };
};
