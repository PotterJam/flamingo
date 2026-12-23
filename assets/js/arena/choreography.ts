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
import type { Player, World } from "./protocol";

type Grip = [x: number, y: number, angle: number];
type Kick = [x: number, y: number, angle: number, length: number];
type Recoil = { start: number; ticks: number[]; grips: Kick[] };
type Fall = { start: number; ticks: number[]; grips: Grip[] };
type Gun = { start: number; hold: number; recoil: Recoil | null };
type Dive = { start: number; poses: number[]; grips: number[] };

export type Moves = { stride: number | null; guns: Record<Player["weapon"], Gun>; fall: Fall; dive: Dive | null };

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

export const celWidth = (animal: string, frame: number) => {
  if (frame < 36) return 48;

  const { stride, guns } = choreography(animal);
  if (stride !== null && frame >= stride && frame < stride + 12) return 64;
  if (!guns.pistol.recoil || frame < guns.pistol.recoil.start) return 96;
  return frame < guns.shotgun.start ? 48 : 56;
};
