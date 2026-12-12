export type World = {
  width: number;
  height: number;
  view: { width: number; height: number };
  radius: number;
  speed: number;
  tick_rate: number;
  pistol: { magazine: number; cooldown: number; reload: number; damage: number; knockback: number };
  max_health: number;
  vision: { eyes: number; reach: number; sense: number };
  cell: number;
  walls: string[];
  you: string;
};
export type Player = {
  id: string;
  animal: string;
  x: number;
  y: number;
  aim: number;
  seq: number;
  alive: boolean;
  health: number;
} & Gun;
export type Gun = { ammo: number; cooldown: number; reloading: number };
export type Shot = {
  shooter: string;
  hit: string | null;
  damage: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
};
export type Frame = {
  tick: number;
  round: number;
  wins: Record<string, number>;
  phase: "playing" | "round_over" | "ended";
  winner: string | null;
  players: Player[];
  shots: Shot[];
};
export type Input = {
  seq: number;
  x: number;
  y: number;
  aim: number;
  fire: boolean;
  reload: boolean;
  view_tick: number;
};
