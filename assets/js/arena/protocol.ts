export type World = {
  width: number;
  height: number;
  radius: number;
  speed: number;
  tick_rate: number;
  reload: number;
  you: string;
};
export type Player = {
  id: string;
  x: number;
  y: number;
  aim: number;
  seq: number;
  alive: boolean;
};
export type Shot = {
  shooter: string;
  hit: string | null;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
};
export type Frame = { tick: number; players: Player[]; shots: Shot[] };
export type Input = {
  seq: number;
  x: number;
  y: number;
  aim: number;
  fire: boolean;
  view_tick: number;
};
