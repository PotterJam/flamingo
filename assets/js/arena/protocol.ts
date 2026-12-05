export type World = { width: number; height: number; radius: number; you: string };
export type Player = { id: string; x: number; y: number; aim: number };
export type Frame = { tick: number; players: Player[] };
export type Input = { x: number; y: number; aim: number };
