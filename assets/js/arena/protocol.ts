export type Piece = {
  x: number; y: number; w: number; h: number; c: number; s: number;
  sprite?: string;
  material: "glass" | "wood" | "concrete" | "basin" | "toilet" | "desk" | "workstation" | "chair" | "sofa" | "copier"
    | "coffee-table" | "chess-table" | "lunch-table" | "bookcase" | "drafting-table" | "coffee-station" | "conference-hub"
    | "aquarium"
    | "plant" | "espresso" | "studio" | "hotdesk" | "bistro" | "beanbag" | "pouf" | "banquette" | "terrace-seat";
  hits: number | null;
  blocks_view?: boolean;
  inward?: 1 | -1;
};
export type Level = {
  level: string;
  width: number;
  height: number;
  floors: { texture: string; points: [number, number][] }[];
  decals: { sprite: string; at: [number, number]; angle: number; size: [number, number]; light?: "warm" | "cold" }[];
  pieces: Piece[];
};
export type Strike = "jab" | "cross" | "kick" | "bat";
type Move = { contact: number; length: number; link: number; next: Strike; lunge: number[]; area: { from: number; to: number; width: number; angles: number[] }; spacing: number; fist: number };
type Weapon = { magazine: number; cooldown: number; damage: number; range: number; variation: number; spread: number[] };

export type World = Level & {
  view: { width: number; height: number };
  radius: number;
  hit_radius: number;
  speed: number;
  tick_rate: number;
  pistol: Weapon & { reload: number; knockback: number };
  shotgun: Weapon;
  bat: { magazine: number; cooldown: number; dash: number };
  fists: { magazine: number; cooldown: number; moves: Record<Strike, Move>; nearest: number; slide: number };
  toss: { step: number; flight: number; radius: number; hit_radius: number; rebound: number; clearance: number };
  grenade: {
    speed: number; momentum: number; flight: number; air: number; bounce: number;
    body: number; slide: number; fuse: number; rest: number;
  };
  dash: { ticks: number; recharge: number; boost: number };
  max_health: number;
  vision: { eyes: number; reach: number; sense: number };
  you: string;
  practice?: "shotgun" | "bat" | null;
  magazines?: 1 | "infinite";
};
export type Player = {
  id: string;
  animal: string;
  x: number;
  y: number;
  aim: number;
  seq: number;
  alive: boolean;
  death: "shot" | "blast" | "melee" | null;
  grenades: number;
  stun: number;
  dash: number;
  heading: number;
  strike: Strike | null;
  swing: number;
  queued: boolean;
  pose?: number;
  health: number;
} & Gun;
export type Firearm = "pistol" | "shotgun";
export type Held = Firearm | "bat";
export type Gun = { weapon: Held | "fists"; ammo: number; cooldown: number; reloading: number };
export type Shot = {
  shooter: string;
  strike?: Strike;
  broke?: boolean;
  seq?: number;
  flash?: Firearm | null;
  expired?: boolean;
  hit: string | null;
  lethal: boolean;
  damage: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
};
export type Pickup = { x: number; y: number } & (
  | { kind: "grenade" | "medkit" }
  | { kind: Held; ammo?: number; flight?: number; owner?: string; seq?: number }
);
export type Grenade = {
  shooter: string;
  seq: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  bounced: boolean;
  fuse: number;
};
export type Frame = {
  broken: [id: number, direction: number][];
  damage: Record<number, number>;
  tick: number;
  round: number;
  wins: Record<string, number>;
  phase: "loading" | "countdown" | "playing" | "impact" | "round_over" | "ended";
  countdown: number | null;
  winner: string | null;
  players: Player[];
  pickups: Pickup[];
  collected: { player: string; kind: Pickup["kind"]; x: number; y: number }[];
  pings: { player: string; x: number; y: number }[];
  grenades: Grenade[];
  blasts: { x: number; y: number; hits: Shot[]; pieces: number[] }[];
  shots: Shot[];
};
export type Input = {
  seq: number;
  x: number;
  y: number;
  aim: number;
  fire: boolean;
  throw: boolean;
  toss: boolean;
  dash: boolean;
  reload: boolean;
  weapon: Gun["weapon"];
  view_tick: number;
};
