// Draws what a player aims with in the Spellslingers arena: the ghost of a placed spell,
// a beam's sight line, the classic crosshair with its power fan, the slingshot's band
// and arc, the charge arc's dots, and the hint under the flamingo's feet. The arena says
// what is being aimed and how; nothing here reads the game or the pointer.

import type { Point } from "./spell_timeline";

// How the player throws: "drag" pulls back like a slingshot, "hold" charges over time
// with a dotted arc, and "classic" is Worms: a crosshair, and a bar that fires when full.
export type AimMode = "drag" | "hold" | "classic";

// How far from the flamingo the classic crosshair sits, in cells.
const CROSSHAIR = 11;

export type Sight = {
  // Pixels a cell of the world is drawn across.
  cell: number;
  // The flamingo aiming, by the cell its feet are in, and the spell it has picked.
  wizard: { x: number; y: number };
  spell: { input: string; effect: string; color: string; sky?: boolean; radius?: number; range?: number | null };
  // The aim, in degrees anticlockwise from pointing right.
  angle: number;
  mode: AimMode;
  // Whether a throw is charging, and its power so far, from 0 to 100.
  charging: boolean;
  power: number;
  // A slingshot pull, in cells, from where the press began to the pointer; `live` once
  // it is long enough to throw.
  pull: { from: Point; to: Point; live: boolean } | null;
  // Where a placed spell would go, whether that is within range, and whether a
  // flamingo landing there would end up in the sea.
  target: { x: number; y: number; inRange: boolean; sinks: boolean } | null;
  placeRange: number;
  // How wide the world is, in cells.
  width: number;
  // The row something dropped from (x, y) comes to rest on.
  dropTo: (x: number, y: number) => number;
  // The flight a throw at `power` would take, a point a step.
  arc: (power: number, steps: number) => Point[];
  // Draws a spell's painted sprite.
  sprite: (id: string, x: number, y: number, size: number, angle?: number) => unknown;
  // Whether to spell out how to throw, for a player's first few.
  teach: boolean;
};

