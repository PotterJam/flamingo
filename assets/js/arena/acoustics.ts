import type { Piece, World } from "./protocol";
import { distance, type Position } from "./rules";
import { surface } from "./fixtures";
import type { Contact } from "./stride";

const NEAR = 90;
const PAN = 0.6;

const timber = { strike: ["chip"], break: ["wood"] } as const;
const computerDesk = { strike: ["chip"], break: ["wood", "snap"] } as const;
const upholstery = { strike: ["soft"], break: ["tear"] } as const;
const porcelain = { strike: ["knock"], break: ["porcelain"] } as const;
const crockery = { strike: ["chip"], break: ["wood", "dishes"] } as const;
const paperGoods = { strike: ["chip"], break: ["wood", "paper"] } as const;
const machinery = { strike: ["tap"], break: ["metal", "rattle"] } as const;

type Cue = keyof typeof cues;
type Profile = Partial<Record<"strike" | "break", readonly Cue[]>>;

const profiles: Record<Piece["material"], Profile> = {
  glass: { break: ["glass"] }, wood: timber, concrete: {},
  basin: porcelain, toilet: porcelain,
  "coffee-table": crockery, "lunch-table": crockery,
  "coffee-station": paperGoods, bookcase: paperGoods, "drafting-table": paperGoods,
  "chess-table": { strike: ["chip"], break: ["wood", "clack"] },
  "conference-hub": computerDesk, studio: computerDesk, hotdesk: timber, workstation: computerDesk,
  desk: computerDesk,
  copier: { strike: ["plastic"], break: ["snap", "rattle", "paper"] },
  espresso: machinery, conveyor: machinery, wrapper: machinery, press: machinery,
  cars: machinery, bears: machinery, planes: machinery, toolbox: machinery,
  plans: paperGoods, pallet: paperGoods,
  wrapping: { strike: ["tap"], break: ["tear", "wood"] },
  rack: { strike: ["tap"], break: ["metal", "paper"] },
  tack: { strike: ["chip"], break: ["snap", "rattle"] },
  hay: { strike: ["soft"], break: ["tear", "paper"] },
  bales: { strike: ["soft"], break: ["tear", "paper"] },
  baking: crockery,
  fir: { strike: ["soft"], break: ["snap", "glass"] },
  snowman: { strike: ["soft"], break: ["soft"] },
  "wicker-reindeer": { strike: ["chip"], break: ["snap", "glass"] },
  orchard: { strike: ["soft"], break: ["snap", "wood"] },
  beehive: timber,
  gifts: { strike: ["soft"], break: ["tear", "paper"] },
  bed: { strike: ["soft"], break: ["wood", "tear"] },
  feast: crockery,
  toys: { strike: ["chip"], break: ["wood", "rattle"] },
  sleigh: { strike: ["tap"], break: ["wood", "metal"] },
  "record-player": { strike: ["chip"], break: ["wood", "clack"] },
  aquarium: { strike: ["knock"], break: ["glass"] },
  "show-jump": { strike: ["clack"], break: ["wood", "clack"] },
  console: { strike: ["tap"], break: ["wood", "metal", "rattle"] },
  fuel: machinery,
  boosters: { strike: ["tap"], break: ["wood", "paper"] },
  winch: machinery,
  beacons: { strike: ["chip"], break: ["wood", "glass"] },
  chair: { break: ["snap", "rattle"] },
  "terrace-seat": upholstery,
  sofa: upholstery, banquette: upholstery, beanbag: upholstery, pouf: upholstery, bistro: computerDesk,
  plant: { break: ["pot"] },
};

const step = { gain: 0.48, range: 560 };
const take = { gain: 0.5, range: 480 };

