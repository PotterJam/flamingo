export type Kind =
  | "beam"
  | "spikes"
  | "belt"
  | "pulse"
  | "saw"
  | "spring"
  | "vent"
  | "ice"
  | "glue"
  | "lift"
  | "flamer"
  | "trapdoor"
  | "crumble"
  | "swing"
  | "plate"
  | "tripwire"
  | "panic"
  | "remove"
  | "charge"
  | "catwalk"
  | "ladder"
  | "tube"
  | "fan"
  | "rubber"
  | "laser"
  | "crusher"
  | "weld";
export type Card = { slot: number; kind: Kind; w: number };
export type Rect = { x: number; y: number; w: number; h: number };
export type Look =
  | "platform" | "track" | "girder" | "wall" | "floor" | "ledge" | "roof" | "boat" | "step" | "steel" | "wood" | "bank" | "skip";
export type Platform = Rect & {
  kind: Kind | "base" | "bridge" | "landing" | "ball";
  id?: number;
  owner?: string;
  dir?: number;
  look?: Look;
};
export type LevelId = "station" | "tower" | "canal" | "demolition";
export type Fired = Record<string, number>;
export type World = {
  width: number;
  height: number;
  tick_rate: number;
  id: LevelId;
  size: "small" | "medium" | "large";
  time: number;
  bases: Platform[];
  finish: Rect;
  build: Rect;
  pit: number;
  levers: Rect[];
  train: { y: number; every: number } | null;
  mulcher: { x: number; w: number } | null;
  bridges: { x: number; w: number; a: number; b: number }[];
  landings: { x: number; y: number; w: number; at: number }[];
  balls: { x: number; y: number; length: number; period: number; swing: number }[];
  you: string;
  final: Frame | null;
};
export type Body = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  grounded: boolean;
  surface: Platform["kind"] | null;
  coyote: number;
  buffer: number;
  lock: number;
  boosted: boolean;
};
export type Player = Body & {
  id: string;
  name: string;
  seq: number;
  card: Card | null;
  score: number;
  gain: number;
  coin: boolean;
  kills: number;
  cause: string | null;
  finish: number | null;
  status: "building" | "ready" | "running" | "out" | "clear" | "waiting" | "gone";
};
export type Frame = {
  tick: number;
  players: Player[];
  pieces: Platform[];
  cards: Card[];
  coin: Rect | null;
  phase: "pick" | "build" | "ready" | "run" | "score" | "ended";
  remaining: number;
  round: number;
  goal: number;
  ghost: [number, number][];
  fired: Fired;
  verdict: "easy" | "wipeout" | "solo" | "split" | null;
};
export type Input = { seq: number; x: number; jump: boolean; jump_pressed: boolean };
