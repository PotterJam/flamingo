import { axolotl } from "./moves/axolotl";
import { bear } from "./moves/bear";
import { bunny } from "./moves/bunny";
import { cat } from "./moves/cat";
import { dog } from "./moves/dog";
import { duck } from "./moves/duck";
import { flamingo } from "./moves/flamingo";
import { frog } from "./moves/frog";
import { penguin } from "./moves/penguin";
import { pig } from "./moves/pig";
import type { Firearm, Player, Strike, World } from "./protocol";

type Grip = [x: number, y: number, angle: number];
export type Kick = [x: number, y: number, angle: number, length: number];
type Recoil = { start: number; ticks: number[]; grips: Kick[] };
type Fall = { start: number; ticks: number[]; grips: Grip[] };
type Gun = { start: number; hold: number; recoil: Recoil | null };
type Dive = { start: number; poses: number[]; grips: number[] };

type Melee = { start: number; guard: number };
type Bat = { start: number; grips: Kick[]; guard: number; grip: Kick };

export type Moves = { stride: number | null; guns: Record<Firearm, Gun>; fall: Fall; dive: Dive | null; melee?: Melee; bat?: Bat };

const sprawl: Fall = {
  start: 38,
  ticks: [2, 2, 2, 2, 12, 2, 2, 2, 2, 2],
  grips: [0.32, 0.71, 1, 0.96, 1, 0.945, 0.8, 0.56, 0.3, 0.06].map((lean) => [-11 * lean, 18 - lean, -1.17 * lean]),
};

const either = { start: 0, hold: 18, recoil: null };

const others: Moves = { stride: null, guns: { pistol: either, shotgun: either }, fall: sprawl, dive: null };

const moves: Record<string, Moves> = { axolotl, bear, bunny, cat, dog, duck, flamingo, frog, penguin, pig };

export const choreography = (animal: string) => moves[animal] ?? others;

export const recoilPose = ({ start, ticks, grips }: Recoil, wounds: number, elapsed: number) => {
  let left = elapsed;
  const beat = ticks.findIndex((held) => (left -= held) < 0);
  if (beat < 0) return;

  const pose = wounds * ticks.length + beat;
  return { frame: start + pose, grip: grips[pose] };
};

export const fallPose = ({ ticks }: Fall, stun: number) => {
  let left = Math.round((1 - stun) * ticks.reduce((sum, held) => sum + held));
  return ticks.findIndex((held) => (left -= held) < 0);
};

export const divePose = (
  animal: string,
  world: Pick<World, "dash" | Player["weapon"]>,
  { dash, weapon, cooldown }: Pick<Player, "dash" | "weapon" | "cooldown">,
) => {
  const { dive } = choreography(animal);
  const { ticks, recharge } = world.dash;
  const elapsed = ticks + recharge - dash;
  if (!dive || !dash || elapsed >= dive.poses.length) return;

  const firedSince = cooldown > 0 && world[weapon].cooldown - cooldown <= elapsed - ticks;
  if (firedSince) return;

  const pose = dive.poses[elapsed];
  const recovery = (elapsed - ticks + 1) / (dive.poses.length - ticks + 1);
  return { frame: dive.start + pose, grip: dive.grips[pose], lean: 1 - Math.max(0, recovery) };
};

const cels = [
  "jabCoil", "jabHit", "crossCoil", "crossHit", "crossThrough",
  "spinLoad", "spinChamber", "kickOpen", "kickHit", "kickThrough", "crane",
  "snapped", "rattled", "whipped", "reeling", "folded",
  "launched", "corkscrew", "slammed", "bounce", "heap",
] as const;
type Timeline = [tick: number, cel: (typeof cels)[number]][];

const strikes: Record<Exclude<Strike, "bat">, Timeline> = {
  jab: [[0, "jabCoil"], [3, "jabHit"]],
  cross: [[0, "crossCoil"], [4, "crossHit"], [6, "crossThrough"]],
  kick: [[0, "spinLoad"], [2, "spinChamber"], [3, "kickOpen"], [5, "kickHit"], [9, "kickThrough"], [13, "crane"]],
};

const reactions: Record<Strike, { end: number; timeline: Timeline }> = {
  jab: { end: 12, timeline: [[0, "snapped"], [4, "rattled"]] },
  cross: { end: 20, timeline: [[0, "whipped"], [5, "reeling"]] },
  kick: { end: 24, timeline: [[0, "folded"], [8, "reeling"]] },
  bat: { end: 24, timeline: [[0, "folded"], [8, "reeling"]] },
};

export const FLIGHT = 6;
export const SLAM = 13;
const knockout: { end: number; timeline: Timeline } = {
  end: 22,
  timeline: [[0, "folded"], [FLIGHT, "launched"], [FLIGHT + 3, "corkscrew"], [SLAM, "slammed"], [SLAM + 3, "bounce"], [SLAM + 6, "heap"]],
};

const celAt = (animal: string, timeline: Timeline, elapsed: number) => {
  const { melee } = choreography(animal);
  return melee && melee.start + cels.indexOf(timeline.findLast(([tick]) => tick <= elapsed)![1]);
};

export const strikePose = (animal: string, { fists }: Pick<World, "fists">, { strike, swing }: Pick<Player, "strike" | "swing">) => {
  if (!strike || strike === "bat" || (strike !== "kick" && swing >= fists.moves[strike].length)) return;
  return celAt(animal, strikes[strike], swing);
};

const batBeats = [0, 3, 5, 6, 8, 11];

export const batPose = (animal: string, { strike, swing }: Pick<Player, "strike" | "swing">) => {
  const { bat } = choreography(animal);
  if (!bat || strike !== "bat") return;
  const pose = batBeats.findLastIndex((tick) => tick <= swing);
  return { frame: bat.start + pose, grip: bat.grips[pose] };
};

export const reactionPose = (animal: string, strike: Strike, fatal: boolean, elapsed: number) => {
  const { end, timeline } = fatal ? knockout : reactions[strike];
  return elapsed < end ? celAt(animal, timeline, elapsed) : undefined;
};

export const fallenPose = (animal: string, death: Player["death"]) =>
  death === "melee" ? celAt(animal, knockout.timeline, knockout.end) : death === "blast" ? 37 : 36;

export const celWidth = (animal: string, frame: number) => {
  if (frame < 36) return 48;

  const { stride, guns, melee, bat } = choreography(animal);
  if (bat && frame >= bat.start) return frame < bat.guard ? 96 : 56;
  if (melee && frame >= melee.start) return frame < melee.guard ? 96 : 56;
  if (stride !== null && frame >= stride && frame < stride + 12) return 64;
  if (!guns.pistol.recoil || frame < guns.pistol.recoil.start) return 96;
  return frame < guns.shotgun.start ? 48 : 56;
};
