import { layer, type Lighting } from "./office";
import type { DrawModel } from "./blender";
import { BAT_HANDLE, heldRects, type Equipment } from "./equipment";
import type { Player, World } from "./protocol";
import { batPose, choreography, divePose, fallenPose, fallPose, recoilPose, strikePose, type Kick } from "./choreography";
import { turnHips, type Hips } from "./hips";
import { animals } from "./stride";

export const characterLayer = () => {
  const scale = 4;
  const image = layer(96 * scale, 96 * scale, { willReadFrequently: true });
  image.scale(scale, scale);
  return image;
};

const character = characterLayer();

type Pose = { x: number; y: number; time: number; angle: number };
type Link = { dx: number; dy: number; dz: number; vx: number; vy: number; vz: number };
export type Motion = Pose & {
  links?: Link[];
  ears?: Record<number, { angle: number; v: number; bend: number; w: number }>;
  gait?: Pose & {
    dx: number;
    dy: number;
    carryX: number;
    carryY: number;
    turn: number;
    pivot: number;
    release: number;
    hips: Hips;
  };
};
const ink = "#21192f",
  cream = "#ffedcc",
  gold = "#ffae43";
const colours = [
  ["#ff6883", "#ad305b", "#ffb49b", "#f9dcb5", "#a96672", "#ffad79"],
  ["#302941", "#191829", "#69619a", "#515483", "#292440", "#bd6242"],
  ["#74dfcc", "#337b87", "#d0ffd9", "#27758b", "#223958", "#ffbc89"],
  ["#514367", "#231d3f", "#a283bf", "#af5396", "#532957", "#ffc45e"],
  ["#c1dd49", "#599544", "#f9ff9e", "#ff853a", "#a13934", "#393044"],
  ["#fff1d7", "#c49398", "#ffaca6", "#506de9", "#292b77", "#ff5449"],
  ["#ffcf43", "#db7930", "#fff5ab", "#387577", "#18324a", "#ffe5be"],
  ["#f3a457", "#ae5638", "#fff0c2", "#ed4840", "#852945", "#ffe7b9"],
  ["#b56035", "#5b3034", "#ffd392", "#66774e", "#293b3b", "#ffa135"],
  ["#ffa699", "#d05470", "#ffdbb1", "#8db2fa", "#47447f", "#7f3466"],
];

export const characterAccent = (animal: string) => {
  const [base, , highlight] = colours[animals.indexOf(animal)];
  return animal === "penguin" || animal === "cat" ? highlight : base;
};

export function markBody(ctx: CanvasRenderingContext2D, player: Player, own: boolean) {
  ctx.globalAlpha = 1;
  ctx.translate(player.x, player.y);
  ctx.strokeStyle = own ? "#f472b6" : "#111827";
  ctx.lineWidth = 3;
  ctx.stroke(new Path2D("M-6 -6L6 6M-6 6L6 -6"));
}

