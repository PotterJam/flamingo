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
  | "remove"
  | "charge";
export type Card = { slot: number; kind: Kind; w: number };
export type Rect = { x: number; y: number; w: number; h: number };
export type Platform = Rect & { kind: Kind | "base" };
export type World = {
  width: number;
  height: number;
  tick_rate: number;
  bases: Platform[];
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
  rounds: number;
  ghost: [number, number][];
  verdict: "easy" | "wipeout" | "solo" | "split" | null;
};
export type Input = { seq: number; x: number; jump: boolean; jump_pressed: boolean };
