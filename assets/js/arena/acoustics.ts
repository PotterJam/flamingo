import type { Piece, World } from "./protocol";
import { distance, type Position } from "./rules";

const NEAR = 90;
const PAN = 0.6;

const timber = { strike: ["chip"], break: ["wood"] } as const;
const computerDesk = { strike: ["chip"], break: ["wood", "snap"] } as const;

type Cue = keyof typeof cues;
type Profile = Partial<Record<"strike" | "break", readonly Cue[]>>;

const profiles: Record<Piece["material"], Profile> = {
  glass: { break: ["glass"] }, wood: timber, concrete: {},
  desk: timber, studio: computerDesk, hotdesk: timber, workstation: computerDesk,
  copier: { strike: ["plastic"], break: ["snap", "rattle", "paper"] },
  espresso: { strike: ["tap"], break: ["metal", "rattle"] },
  chair: { break: ["snap", "rattle"] },
  sofa: { strike: ["soft"], break: ["tear"] },
  plant: { break: ["pot"] },
};

export const cues = {
  glass: { gain: 0.5, range: 360 },
  pot: { gain: 0.44, range: 270 },
  chip: { gain: 0.32, range: 240 },
  wood: { gain: 0.5, range: 360 },
  plastic: { gain: 0.36, range: 240 },
  snap: { gain: 0.48, range: 300 },
  rattle: { gain: 0.21, range: 210 },
  paper: { gain: 0.24, range: 180 },
  tap: { gain: 0.32, range: 270 },
  metal: { gain: 0.5, range: 360 },
  soft: { gain: 0.26, range: 180 },
  tear: { gain: 0.43, range: 270 },
  pistol: { gain: 0.45, range: 720 },
};

const barriers: Partial<Record<Piece["material"], { gain: number; cutoff: number }>> = {
  concrete: { gain: 0.18, cutoff: 750 },
  wood: { gain: 0.38, cutoff: 1450 },
  glass: { gain: 0.68, cutoff: 3800 },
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
    if (distance(listener, dx, dy, piece) >= 1) continue;
    transmission = barrier.gain;
    cutoff = barrier.cutoff;
  }

  const falloff = ((range - reach) / (range - NEAR)) ** 2;
  return { clip, gain: gain * transmission * falloff, pan: PAN * dx / reach, cutoff };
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