export function drawCharacter(
  scene: CanvasRenderingContext2D,
  player: Player,
  angle: number,
  time: number,
  world: World,
  lighting: Lighting,
  trail: Motion,
  step: number,
  drawModel?: DrawModel,
  held?: Equipment,
  compose?: () => void,
) {
  const c = compose ? scene : character;
  const { x, y } = player;
  const id = Math.max(0, animals.indexOf(player.animal));
  const light = lighting.at(x, y);
  const { speed } = world;
  const hurt = player.health < world.max_health;
  const critical = player.health <= world.max_health / 3;
  const droop = critical ? 1 : hurt ? 0.45 : 0;
  const breath = Math.sin(Math.floor(time * 12) * 0.22) * 0.32;
  const [hair, low, shine, coat, fold, skin] = colours[id];
  const flamingo = id === 0,
    penguin = id === 1;
  const cat = id === 3,
    frog = id === 4,
    bunny = id === 5,
    duck = id === 6,
    dog = id === 7,
    bear = id === 8,
    pig = id === 9;
  const stocky = penguin || bear || pig;
  function drawTrail(footfall: number) {
    const wrapped = flamingo && !!drawModel;
    const length = wrapped ? 3.9 : cat ? 2.65 : flamingo ? 4.3 : dog ? 2.9 : 3.7;
    const gravity = (cat ? 72 : flamingo ? 235 : 165) + droop * 290;
    const stiffness = cat ? 58 : flamingo ? 165 : 265;
    const coupling = (i: number) => (cat ? 760 - 34 * i : (flamingo ? 140 : 220) * (1 - i * 0.08));
    const curl = flamingo
      ? [0.05, 0.42, 0.84, 0.88, 0.58, 0.25, -0.12]
      : cat
        ? Array(12).fill(0)
        : dog
          ? [0, -0.3, -0.6, -0.85, -0.3, 0.1, 0.6]
          : [0, 0.16, 0.57, 0.92, 0.45, -0.46, -1.25];
    if (!trail.links) {
      let prev: Link = { dx: 0, dy: -1, dz: 0, vx: 0, vy: 0, vz: 0 };
      const links = curl.map((a, i) => {
        const bend = coupling(i);
        const dx = stiffness * a + bend * prev.dx,
          dy = -stiffness + bend * prev.dy,
          dz = -gravity + bend * prev.dz;
        const norm = Math.hypot(dx, dy, dz);
        prev = {
          dx: dx / norm,
          dy: dy / norm,
          dz: dz / norm,
          vx: 0,
          vy: 0,
          vz: 0,
        };
        return prev;
      });
      trail.links = links;
    }
    const elapsed = time - trail.time;
    const steps = Math.ceil(elapsed * 120);
    const turn = angle - trail.angle;
    const yaw = Math.atan2(Math.sin(turn), Math.cos(turn));
    for (let step = 1; step <= steps; step++) {
      const h = elapsed / steps,
        facing = trail.angle + (yaw * step) / steps;
      const vx = (x - trail.x) / elapsed,
        vy = (y - trail.y) / elapsed;
      const across = vx * Math.sin(facing) - vy * Math.cos(facing);
      const forward = vx * Math.cos(facing) + vy * Math.sin(facing);
      const speed = Math.hypot(forward, across);
      const strideForce = speed * 0.42 * footfall;
      const drag = cat ? 0.36 : flamingo ? 1.3 : 0.72;
      const cos = Math.cos(yaw / steps),
        sin = Math.sin(yaw / steps);
      let parent = { dx: 0, dy: -1, dz: 0 };
      for (const [i, l] of trail.links.entries()) {
        const { dx, dy, vx: lx, vy: ly } = l;
        l.dx = cos * dx + sin * dy;
        l.dy = cos * dy - sin * dx;
        l.vx = cos * lx + sin * ly;
        l.vy = cos * ly - sin * lx;
        const bend = coupling(i);
        const pull = stiffness + bend;
        const damping = Math.exp(-h * (cat ? 23 : flamingo ? 13 : 17));
        const fx =
          stiffness * curl[i] + bend * parent.dx - drag * across + strideForce * (cat ? 5.5 * Math.exp(-i * 0.48) : 1);
        const fy = -stiffness + bend * parent.dy - drag * forward;
        const fz = -gravity + bend * parent.dz + speed * (flamingo ? 0.82 : 0.48);
        const impulse = h / (cat ? 0.54 + i * 0.095 : 0.65 + i * 0.21);
        l.vx = (l.vx + (fx - pull * l.dx) * impulse) * damping;
        l.vy = (l.vy + (fy - pull * l.dy) * impulse) * damping;
        l.vz = (l.vz + (fz - pull * l.dz) * impulse) * damping;
        l.dx += l.vx * h;
        l.dy = Math.min(-0.22, l.dy + l.vy * h);
        l.dz += l.vz * h;
        const norm = Math.hypot(l.dx, l.dy, l.dz);
        l.dx /= norm;
        l.dy /= norm;
        l.dz /= norm;
        const radial = l.dx * l.vx + l.dy * l.vy + l.dz * l.vz;
        l.vx -= radial * l.dx;
        l.vy -= radial * l.dy;
        l.vz -= radial * l.dz;
        parent = l;
      }
    }
    Object.assign(trail, { x, y, time, angle });

    const knot = wrapped ? -8 : flamingo ? -2 : 0;
    const points = [{ x: knot, y: -8, z: 0, a: 0 }];
    for (const { dx, dy, dz } of trail.links) {
      const prev = points.at(-1)!;
      const tuck = wrapped ? Math.max(0, (5 - points.length) / 4) : 0;
      const across = dx * (1 - tuck) - 0.48 * tuck;
      const back = dy * (1 - tuck) - 0.9 * tuck;
      const a = Math.atan2(across, -back);
      prev.a = (prev.a + a) / 2;
      points.push({
        x: prev.x + across * length,
        y: prev.y + back * length,
        z: prev.z + dz * length,
        a,
      });
    }
    const widths = wrapped
      ? [3, 2.8, 2.6, 2.8, 3.2, 3.6, 4, 4.4]
      : flamingo
        ? [4, 4, 3.7, 3.25, 3.3, 3.8, 4.1, 4.3]
        : cat
          ? [2.25, 2.2, 2.2, 2.1, 2, 2, 2, 2, 2, 2, 1.95, 1.8, 0.8]
          : dog
            ? [3, 3, 3.3, 3.8, 3.4, 2.7, 1.6, 0]
            : [5, 5, 4.7, 4.2, 3.6, 2.8, 1.65, 0];
    function edge(amount: number) {
      return points.map(({ x, y, z, a }, i) => [
        x + Math.cos(a) * widths[i] * amount * (1 + z / 130),
        y + Math.sin(a) * widths[i] * amount * (1 + z / 130),
      ]);
    }
    function curve(side: number[][]) {
      let d = `${side[0]}`;
      for (let i = 1; i < side.length - 1; i++) {
        const [x, y] = side[i],
          [nx, ny] = side[i + 1];
        d += `Q${x} ${y} ${(x + nx) / 2} ${(y + ny) / 2}`;
      }
      return d + `L${side.at(-1)}`;
    }
    const notch = flamingo ? `L${points[6].x} ${points[6].y}` : "";
    const shape = `M${curve(edge(-1))}${notch}L${curve(edge(1).reverse())}Z`;
    p(flamingo ? "#ef3959" : hair, shape, 0);
    c.save();
    c.clip(new Path2D(shape));
    p(flamingo ? "#a5254e" : low, `M${curve(edge(0.24))}L${curve(edge(1.2).reverse())}Z`, 0);
    p(
      flamingo ? "#ff9677" : shine,
      `M${curve(edge(-0.82).slice(1, 6))}L${curve(edge(-0.4).slice(2, 5).reverse())}Z`,
      0,
    );
    if (dog) p(cream, `M${curve(edge(-1.2).slice(4))}L${curve(edge(1.2).slice(4).reverse())}Z`, 0);
    c.restore();
    p(null, shape, 0.48);
  }
  function p(fill: string | null, d: string, w = 0.68) {
    const path = new Path2D(d);
    if (fill) {
      c.fillStyle = fill;
      c.fill(path);
    }
    if (w) {
      c.lineWidth = w;
      c.strokeStyle = ink;
      c.stroke(path);
    }
  }
  function both(draw: (side: number) => void) {
    for (const side of [-1, 1]) {
      c.save();
      c.scale(side, 1);
      draw(side);
      c.restore();
    }
  }
  c.save();
  c.clearRect(0, 0, 96, 96);
  c.translate(48, 48);
  c.lineJoin = "round";
  c.lineCap = "round";
  c.rotate(angle - Math.PI / 2);

  const batted = batPose(player.animal, player);
  const struck = player.pose ?? batted?.frame ?? strikePose(player.animal, world, player);
  if (drawModel && struck !== undefined) {
    if (player.pose === undefined) c.rotate(player.heading - angle);
    drawModel(c, light, struck, player.id, time);
    if (player.pose === undefined && batted) take(batted.grip);
    return drawHeld();
  }

  if (drawModel && player.death) {
    drawModel(c, light, fallenPose(player.animal, player.death) ?? 36, player.id, time);
    return composite(true);
  }

  if (drawModel && player.stun) {
    const { fall } = choreography(player.animal);
    const pose = fallPose(fall, player.stun);
    const [gripX, gripY, tilt] = fall.grips[pose];

    drawModel(c, light, fall.start + pose, player.id, time);
    c.translate(gripX, gripY);
    c.rotate(tilt);
    c.translate(0, -14);
    return drawHeld();
  }

  const dive = drawModel && divePose(player.animal, world, player);
  if (dive) {
    const lead = player.heading - angle;
    c.rotate(Math.atan2(Math.sin(lead), Math.cos(lead)) * dive.lean);
    drawModel(c, light, dive.frame, player.id, time);
    c.translate(0, dive.grip - 14);
    return drawHeld();
  }

  const gait = (trail.gait ??= {
    x,
    y,
    time,
    angle,
    dx: 0,
    dy: 0,
    carryX: 0,
    carryY: 0,
    turn: 0,
    pivot: 0,
    release: time,
    hips: { angle: 0, reversed: false },
  });
  const dt = time - gait.time;
  if (dt > 0) {
    const factor = Math.max(dt, Math.hypot(x - gait.x, y - gait.y) / speed);
    const dx = (x - gait.x) / factor,
      dy = (y - gait.y) / factor;
    const plant = 1 - Math.exp(-dt * 23);
    const follow = 1 - Math.exp(-dt * 10);
    gait.dx += (dx - gait.dx) * plant;
    gait.dy += (dy - gait.dy) * plant;
    gait.carryX += (gait.dx - gait.carryX) * follow;
    gait.carryY += (gait.dy - gait.carryY) * follow;
    const delta = angle - gait.angle;
    const yaw = Math.atan2(Math.sin(delta), Math.cos(delta));
    gait.turn = Math.max(-0.55, Math.min(0.55, gait.turn * (1 - follow) + yaw));
    if (Math.abs(gait.turn) > 0.17 && gait.turn * yaw > 0) {
      gait.pivot = Math.sign(gait.turn) * Math.min(1, (Math.abs(gait.turn) - 0.17) / 0.35);
      gait.release = time;
    }
    Object.assign(gait, { x, y, time, angle });
  }
  const forward = (gait.dx * Math.cos(angle) + gait.dy * Math.sin(angle)) / speed;
  const across = (gait.dx * Math.sin(angle) - gait.dy * Math.cos(angle)) / speed;
  const carry = (gait.carryX * Math.cos(angle) + gait.carryY * Math.sin(angle)) / speed;
  const drift = (gait.carryX * Math.sin(angle) - gait.carryY * Math.cos(angle)) / speed;
  const brake = carry - forward;
  const bank = across * 2.6 + (drift - across) * 4 + gait.turn * 5;
  const pace = Math.hypot(forward, across);
  const support =
    [0.4, 0.85, 1, 0.64, -0.4, -0.85, -1, -0.64][step] *
    pace *
    [0.95, 1.45, 0.7, 0.55, 0.85, 0.64, 1.6, 1.1, 1.32, 1.18][id];
  const swing = [1, 0.76, 0.16, -0.62, -1, -0.76, -0.16, 0.62][step] * forward;
  const compression =
    bunny || frog
      ? [0.8, 1.45, -0.45, -1.12]
      : flamingo || dog
        ? [0.35, 1.15, 0.05, -0.95]
        : stocky || duck
          ? [0.6, 0.95, 0.65, -0.08]
          : [0.1, 0.38, 0.12, -0.2];
  const beat = Math.min(3, Math.floor((time - gait.release) * 12 + 0.00001));
  const pivot = gait.pivot * [1, 0.72, 0.32, 0][beat];
  const brace = Math.abs(pivot);
  const sink = compression[step % 4] * pace + brace * (stocky ? 1.5 : 0.95);
  const poseFor = (step: number) => {
    if (brace > 0.45) return pivot < 0 ? 9 : 10;
    if (Math.hypot(carry, drift) - pace > 0.2) return 11;
    return pace > 0.25 ? step + 1 : 0;
  };

  const { stride, guns, melee, bat } = choreography(player.animal);
  const stances = {
    ...guns,
    fists: { start: melee?.guard ?? 0, hold: 18, recoil: null },
    bat: bat ? { start: bat.guard, hold: 18, recoil: null } : guns.pistol,
  };
  const gun = stances[player.weapon];
  const unhurt = player.weapon === "fists" || (player.weapon === "bat" && !!bat);
  const { cooldown } = world[player.weapon];
  const wounds = unhurt ? 0 : critical ? 2 : hurt ? 1 : 0;
  const posed = drawModel && gun.recoil;
  const kick = posed || !player.cooldown ? 0 : player.cooldown / cooldown;
  const recoil = posed && player.cooldown ? recoilPose(posed, wounds, cooldown - player.cooldown) : undefined;

  if (drawModel && stride !== null) {
    turnHips(gait.hips, across, forward, dt);
    const { angle: hips, reversed } = gait.hips;

    c.save();
    c.rotate(hips - gait.turn * 0.4);
    drawModel(c, light, stride + poseFor(reversed ? (8 - step) % 8 : step), `${player.id}/stride`, time);
    c.restore();
  }

  c.save();
  c.rotate(-gait.turn * (flamingo ? 0.7 : stocky ? 0.54 : 0.84));
  const drawFoot = (side: number) => {
    const pose = (step + (side === 1 ? 0 : 4)) % 8;
    const reach = [12, 6, -1, -8, -14, -10, -2, 7][pose] * [1.23, 0.77, 1, 1.1, 1.15, 1.3, 0.8, 1.12, 0.89, 0.82][id];
    const outside = side * pivot > 0;
    const lift = [0, 0, 0, 0, 0, 1, 1.6, 0.7][pose] * pace + (outside ? 0 : brace * [0.6, 2, 0, 0][beat]);
    const lead = side * across > 0;
    const shuffle = lead ? [9, 5, 1, -3, -4, -1, 3, 8] : [-3, 0, 5, 8, 6, 3, 0, -2];
    const travel = 1 - brace * 0.76;
    const rest = (1 - pace) * (1 - brace);
    const stance = outside ? (stocky ? 8 : 10) : 3;
    const heelX =
      6 +
      rest * (bear ? 9 : cat ? 5 : 6.5) +
      travel * (Math.abs(across) * shuffle[pose] + Math.abs(brake) * 3) +
      lift +
      brace * stance;
    const strideY = forward > 0 ? reach : [11, 6, -1, -6, -10, -7, 0, 7][pose];
    const heelY =
      -1.5 -
      rest * side * 2.5 -
      4 * brace -
      1.5 * pace +
      travel * (forward * strideY + side * (across - brake) * 4) +
      lift * 1.8 -
      side * pivot * (flamingo ? 6 : stocky ? 3 : 4);
    const width = flamingo || cat ? 2.2 : stocky ? 5 : 3.5;
    p(
      id > 2 ? fold : flamingo ? "#55283f" : penguin ? "#22223d" : "#143454",
      `M1 1L${heelX - width} ${heelY}h${2 * width}L11 0Z`,
      0.45,
    );
    c.translate(heelX, heelY);
    c.rotate(-0.32 * rest + lift * 0.23 - side * across * 0.55 + side * pivot * 0.36);
    const roll = Math.max(0, forward) * [0, 0, 0, 0.2, 0.85, 1, 0.46, 0][pose];
    c.save();
    c.scale(width / 3.5, (1 - roll * 0.84) * (bunny ? 1.15 : 1));
    const toe = frog || duck ? "M-3 0L-5 7 -2 6 0 8 2 6 5 7 3 0Z" : "M-3 0L-3 5Q-3 8 2 7L3 5 3 0Z";
    p(ink, toe, 0.55);
    c.scale(0.86, 0.88);
    p(
      duck || penguin ? gold : frog ? hair : bunny || dog ? cream : flamingo ? "#ed456c" : id === 2 ? hair : skin,
      toe,
      0,
    );
    c.restore();
    c.scale(1 + lift * 0.08, 0.36 + roll * 0.64);
    if (id > 2) {
      c.scale(width / 3.5, bunny ? 1.3 : duck ? 0.86 : 1);
      p(ink, "M-4 3L-4 -4 -2 -6H3L4 -4 4 3Z", 0.4);
      if (frog || duck) p(duck ? "#df7531" : low, "M-3 -2L-3 -4Q0 -6 3 -4L3 -2Z", 0.4);
      else p(bunny || dog ? cream : skin, pig ? "M-4 0V-5L-1 -6 0 -3 1 -6 4 -5V0Z" : "M-3 1L-3 -4 2 -5 4 -2 3 1Z", 0.3);
      cel(
        stocky ? "M-4 8L-5 4 -4 -2H4L5 4 4 8Z" : cat ? "M-3 8L-3 -2 3 -3 5 7Z" : "M-4 8L-3 -1 4 -2 5 5 3 8Z",
        coat,
        fold,
        [[0, 3, 5, 6]],
      );
      p(bunny || pig ? cream : skin, stocky ? "M-4 1H4V3H-4Z" : "M-3 4L4 0 4 2 -3 6Z", 0);
    } else if (flamingo) {
      p("#482037", "M-2 3L-3 -4L-1 -7H2L3 -3L2 3Z", 0.45);
      cel("M-2.6 8L-2.5 -3L-1 -5H2L3 -2 2 4 3 7Z", "#ff6259", "#ab264c", [[0, 1, 3, 7]]);
      p(cream, "M-2.6 4L2.5 1 2.2 3 -2.6 6Z", 0);
    } else if (penguin) {
      p("#17152b", "M-4 3L-5 -3 -3 -6H4L6 -4 5 3Z", 0.55);
      p("#f58a35", "M-4 -3L-2 -5H4L5 -2 2 -3 -2 -2Z", 0);
      cel("M-5 8L-6 4 -5 0 -3 -2H4L6 0 5 3 6 6 4 8Z", "#546da1", "#2c3458", [[0, 3, 6, 6]]);
      p("#17182e", "M-5 2L1 4 5 2 4 5 -4 5Z", 0);
    } else {
      p("#10213d", "M-3 4L-4 -2 -2 -5H2L6 -3 4 2 3 4Z", 0.45);
      p("#87edd4", "M-3 -2L-1 -4H2L5 -3 1 -2 0 0Z", 0);
      cel("M-3 8L-4 5 -2 0 2 -1 6 -5 4 3 5 7Z", "#31999c", "#1a526e", [[0, 3, 5, 6]]);
      p("#94ead2", "M1 3L6 -5 4 2Z", 0);
    }
  };
  if (!drawModel || stride === null) both(drawFoot);
  c.restore();
  if (((flamingo || id === 2) && !drawModel) || cat || dog) drawTrail(support);
  if (bunny && !drawModel) cel("M-4 -13Q-5 -19 0 -19Q5 -19 4 -13L0 -10Z", hair, low, [[0, -15, 5, 5]]);
  if (pig) {
    p(null, "M0 -11Q6 -19 0 -19C-5 -19 -4 -14 -1 -16Q1 -18 -2 -19", 2.6);
    c.strokeStyle = hair;
    c.lineWidth = 1.4;
    c.stroke(new Path2D("M0 -11Q6 -19 0 -19C-5 -19 -4 -14 -1 -16Q1 -18 -2 -19"));
  }
  c.translate(0, pace - sink + (1 - pace) * breath - kick * 1.8);
  c.save();
  c.translate(0, 19 - kick * 3);
  c.rotate(support * 0.09 + bank / 19);
  c.scale(1 - sink * 0.026 + Math.abs(brake) * 0.055, 1 + sink * 0.042 - kick * 0.08 - brake * 0.155);
  c.translate(0, -19);

  if (drawModel) {
    if (flamingo) drawTrail(support);
    drawModel(c, light, recoil?.frame ?? gun.start + wounds * 12 + poseFor(step), player.id, time);
    return finish();
  }

  function cel(d: string, lit: string, dark: string, volumes: number[][], belowHead = false) {
    const shape = new Path2D(d);
    const m = c.getTransform(),
      scale = Math.hypot(m.a, m.b);
    const dx = (light.x * m.a + light.y * m.b) / scale;
    const dy = (light.x * m.c + light.y * m.d) / scale;
    c.save();
    c.clip(shape);
    c.fillStyle = dark;
    c.fill(shape);
    for (const [cx, cy, rx, ry, rotation = 0] of volumes) {
      c.save();
      c.translate(cx, cy);
      c.rotate(rotation);
      c.scale(rx, ry);
      const u = (dx * Math.cos(rotation) + dy * Math.sin(rotation)) / rx;
      const v = (dy * Math.cos(rotation) - dx * Math.sin(rotation)) / ry;
      c.rotate(Math.atan2(v, u));
      const pitch = Math.atan2(light.elevation / Math.min(rx, ry), Math.hypot(u, v));
      const z = Math.sin(pitch),
        horizontal = Math.cos(pitch);
      const threshold = 0.59 - light.level * 0.38;
      const radius = Math.sqrt(1 - threshold * threshold);
      const arc = Math.acos(Math.max(-1, (-threshold * z) / (radius * horizontal)));
      c.beginPath();
      for (const fraction of [-1, -0.73, -0.36, 0.1, 0.45, 0.84, 1]) {
        const t = fraction * arc;
        c.lineTo(threshold * horizontal - radius * z * Math.cos(t), -radius * Math.sin(t));
      }
      if (belowHead) {
        c.lineTo(1.8, -1.6);
        c.lineTo(1.8, 1.6);
      } else if (threshold < horizontal) {
        const limb = Math.acos(threshold / horizontal);
        c.arc(0, 0, 1, -limb, limb);
      }
      c.fillStyle = lit;
      c.globalAlpha = 0.72 + light.level * 0.28;
      c.fill();
      c.restore();
    }
    const edge = new Path2D(shape);
    edge.rect(-48, -48, 96, 96);
    c.save();
    const reach = (belowHead ? 0.37 : 0.76) + light.level * 0.69;
    c.translate(-dx * reach, -dy * reach);
    c.fillStyle = "#ffdb85";
    c.globalAlpha = 0.35 + light.level * 0.58;
    c.fill(edge, "evenodd");
    c.restore();
    if (belowHead) {
      const reach = 4.2 / light.elevation;
      c.fillStyle = "#19122e72";
      c.translate(-dx * reach, -dy * reach);
      c.fill(new Path2D("M-6 -5L0 -8 6 -5 7 2 4 7 0 8 -4 7 -7 2Z"));
    }
    c.restore();
    c.lineWidth = 0.32;
    c.strokeStyle = "#160f1c";
    c.stroke(shape);
  }
  const jacket = id > 2 ? coat : flamingo ? "#ffebc9" : penguin ? "#4f689b" : "#299aab";
  const shade = id > 2 ? fold : flamingo ? "#947e98" : penguin ? "#20243e" : "#18405c";
  const back = critical
    ? "M-13 -2Q-13 -13 -4 -15L0 -11 5 -12 12 -4 8 8H-7Z"
    : "M-13 -2Q-13 -12 0 -13Q13 -12 13 -2L7 8H-7Z";
  cel(back, jacket, shade, [[0, -2, 14, 12]], true);

  both((side) => {
    if (hurt && side === 1) {
      c.scale(stocky ? 1.14 : cat || bunny ? 0.92 : 1, 1);
      c.rotate(swing * 0.05 + pivot * 0.13);

      if (critical) {
        c.rotate(swing * 0.11);
        p(skin, "M10 4L3 7 4 11 11 10Z");
        cel("M10 -6Q21 -5 18 5L10 11 7 5 12 1Z", shade, "#4a2036", [[15, 2, 6, 8]]);
        p(jacket, "M10 4L16 0 13 4 18 3 10 8Z", 0);
      } else {
        p(skin, "M6 7L4 13 8 15 12 11Z");
        cel("M9 -4Q19 -3 17 7L11 14 6 9 10 4Z", jacket, shade, [[12, 6, 6, 8]]);
        p(shade, "M10 4L17 6 11 7 13 10 7 9Z", 0);
      }

      const sleeve = critical
        ? "M4 -12Q18 -12 19 0L16 -2 17 4 13 2 9 8 6 4Z"
        : "M5 -9Q12 -10 17 -3L14 -2 18 2 14 1 15 6 8 4Z";
      cel(sleeve, "#cb3335", "#731a34", [[11, -2, 7, 9]], true);
      p(jacket, "M6 -9L13 -8 16 -5 11 -6 13 -2 8 -4Z", 0.35);
      return;
    }

    p("#443049", "M3 15L7 17 3 21 -1 20 0 17Z", 0.45);
    c.translate(4, 16);
    c.scale(1 + side * swing * 0.045, 1 + side * swing * 0.105);
    c.rotate(side * (swing * 0.05 + pivot * 0.13));
    c.scale(bear ? 1.19 : cat ? 0.87 : bunny ? 0.93 : 1, 1);
    c.translate(-4, -16);
    cel(
      stocky ? "M6 -9Q17 -14 18 -3L17 5Q18 11 8 18L3 15 8 7Z" : "M7 -9Q13 -12 16 -5Q18 0 15 5Q16 11 8 18L3 15 8 6Z",
      jacket,
      shade,
      [[stocky ? 11 : 10.6, 2, stocky ? 8 : 7, 16, 0.22]],
      true,
    );
    p("#1c112b70", "M7.6 2L14 1 10 4 15 5 8 6 6 10 10 9 5 14 3 15 8 6Z", 0);
    if (id > 2) {
      if (pig || bunny) p(cream, "M9 -8L11 -8 15 1 13 0ZM12 -7L14 -6 16 -1 15 0Z", 0);
      else if (bear || frog) p(fold, "M8 -7L15 -6 17 -1 10 1Z", 0.42);
      else
        p(skin, cat ? "M8 -8L15 -4 16 0 8 -5Z" : dog ? "M9 -7L15 -5 16 -2 10 -3Z" : "M10 -6H15L14 -1 12 1 10 -1Z", 0.3);
    } else if (!penguin)
      cel(
        "M7 -9Q13 -12 16 -5L15 -2 8 0Z",
        flamingo ? "#ff594d" : "#bcead3",
        flamingo ? "#a2304a" : "#508399",
        [[11.6, -1, 5.9, 10]],
        true,
      );
    else p("#ff882f", "M12 -4L18 -3 17.6 1 12 0Z", 0.32);
  });
  cel(
    stocky ? "M-10 -2Q-10 -12 0 -12T10 -2L7 7H-7Z" : "M-8 -1Q-8 -11 0 -11T8 -1Q8 8 0 8T-8 -1Z",
    id > 2 ? skin : flamingo ? "#ff4149" : cream,
    id > 2 ? fold : flamingo ? "#952242" : "#9889a1",
    [[0, -2, stocky ? 11 : 9, 11]],
    true,
  );
  c.translate(-support * 0.7 - bank * 0.28, -sink * 0.5 + brake * 1.6);
  c.rotate(-support * 0.08 - swing * 0.04 - bank / 19 + gait.turn * 0.23);
  c.translate(-2 * droop, 4 * droop);
  c.rotate(0.22 * droop);

  if (id > 2) {
    const flex = gait.turn * 0.48 + support * 0.064;
    if (bear || dog) {
      c.save();
      if (bear) c.scale(1.28, 1.23);
      cel("M-5 4H5L4 10Q0 14 -4 10Z", shine, "#b97957", [[0, 8, 5, 6]]);
      p(ink, "M-2.8 10Q0 8 2.8 10L2 12H-2Z", 0.4);
      c.restore();
    } else if (duck) {
      cel("M-4 4H4Q4 8 6 11Q7 15 0 15T-6 11Z", "#ff9a22", "#c84428", [[0, 9, 6, 7]]);
      p(null, "M-5 12Q0 14 5 12", 0.35);
    } else if (pig) {
      cel("M-5 5H5L5 9Q4 13 0 13T-5 9Z", "#ff7880", "#b83960", [[0, 9, 6, 5]]);
      p("#7c2246", "M-3 10H-1V12H-3ZM1 10H3V12H1Z", 0);
    } else if (!frog) p("#fb837d", "M-2 6H2L0 10Z", 0.4);
    if (bear)
      both((side) => {
        if (side === 1) c.rotate(droop * 0.8);
        cel("M4 -4C2 -13 13 -14 12 -6Q11 0 4 -4Z", hair, low, [[8, -7, 5, 5]]);
        p("#532833", "M6 -5Q5 -10 9 -9Q12 -8 9 -4Z", 0);
      });
    if (frog) {
      c.scale(1 + droop * 0.15, 1 - droop * 0.28);
      cel("M-10 3Q-11 -8 0 -8T10 3Q10 10 0 10T-10 3Z", hair, low, [[0, 1, 11, 10]]);
      both((side) => {
        if (side === 1 || critical) c.scale(1, 1 - droop * 0.64);
        cel("M4 6C2 -3 13 -3 11 6Q9 10 4 6Z", hair, low, [[7.5, 4, 4, 5]]);
        p("#53713d", "M5 -4L8 -3 7 -1 5 -2ZM2 -6L4 -5 3 -4Z", 0);
      });
    } else if (duck) {
      c.rotate(flex * 0.45);
      c.transform(1, 0, -droop * 0.55, 1 - droop * 0.25, 0, 0);
      cel("M-4 7Q-10 0 -6 -6L-9 -10 -4 -9Q-4 -14 4 -16L1 -10 9 -12 6 -6Q10 1 4 7Z", hair, low, [
        [0, -1, 8, 10],
        [2, -8, 5, 8, 0.25],
      ]);
      p(shine, "M-5 -2Q-5 -7 1 -8L-2 -6 4 -7Z", 0);
    } else {
      if (bear) c.scale(1.28, 1.14);
      if (pig) c.scale(1.19, 1.04);
      cel(
        cat ? "M-7 1L-9 -2 -7 -2Q-7 -9 0 -9T7 -2H9L7 1 9 3 3 6 0 8 -3 6 -9 3Z" : "M-7 0Q-8 -9 0 -9T7 0Q7 8 0 8T-7 0Z",
        hair,
        low,
        [[0, 0, 8, 10]],
      );
      if (dog) p(shine, "M-2 -8Q2 -10 3 -6L1 -3 2 6 4 8H-4L-1 4 0 -2Z", 0);
      both((side) => {
        c.translate(4, -3);
        const foldEar = side === 1 ? droop : critical ? 0.62 : 0;
        c.rotate(foldEar * (bunny ? 1.15 : dog ? 1.32 : 0.92));
        if (!bunny) c.rotate(-side * flex + (dog ? 0.13 * sink - 0.14 * carry : 0.04 * sink));
        if (bunny) {
          const ears: Motion["ears"] = (trail.ears ??= {});
          const ear = (ears[side] ??= { angle: 0, v: 0, bend: 0, w: 0 });
          const drive = 0.13 * sink - 0.16 * carry + side * (0.24 * support - 0.56 * gait.turn - 0.27 * drift);
          const steps = Math.ceil(dt * 120);
          for (let i = 0; i < steps; i++) {
            const h = dt / steps;
            ear.v += ((drive - ear.angle) * (285 + side * 50) - ear.v * 16) * h;
            ear.angle += ear.v * h;
            ear.w += ((ear.angle - drive - ear.bend) * (155 - side * 26) - ear.w * 10) * h;
            ear.bend += ear.w * h;
          }
          c.rotate(ear.angle + side * 0.075);
          const tip = 9 + side * 2 + Math.max(-9, Math.min(10, ear.bend * 17));
          const end = -24 + side + Math.abs(tip - 7) * 0.46;
          cel(`M-2 1C-4 -11 0 -18 ${tip} ${end}Q${tip + 2} ${end + 6} 7 -10Q6 -3 2 2Z`, hair, low, [
            [3, -9, 5, 15, 0.35],
            [tip * 0.8, end + 4, 4, 8, 0.42],
          ]);
          p(shine, `M0 -2Q0 -14 ${tip - 0.7} ${end + 3}Q5 -10 0 -2Z`, 0);
        } else if (cat) {
          cel("M-3 -2L6 -11 4 3Z", hair, low, [[2, -3, 5, 9, 0.4]]);
          p("#ec8888", "M0 -2L5 -8 3 0Z", 0);
        } else if (dog) {
          c.rotate(0.18 + 0.18 * sink - 0.21 * side * gait.turn);
          cel("M0 2Q-1 -5 5 -8C13 -13 16 -6 11 -2L8 2Q5 6 0 2Z", "#ad5233", "#602839", [[6, -3, 6, 9, 0.82]]);
        } else if (pig) {
          cel("M-1 -2Q6 -8 10 -2L5 4 1 2Z", hair, low, [[4, -2, 7, 5]]);
          p("#a33656", "M2 1L9 -2 5 4Z", 0.25);
        }
      });
    }
  } else if (flamingo) {
    cel("M-2 4H2L2 11 0 16 -2 11Z", "#ffb354", "#d15346", [[0, 9, 2.4, 7]]);
    p(ink, "M-2 10Q0 9 2 10L0 16Z", 0.32);
    c.transform(1, 0, -droop * 0.32, 1 - droop * 0.24, 0, 0);
    cel("M-2 7Q-2 4 -5 1Q-8 -4 -4 -10L-3 -6Q-1 -12 8 -16L5 -9 10 -11Q5 -7 5 -3Q6 0 2 4L2 7Z", "#ff7870", "#bf3259", [
      [0, -3, 6.3, 10],
      [3, -8, 4.6, 10, 0.52],
    ]);
  } else if (penguin) {
    p(gold, "M-2 7H2L0 11Z", 0.42);
    cel("M-6 0Q-6 -8 0 -8T6 0Q6 7 0 8Q-6 7 -6 0Z", "#485487", "#1b1a34", [[0, 0, 6.5, 8.6]]);
    const visor = critical ? "M-6 2L0 3 -2 5 1 7 -5 7Z" : "M-6 2Q0 5 6 2L5 7Q0 9 -5 7Z";
    p("#ff8229", visor, 0.4);
    const m = c.getTransform();
    const side = (light.x * m.a + light.y * m.b) / Math.hypot(m.a, m.b);
    c.save();
    c.clip(new Path2D(visor));
    p("#bf3627", "M-6 2Q0 5 6 2L6 4 Q0 6 -6 4Z", 0);
    c.translate(side * 4.5, 0);
    c.globalAlpha = 0.65 + 0.35 * light.level;
    p("#fff5c6", "M0 3H2.3L-1 8H-3.3ZM3 3H3.6L.3 8H-.3Z", 0);
    c.restore();
    p(null, visor, 0.4);
    if (hurt) p(null, "M5 1L2 4 4 5 1 8M2 4L-1 3", 0.95);
  } else {
    both((side) => {
      c.rotate(droop * (side === 1 ? 1 : 0.38));
      c.rotate(side * (0.12 * carry + 0.1 * brake - 0.08 * sink) + 0.21 * gait.turn + 0.06 * support);
      cel("M4 5L4 -2Q5 -9 10 -13L9 -5 16 -9Q15 -3 11 0L15 0Q13 5 4 5Z", "#ff7585", "#bd315e", [[8, -3, 6.5, 11, 0.5]]);
    });
    cel("M-5.5 0Q-6 -7 0 -7T5.5 0Q5 8 0 8Q-5 8 -5.5 0Z", "#79f1cc", "#268595", [[0, 0, 6, 8.4]]);
  }

  finish();

  function finish() {
    if (drawModel && bat && player.weapon === "bat") {
      take(bat.grip);
      const placed = c.getTransform();
      c.restore();
      c.setTransform(placed);
      return drawHeld();
    }
    c.restore();
    const hold = drawModel ? gun.hold : 18;
    take(recoil?.grip ?? [0, hold - kick * 3, 0, 1]);
    drawHeld();
  }

  function take([gripX, gripY, tilt, length]: Kick) {
    c.translate(gripX, gripY);
    c.rotate(tilt);
    c.scale(1, length);
    c.translate(0, -14);
  }

  function drawHeld() {
    if (compose) {
      compose();
      c.restore();
      return;
    }
    const sprite = held?.lit(c, light);
    if (player.weapon === "fists" || player.pose !== undefined) return composite(false);
    if (sprite) {
      const [left, top, wide, long] = heldRects[player.weapon];
      if (player.weapon === "bat") {
        const { width, height } = sprite;
        const split = Math.round(height * BAT_HANDLE);
        const handle = long * BAT_HANDLE;
        c.drawImage(sprite, 0, split, width, height - split, left, top + handle, wide, long - handle);
        c.globalCompositeOperation = "destination-over";
        c.drawImage(sprite, 0, 0, width, split, left, top, wide, handle);
        c.globalCompositeOperation = "source-over";
      } else c.drawImage(sprite, left, top, wide, long);
    } else {
      p("#383047", "M-3 14L3 14 2 25 1.6 35 -1.6 35 -2 25Z", 0.95);
      p("#948ca3", "M-2 15L1 15 1 23 -2 23Z", 0.38);
      p(cream, "M-1.5 25L-.7 25 -.7 34 -1.5 34Z", 0);
    }
    composite(false);
  }

  function composite(fallen: boolean) {
    c.restore();

    c.save();
    c.globalCompositeOperation = "source-atop";
    c.fillStyle = `rgba(24,28,78,${0.11 * (1 - light.level)})`;
    c.fillRect(0, 0, 96, 96);
    c.globalAlpha = 0.74;
    c.drawImage(lighting.spill, x - 48, y - 48, 96, 96, 0, 0, 96, 96);
    c.restore();

    scene.save();
    scene.translate(x, y);
    if (fallen) {
      scene.save();
      scene.rotate(angle - Math.PI / 2);
      scene.fillStyle = "#811e39";
      if (player.death === "blast") {
        scene.fill(new Path2D(`
          M-16 -4 C-24 -11 -12 -10 -11 -12 Q-17 -21 -9 -16 C-1 -11 -6 -25 1 -21
          Q3 -20 2 -14 C12 -20 9 -8 19 -13 Q28 -17 21 -10 Q13 -4 21 -5 C32 -8 28 1 18 2
          Q12 4 19 8 C27 16 12 9 14 15 Q16 24 9 17 C4 12 1 23 -5 15 Q-8 13 -14 19
          C-20 23 -13 12 -19 13 Q-29 15 -18 5 C-12 0 -31 7 -29 -1 Q-29 -5 -16 -4Z
          M-13 -9Q-35 -28 -32 -19T-13 -9 M18 12Q35 15 29 20Z M-1 17Q6 35 1 31Z
          M27 -10q13 -10 8 -3Z M-21 18q-8 6 -3 6Z M14 -20q-1 -7 -4 -2Z M-32 4q-7 4 -2 4Z
        `));
      } else if (player.death === "shot") {
        scene.fill(new Path2D("M-4 1Q-2 -7 11 -5C24 -6 20 9 6 8ZM18 -5q3 -4 3 1Z"));
      }
      scene.restore();
    }
    const reach = (fallen || (drawModel && player.stun) ? 1 : 2.7) / light.elevation;
    const scale = scene.getTransform().a;
    scene.shadowColor = `rgba(17,12,39,${0.48 + light.level * 0.35})`;
    scene.shadowOffsetX = -light.x * reach * scale;
    scene.shadowOffsetY = -light.y * reach * scale;
    scene.shadowBlur = scale * 0.62;
    scene.drawImage(c.canvas, -48, -48, 96, 96);
    scene.restore();
  }
}
