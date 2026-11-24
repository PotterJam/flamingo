// Draws a Spellslingers flamingo and keeps its animation: which frame of the sheet its
// pose shows, the squash-and-stretch spring, the blend between frames, the wing and head
// easing toward the aim, and the turn through edge-on. The arena says where each
// flamingo is and what it is doing; nothing here reads the game.

import { RIG, WINGTIP, WIZARD, WIZARD_H, WIZARD_W, poseRig, ready, rigTip, wizardSheet } from "./arena_art";
import type { Point } from "./spell_timeline";

// A flamingo's pose comes from what it is doing; the sheet is painted facing right.
export type Pose = "idle" | "crouch" | "walk" | "aim" | "cast" | "jump" | "drop" | "land" | "hurt" | "tumble" | "win" | "fly" | "spawn" | "greet";

// How tall the sheet's cell is drawn, in cells; a standing flamingo fills about 0.9 of it.
export const SHEET_TALL = 8.8;

// A flamingo with its feet in cell (x, y), fractions and all.
type Body = { id: string; x: number; y: number; dead: boolean };

// What a pose needs to know of the flamingo's moment.
export type Doing = {
  // Its player's colour.
  color: string;
  // How far it has walked, in cells, which drives its stride so the feet never skate.
  walked: number;
  // Where it aims, in degrees above its facing (negative is down).
  aimLift: number;
  // The throw it is charging: its power from 0 to 1 and the spell's colour.
  charging: { power: number; tint: string } | null;
  // The cast it has just thrown: ms since it left the wing, and its flight.
  cast: { elapsed: number; path?: Point[] } | null;
  // The move it is part way along: how many steps in, and ms since it began.
  move: { kind: string; path: Point[]; local: number; since: number } | null;
  // How long ago its wings began to beat while it drops, or null between beats.
  beating: number | null;
  // Whether, just dropped in, it is still looking out at everyone.
  fronting: boolean;
  // How long ago it was last hurt, in ms.
  hurtFor: number;
};