export function drawSight(ctx: CanvasRenderingContext2D, sight: Sight, t: number) {
  const { wizard, spell, mode, charging, pull, power: charged } = sight;
  const s = sight.cell;
  const color = spell.color;
  const ox = (wizard.x + 0.5) * s;
  const oy = (wizard.y - 2) * s;

  if (spell.input === "place") {
    const { target } = sight;
    if (!target) return;
    const ok = target.inRange && !target.sinks;
    ctx.save();
    ctx.setLineDash([6, 6]);
    ctx.lineDashOffset = -t / 40;
    ctx.strokeStyle = "rgba(17,24,39,0.35)";
    ctx.lineWidth = 2;
    if (!spell.sky) {
      ctx.beginPath();
      ctx.arc(ox, (wizard.y - 1) * s, sight.placeRange * s, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    const tint = ok ? color : "#ef4444";
    ctx.globalAlpha = 0.55 + 0.15 * Math.sin(t / 160);
    ctx.fillStyle = tint;
    ctx.strokeStyle = "#111827";
    const px = target.x * s;
    const py = target.y * s;
    if (spell.effect === "slab") {
      // The slab as it will hang: a rounded rock ledge like the painted platforms.
      ctx.fillStyle = ok ? "#d6a27a" : tint;
      ctx.lineWidth = Math.max(2, 0.35 * s);
      ctx.beginPath();
      ctx.roundRect(px - 7.5 * s, py - 0.6 * s, 15 * s, 2.2 * s, 1.1 * s);
      ctx.fill();
      ctx.stroke();
    } else if (spell.effect === "meteors") {
      // Five meteors drop straight down these columns: show each streak and the
      // blast ring where it first meets ground.
      for (const [i, dx] of [-12, -6, 0, 6, 12].entries()) {
        const mx = (Math.max(2, Math.min(sight.width - 3, target.x)) + dx + 0.5) * s;
        const land = sight.dropTo(mx / s, 0) * s;
        ctx.globalAlpha = 0.35;
        ctx.setLineDash([4, 6]);
        ctx.lineDashOffset = t / 25;
        ctx.beginPath();
        ctx.moveTo(mx, 0);
        ctx.lineTo(mx, land);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = 0.3 + 0.12 * Math.sin(t / 160 + i);
        ctx.beginPath();
        ctx.arc(mx, land, (spell.radius ?? 6) * s, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 0.4;
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      sight.sprite("meteors", px, py, 7 * s, Math.PI / 6);
    } else if (spell.effect === "anvil") {
      ctx.fillRect(px - 4 * s, 0, 8 * s, py);
      ctx.globalAlpha = 1;
      sight.sprite("anvil", px, py - 4 * s, 9 * s);
    } else if (spell.effect === "blink") {
      // A ghost of the wizard where it will land.
      const rest = sight.dropTo(target.x, target.y);
      ctx.setLineDash([3, 4]);
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px, rest * s);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.ellipse(px, (rest + 1) * s - 3.8 * s, 2.2 * s, 3.8 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.globalAlpha = 1;
      sight.sprite("blink", px, (rest - 2.8) * s, 8 * s, t / 300);
    }
    ctx.restore();
    if (!ok) {
      ctx.font = "bold 12px ui-sans-serif, system-ui";
      ctx.textAlign = "center";
      ctx.fillStyle = "#b91c1c";
      ctx.fillText(target.inRange ? "Falls in the sea" : "Too far", px, py - 12);
    }
    return;
  }

  const rad = (sight.angle * Math.PI) / 180;
  const dir = [Math.cos(rad), -Math.sin(rad)];

  if (spell.input === "beam") {
    // Beams fly straight, so a straight dashed sight line is honest.
    ctx.save();
    ctx.setLineDash([8, 6]);
    ctx.lineDashOffset = -t / 30;
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.globalAlpha = 0.8;
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    const reach = Math.min(spell.range ?? 45, 45);
    ctx.lineTo(ox + dir[0] * reach * s, oy + dir[1] * reach * s);
    ctx.stroke();
    ctx.restore();
  } else if (mode === "classic") {
    // Worms Armageddon: a crosshair at a set distance, and while firing a fan of
    // dots growing out along the aim, yellow to red. No arc: wind is on the meter only.
    const cx = ox + dir[0] * CROSSHAIR * s;
    const cy = oy + dir[1] * CROSSHAIR * s;
    if (charging) {
      const power = charged / 100;
      const reach = 1.5 + power * (CROSSHAIR - 1.5);
      for (let d = 1.5; d <= reach; d += 0.9) {
        const k = (d - 1.5) / (CROSSHAIR - 1.5);
        ctx.fillStyle = `hsl(${55 - k * 55}, 95%, 52%)`;
        ctx.beginPath();
        ctx.arc(ox + dir[0] * d * s, oy + dir[1] * d * s, (0.35 + k * 0.9) * s, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.save();
    ctx.strokeStyle = "#b91c1c";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cx, cy, 0.9 * s, 0, Math.PI * 2);
    for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      ctx.moveTo(cx + ax * 0.5 * s, cy + ay * 0.5 * s);
      ctx.lineTo(cx + ax * 1.6 * s, cy + ay * 1.6 * s);
    }
    ctx.stroke();
    ctx.restore();
  } else if (pull || (mode === "drag" && !charging)) {
    // Slingshot: the band from where the press began to the pointer, and the arc the
    // throw will fly at exactly this pull's power, wind included, until it meets
    // something. Nothing changes until the pull does, so what you see is what flies.
    if (pull) {
      const [ax, ay] = pull.from;
      const [bx, by] = pull.to;
      ctx.save();
      ctx.strokeStyle = "rgba(17,24,39,0.45)";
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(ax * s, ay * s);
      ctx.lineTo(bx * s, by * s);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = "white";
      ctx.beginPath();
      ctx.arc(ax * s, ay * s, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    if (pull?.live) {
      const power = charged;
      const path = sight.arc(power, 90);
      const dots = path.filter((_, i) => i % 2 === 1);
      ctx.fillStyle = `hsl(${120 - power * 1.2}, 90%, 50%)`;
      ctx.strokeStyle = "rgba(17,24,39,0.55)";
      ctx.lineWidth = 1;
      dots.forEach(([x, y], i) => {
        ctx.globalAlpha = Math.max(0.35, 1 - i / (dots.length * 1.4));
        ctx.beginPath();
        ctx.arc(x * s, y * s, 2.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });
      ctx.globalAlpha = 1;
      // The power, at the end of the band, as a number you can repeat next turn.
      const [bx, by] = pull.to;
      const label = power >= 100 ? "MAX" : `${Math.round(power)}%`;
      ctx.font = "bold 12px ui-sans-serif, system-ui";
      ctx.textAlign = "center";
      ctx.lineWidth = 3;
      ctx.strokeStyle = "white";
      ctx.strokeText(label, bx * s, by * s + 20);
      ctx.fillStyle = "#111827";
      ctx.fillText(label, bx * s, by * s + 20);
    }
  } else {
    // The start of the real arc, wind included: longer while charging, never the landing spot.
    const power = charging ? charged : 45;
    // Every third physics step, so the dots spread out along the arc.
    const dots = sight.arc(power, charging ? 24 : 15).filter((_, i) => i % 3 === 2);
    dots.forEach(([x, y], i) => {
      ctx.globalAlpha = (1 - i / (dots.length + 2)) * (charging ? 1 : 0.6);
      ctx.fillStyle = charging ? `hsl(${120 - power * 1.2}, 90%, 50%)` : color;
      ctx.strokeStyle = "rgba(17,24,39,0.5)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(x * s, y * s, i === 0 ? 3.5 : 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });
    ctx.globalAlpha = 1;
  }

  // The banner meter shows power; the arc dots above take its colour. Full power
  // waits for the release rather than firing itself.
  // Just under the feet, for the first few throws only; the banner says it too.
  if (spell.input === "charge" && sight.teach) {
    const text =
      mode === "classic"
        ? charging
          ? "let go to fire · fires itself when full"
          : "↑ ↓ aim · hold Space or the mouse to fire"
        : mode === "drag" && !(charging && !pull)
        ? charging
          ? "pull further for more power · let go to throw"
          : "press and drag back to aim"
        : charging
          ? "let go to throw · right-click cancels"
          : "hold to charge";
    const y = (wizard.y + 1) * s + 14 + Math.sin(t / 200);
    ctx.font = "bold 11px ui-sans-serif, system-ui";
    ctx.textAlign = "center";
    ctx.lineWidth = 3;
    ctx.strokeStyle = "white";
    ctx.strokeText(text, ox, y);
    ctx.fillStyle = "#111827";
    ctx.fillText(text, ox, y);
  }
}