export const cues = {
  "step-carpet0": step, "step-carpet1": step,
  "step-hard0": step, "step-hard1": step,
  "step-boards0": step, "step-boards1": step,
  "step-frost0": step, "step-frost1": step,
  "step-mud0": step, "step-mud1": step,
  "step-grass0": step, "step-grass1": step,
  paper: { gain: 0.32, range: 300 },
  soft: { gain: 0.22, range: 300 },
  rattle: { gain: 0.32, range: 360 },
  clack: { gain: 0.3, range: 360 },
  chip: { gain: 0.24, range: 420 },
  plastic: { gain: 0.4, range: 420 },
  knock: { gain: 0.34, range: 480 },
  tap: { gain: 0.5, range: 480 },
  tear: { gain: 0.36, range: 480 },

  snap: { gain: 0.64, range: 600 },
  dishes: { gain: 0.36, range: 600 },
  pot: { gain: 0.6, range: 660 },
  wood: { gain: 0.4, range: 780 },
  metal: { gain: 0.8, range: 780 },
  porcelain: { gain: 0.5, range: 840 },
  glass: { gain: 0.95, range: 1200 },

  "take-grenade": take, "take-medkit": take, "take-shotgun": take,
  toss: { gain: 0.35, range: 360 },
  smack: { gain: 0.8, range: 780 },
  bounce: { gain: 0.36, range: 780 },
  pistol: { gain: 0.6, range: 1800 },
  shotgun: { gain: 0.85, range: 2400 },
  blast: { gain: 1.05, range: 3600 },
};

const barriers: Partial<Record<Piece["material"], { gain: number; cutoff: number }>> = {
  concrete: { gain: 0.42, cutoff: 2200 },
  wood: { gain: 0.62, cutoff: 3500 },
  glass: { gain: 0.82, cutoff: 6000 },
};

export const spatial = (world: Pick<World, "pieces">, listener: Position, source: Position, clip: Cue) => {
  const { range, gain } = cues[clip];
  const dx = source.x - listener.x;
  const dy = source.y - listener.y;
  const reach = Math.max(NEAR, Math.hypot(dx, dy));
  if (reach >= range) return;

  let transmission = 1;
  let cutoff = 0;
  for (const piece of world.pieces) {
    const barrier = barriers[piece.material];
    if (!barrier || piece === source || barrier.gain >= transmission) continue;
    if (piece.material !== "glass" && piece.blocks_view === false) continue;
    if (distance(listener, dx, dy, piece) >= 1) continue;
    transmission = barrier.gain;
    cutoff = barrier.cutoff;
  }

  const remaining = (range - reach) / (range - NEAR);
  const falloff = cues[clip] === step ? remaining ** 2 : remaining;
  return { clip, gain: gain * transmission * falloff, pan: PAN * dx / reach, cutoff };
};

export const footstep = (
  world: Pick<World, "pieces" | "floors">,
  listener: Position,
  source: Position,
  { foot, pace }: Contact,
  viewer = listener,
) => {
  const floor = surface(world.floors, source.x, source.y);
  const carpet = floor === "carpet" || floor === "lagoon" || floor === "oat";
  const boards = floor === "oak" || floor === "barn" || floor === "cedar";
  const ground = floor === "mud" || floor === "grass" ? floor : "hard";
  const tread = carpet ? "carpet" : boards ? "boards" : floor === "steel" ? "frost" : ground;
  const mix = spatial(world, listener, source, `step-${tread}${foot}`);
  if (!mix) return;

  mix.gain *= (viewer === source ? 0.5 : 1) * (carpet ? 0.8 : 1) * (0.3 + 0.7 * pace);
  return mix;
};

export const environment = (world: Pick<World, "pieces">, listener: Position, struck: Piece[], shattered: Piece[]) => {
  type Mix = NonNullable<ReturnType<typeof spatial>>;
  const loudest = new Map<Cue, Mix>();

  const add = (piece: Piece, event: "strike" | "break") => {
    for (const clip of profiles[piece.material][event] ?? []) {
      const mix = spatial(world, listener, piece, clip);
      if (mix && mix.gain > (loudest.get(clip)?.gain ?? 0)) loudest.set(clip, mix);
    }
  };

  for (const piece of struck) add(piece, "strike");
  for (const piece of shattered) add(piece, "break");
  return loudest.values();
};
