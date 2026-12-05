export type World = {
  width: number;
  height: number;
  radius: number;
  speed: number;
  tick_rate: number;
  you: string;
};
export type Player = { id: string; x: number; y: number; aim: number; seq: number };
export type Frame = { tick: number; players: Player[] };
export type Input = { seq: number; x: number; y: number; aim: number };