// `cell` is how many pixels a cell of the world is drawn across, `sheet` the flamingo
// sprite sheet once it has loaded, and `burst` throws sparks (the feathers it sheds).
export function createFlamingos(
  ctx: CanvasRenderingContext2D,
  env: {
    cell: () => number;
    sheet: () => HTMLImageElement | null | undefined;
    burst: (x: number, y: number, color: string, count: number, power: number) => void;
  },
) {
  // Each flamingo's animation: its pose and since when, a squash-and-stretch spring (sq
  // above 0 stretches it tall, below 0 squashes it wide), an eased tilt, and the frame it
  // showed last, which fades out over the new one so poses blend instead of snapping.
  // A rigged frame (see RIG) is drawn into `shot` with its wing and head eased toward
  // the aim, and `from` keeps the last one to fade out. `face` eases between -1 and 1
  // so turning around swings the flamingo through edge-on instead of flipping it.
  type Anim = {
    pose: Pose;
    since: number;
    sq: number;
    v: number;
    tilt: number;
    frame: number;
    prev: number;
    swapAt: number;
    wing: number;
    head: number;
    face: number;
    shot: HTMLCanvasElement | null;
    from: HTMLCanvasElement | null;
  };
  const anims = new Map<string, Anim>();
  const animOf = (id: string) => {
    let a = anims.get(id);
    // Long since settled, so a flamingo first seen standing doesn't shift its feet.
    if (!a) anims.set(id, (a = { pose: "idle", since: -1e9, sq: 0, v: 0, tilt: 0, frame: WIZARD.idle, prev: WIZARD.idle, swapAt: -1e9, wing: 0, head: 0, face: 0, shot: null, from: null }));
    return a;
  };
  // The kick each pose gives the spring as it starts: a stretch on take-off and on a
  // throw, a squash on landing and on being hit. It rings out with a little overshoot.
  const POP: Partial<Record<Pose, number>> = { jump: 2.6, land: -3.6, hurt: -2.4, cast: 2, crouch: -1.6, aim: 0.7, walk: 0.5, idle: -0.6, fly: 1.6, win: 1.6, tumble: 1.2, spawn: 1.4, greet: 0.8 };
  const BLEND_MS = 90;

  const draw = (unit: Body, t: number, facing: number, pose: Pose, doing: Doing, tick: { frame: number; dt: number }) => {
    const s = env.cell();
    const { frame, dt: frameDt } = tick;
    const cx = (unit.x + 0.5) * s;
    const feet = (unit.y + 1) * s;
    const { color } = doing;

    if (unit.dead) {
      // A gravestone where the flamingo fell.
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#111827";
      ctx.fillStyle = "#a8a29e";
      ctx.beginPath();
      ctx.roundRect(cx - 8, feet - 20, 16, 20, [8, 8, 1, 1]);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#57534e";
      ctx.fillRect(cx - 1.2, feet - 16, 2.4, 10);
      ctx.fillRect(cx - 4.5, feet - 13, 9, 2.4);
      ctx.fillStyle = color;
      ctx.fillRect(cx - 8, feet - 3, 16, 3);
      return;
    }

    const img = env.sheet();
    if (!ready(img)) return;
    const sheet = wizardSheet(img, color);
    const h = SHEET_TALL * s;
    const w = (h * WIZARD_W) / WIZARD_H;
    const a = animOf(unit.id);
    if (a.pose !== pose) {
      a.v += POP[pose] ?? 0;
      a.pose = pose;
      a.since = t;
    }
    const since = t - a.since;
    let frameAt: number = WIZARD.idle;
    // Squash added on top of the spring, a lift off the ground, a spin, and a shake.
    let squash = 0;
    let lift = 0;
    let spin = 0;
    let jitter = 0;
    let tilt = 0;
    // Where a rigged frame's wing and head turn to, in degrees above level.
    let wingTo = 0;
    let headTo = 0;
    // Each flamingo keeps its own rhythm, so a flock doesn't blink in step.
    const own = (unit.x * 0.37 + unit.id.length * 1.3) * 1000;
    const phase = (t + own) / 1000;
    switch (pose) {
      case "idle": {
        // Settles from both feet onto one, breathes, blinks, and now and then preens
        // or glances over its shoulder.
        squash = Math.sin(phase * 2.4) * 0.016;
        const blink = (t + own) % 3900;
        const preen = (t + own * 3) % 12000;
        const glance = (t + own * 7) % 9000;
        if (since < 260) frameAt = WIZARD.stand;
        else if (preen < 1500) frameAt = WIZARD.preen;
        else if (glance < 900) frameAt = WIZARD.glance;
        else if (blink < 140) frameAt = WIZARD.blink;
        break;
      }
      case "crouch":
        frameAt = WIZARD.crouch;
        squash = -0.05;
        break;
      case "walk":
        frameAt = WIZARD.walk + (Math.floor(doing.walked / 0.7) % 8);
        // Leans into the strut.
        tilt = 0.05;
        break;
      case "aim": {
        // The wing points along the aim and the head half follows it.
        const up = Math.max(-75, Math.min(88, doing.aimLift));
        frameAt = WIZARD.aim;
        wingTo = up;
        headTo = Math.max(-14, Math.min(20, up * 0.3));
        squash = Math.sin(phase * 3) * 0.01;
        if (doing.charging) {
          // Rears back, cocking the wing over its shoulder, and trembles more the
          // harder it charges.
          const { power } = doing.charging;
          wingTo = Math.min(130, up + power * 45);
          headTo -= power * 6;
          squash = -power * 0.06;
          jitter = Math.sin(t / 24) * power * 1.3;
          tilt = -power * 0.06;
        }
        break;
      }
      case "cast": {
        // Flings the wing, then overbalances after it.
        // The wing whips through to the way the spell left.
        const el = doing.cast?.elapsed ?? 0;
        frameAt = el < 170 ? WIZARD.release : WIZARD.follow;
        const path = doing.cast?.path;
        const k = path ? Math.min(3, path.length - 1) : 0;
        wingTo = path && k > 0 ? Math.max(-75, Math.min(88, (Math.atan2(path[0][1] - path[k][1], Math.abs(path[k][0] - path[0][0])) * 180) / Math.PI)) : a.wing;
        headTo = Math.max(-14, Math.min(20, wingTo * 0.3));
        tilt = el < 170 ? 0.04 : 0.07;
        break;
      }
      case "jump": {
        frameAt = WIZARD.rise;
        const going = doing.move;
        if (going?.kind === "jump") {
          const { path } = going;
          const step = going.local;
          const i = Math.max(0, Math.min(path.length - 2, Math.floor(step)));
          const vx = path[i + 1][0] - path[i][0];
          const vy = path[i + 1][1] - path[i][1];
          let top = path[0][1];
          for (const q of path) top = Math.min(top, q[1]);
          // A long jump is low and far: the flamingo flutters across it.
          const long = Math.abs(path[path.length - 1][0] - path[0][0]) > (path[0][1] - top) * 2.2;
          const left = path.length - 1 - step;
          if (step < 1.2) frameAt = WIZARD.crouch;
          else if (left < 2.5 && vy > 0) frameAt = WIZARD.fall;
          else if (long) {
            const flap = Math.floor(going.since / 85) % 2;
            frameAt = flap ? WIZARD.flapDown : WIZARD.flapUp;
            squash = flap ? -0.03 : 0.03;
            if (frame % 9 === 0) env.burst(cx - facing * 12, feet - h * 0.45, "#f9a8d4", 1, 18);
          } else frameAt = vy < -0.15 ? WIZARD.rise : vy > 0.15 ? WIZARD.fall : WIZARD.flapDown;
          // Noses up on the way up and down on the way down.
          tilt = Math.atan2(vy, Math.max(0.3, Math.abs(vx))) * 0.3;
        }
        break;
      }
      case "fly": {
        // Taking flight: wings beat steadily, feathers drift off behind.
        frameAt = Math.floor((t + own) / 115) % 2 ? WIZARD.flapDown : WIZARD.flapUp;
        squash = frameAt === WIZARD.flapDown ? -0.03 : 0.03;
        lift = frameAt === WIZARD.flapDown ? 1.5 : 0;
        if (frame % 12 === 0) env.burst(cx - facing * 14, feet - h * 0.4, "#f9a8d4", 1, 16);
        break;
      }
      case "drop": {
        // Legs dangling on the way down, with the odd beat of the wings to slow it.
        const { beating } = doing;
        if (beating !== null) {
          const flap = Math.floor(beating / 90) % 2;
          frameAt = flap ? WIZARD.flapUp : WIZARD.flapDown;
          squash = flap ? 0.03 : -0.03;
          if (frame % 6 === 0) env.burst(cx - facing * 12, feet - h * 0.45, "#f9a8d4", 1, 18);
        } else {
          frameAt = WIZARD.fall;
          squash = 0.06;
        }
        break;
      }
      case "land":
        frameAt = WIZARD.land;
        break;
      case "spawn":
        // Dropping into the arena, stretched by the fall.
        frameAt = WIZARD.fall;
        squash = 0.08;
        break;
      case "greet":
        // Looks out at everyone, then turns to the duel.
        frameAt = doing.fronting ? WIZARD.front : WIZARD.recover;
        break;
      case "hurt": {
        const el = doing.hurtFor;
        if (el < 320) {
          frameAt = WIZARD.hurt;
          jitter = Math.sin(t / 22) * 2.2 * (1 - el / 320);
        } else {
          frameAt = WIZARD.dizzy;
          tilt = Math.sin(t / 110) * 0.12;
        }
        break;
      }
      case "tumble":
        // Curled into a ball and rolling the way it was thrown.
        frameAt = WIZARD.tumble;
        spin = (t / 90) * facing;
        break;
      case "win": {
        const beat = (t + own) / 380;
        frameAt = Math.floor(beat) % 2 ? WIZARD.cheer : WIZARD.dance;
        const hop = Math.abs(Math.sin(beat * Math.PI));
        lift = hop * 5;
        squash = (hop - 0.5) * 0.08;
        break;
      }
    }

    // The spring, stepped by this frame's time.
    const dt = Math.min(frameDt, 40) / 1000;
    a.v += (-340 * a.sq - 15 * a.v) * dt;
    a.sq += a.v * dt;
    a.tilt += (tilt - a.tilt) * (1 - Math.exp(-frameDt / 90));
    const rigged = !!RIG[frameAt];
    if (frameAt !== a.frame) {
      // Walk frames follow each other; anything else blends from the frame before.
      if (frameAt >= WIZARD.idle || a.frame >= WIZARD.idle) {
        a.prev = a.frame;
        a.swapAt = t;
        if (RIG[a.prev] && a.shot) {
          a.from ??= document.createElement("canvas");
          a.from.width = WIZARD_W;
          a.from.height = WIZARD_H;
          a.from.getContext("2d")!.drawImage(a.shot, 0, 0);
        }
      }
      // Coming from an unrigged frame, the wing starts where it is painted.
      if (rigged && !RIG[a.frame]) {
        a.wing = RIG[frameAt].wing.angle;
        a.head = 0;
      }
      a.frame = frameAt;
    }
    // Quick enough to keep up with the pointer, slow enough to smooth its jitter.
    const ease = 1 - Math.exp(-frameDt / 45);
    a.wing += (wingTo - a.wing) * ease;
    a.head += (headTo - a.head) * ease;
    // Turning gives a little hop of the spring, and edge-on is never quite flat.
    if (!a.face) a.face = facing;
    if (Math.abs(a.face) === 1 && a.face !== facing) a.v += 0.6;
    a.face += Math.max(-frameDt / 65, Math.min(frameDt / 65, facing - a.face));
    const turnX = Math.sign(a.face || facing) * Math.max(0.3, Math.abs(a.face));
    const sq = Math.max(-0.3, Math.min(0.3, a.sq + squash));
    const sy = 1 + sq;
    const sx = 1 - sq * 0.55;

    // A soft shadow on the ground, smaller as the flamingo leaves it.
    if (pose !== "jump" && pose !== "tumble" && pose !== "fly" && pose !== "spawn") {
      ctx.fillStyle = "rgba(0,0,0,0.22)";
      ctx.beginPath();
      ctx.ellipse(cx, feet, Math.max(2, h * 0.16 * sx - lift * 0.4), 2, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.save();
    ctx.translate(cx + jitter, feet - lift);
    if (spin) {
      // The ball sits low in its cell; it rolls about its own middle.
      ctx.translate(0, -h * 0.25);
      ctx.rotate(spin);
      ctx.translate(0, h * 0.25);
    } else if (a.tilt) {
      ctx.translate(0, -h * 0.4);
      ctx.rotate(a.tilt * facing);
      ctx.translate(0, h * 0.4);
    }
    ctx.scale(turnX * sx, sy);
    if (rigged) {
      a.shot ??= Object.assign(document.createElement("canvas"), { width: WIZARD_W, height: WIZARD_H });
      ctx.drawImage(poseRig(a.shot, sheet, frameAt, a.wing, a.head), -w / 2, -h, w, h);
    } else ctx.drawImage(sheet, frameAt * WIZARD_W, 0, WIZARD_W, WIZARD_H, -w / 2, -h, w, h);
    const blend = (t - a.swapAt) / BLEND_MS;
    if (blend < 1 && a.prev !== frameAt) {
      ctx.globalAlpha = 1 - blend;
      if (RIG[a.prev] && a.from) ctx.drawImage(a.from, -w / 2, -h, w, h);
      else ctx.drawImage(sheet, a.prev * WIZARD_W, 0, WIZARD_W, WIZARD_H, -w / 2, -h, w, h);
      ctx.globalAlpha = 1;
    }
    ctx.restore();

    // The wing tip swells with light while a throw charges.
    if (pose === "aim" && doing.charging) {
      const { power, tint } = doing.charging;
      const [fx, fy] = rigged ? rigTip(frameAt, a.wing) : (WINGTIP[frameAt] ?? WINGTIP[WIZARD.aim]);
      const ox = cx + jitter + turnX * fx * h * sx;
      const oy = feet - fy * h * sy;
      const r = 4 + power * 10 + Math.sin(t / 60) * 1.2;
      const glow = ctx.createRadialGradient(ox, oy, 0, ox, oy, r);
      glow.addColorStop(0, "rgba(255,255,255,0.95)");
      glow.addColorStop(0.35, tint);
      glow.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(ox, oy, r, 0, Math.PI * 2);
      ctx.fill();
      if (frame % 4 === 0) env.burst(ox, oy, tint, 1, 14 + power * 30);
    }
  };

  // Where a flamingo's wing points now, in degrees, once it has been drawn.
  const wing = (id: string) => anims.get(id)?.wing;

  return { draw, wing };
}
