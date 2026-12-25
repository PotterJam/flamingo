import { characterAccent } from "./characters";
import type { Effects } from "./effects";
import { layer } from "./office";
import type { Player, World } from "./protocol";
import { drawEdgePulse, drawMapPulse } from "./pulse";
import type { Position } from "./rules";
import type { Scene } from "./scene";

const MARGIN = 16;
const HUD_SCALE = 4;
const CROSSHAIR = 11.5;
const CROSSHAIR_GAP = 4.5;
const MAGAZINE_HEIGHT = 58;

const bullet = new Path2D("M0 -3V-8Q0 -11 3 -13Q6 -11 6 -8V-3ZM0 -2H6V0H0Z");

const readStyle = (ctx: CanvasRenderingContext2D) => {
  const css = getComputedStyle(ctx.canvas);
  const token = (name: string) => css.getPropertyValue(`--arena-${name}`).trim();
  const count = token("count");

  ctx.save();
  ctx.font = count;
  const countScale = MAGAZINE_HEIGHT / ctx.measureText("0").actualBoundingBoxAscent;
  ctx.restore();

  return {
    ink: token("ink"),
    ivory: token("ivory"),
    amber: token("amber"),
    name: `900 12px ${token("face")}`,
    warning: token("warning"),
    empty: token("empty"),
    wall: token("wall"),
    count,
    countScale,
  };
};

type Style = ReturnType<typeof readStyle>;

const drawHint = (ctx: CanvasRenderingContext2D, style: Style, key: string, label: string, color = style.ivory) => {
  const width = key.length > 1 ? 44 : 18;
  ctx.save();
  ctx.scale(2 / 3, 2 / 3);
  ctx.font = style.name;
  ctx.fillStyle = color;
  ctx.strokeStyle = style.ink;
  ctx.lineWidth = 3;
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.roundRect(-9, -17, width, 17, 3);
  ctx.stroke();
  ctx.fill();
  ctx.strokeText(label, width - 4, -4);
  ctx.fillText(label, width - 4, -4);
  ctx.shadowColor = "transparent";
  ctx.fillStyle = style.ink;
  ctx.textAlign = "center";
  ctx.fillText(key, width / 2 - 9, -4);
  ctx.restore();
};

const drawMagazine = (ctx: CanvasRenderingContext2D, world: World, own: Player, icon: HTMLImageElement | HTMLCanvasElement, style: Style) => {
  const { magazine } = world[own.weapon];
  const loading = own.reloading > 0;
  const accent = loading || own.ammo <= 2 ? style.warning : style.amber;

  ctx.save();
  ctx.translate(MARGIN + 5, -MARGIN);
  ctx.transform(1, 0, -0.2, 1, 0, 0);

  ctx.save();
  ctx.textAlign = "center";
  ctx.letterSpacing = "-4px";
  ctx.font = style.count;
  ctx.scale(1, style.countScale);
  ctx.fillStyle = accent;
  ctx.fillText(String(own.ammo).padStart(2, "0"), 35, 0, 76);
  ctx.restore();

  if (icon.width) ctx.drawImage(icon, 83, -MAGAZINE_HEIGHT, 76, MAGAZINE_HEIGHT - 16);

  ctx.translate(83, 0);
  ctx.scale(8 / magazine, 1);
  const filled = loading ? Math.floor((1 - own.reloading / world.pistol.reload) * magazine) : own.ammo;
  for (let i = 0; i < magazine; i++) {
    ctx.fillStyle = i < filled ? accent : style.empty;
    ctx.fill(bullet);
    ctx.translate(10, 0);
  }
  ctx.restore();
};

const createCrosshair = (style: Style) => {
  const cursor = document.querySelector<HTMLCanvasElement>("#arena-crosshair")!;
  const centre = CROSSHAIR + 1;
  cursor.width = cursor.height = centre * 2 * HUD_SCALE;
  const ctx = cursor.getContext("2d")!;
  ctx.scale(HUD_SCALE, HUD_SCALE);
  ctx.translate(centre, centre);
  ctx.beginPath();
  for (const [dx, dy] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ]) {
    ctx.moveTo(dx * CROSSHAIR_GAP, dy * CROSSHAIR_GAP);
    ctx.lineTo(dx * CROSSHAIR, dy * CROSSHAIR);
  }

  ctx.lineWidth = 1.5;
  ctx.lineCap = "round";
  ctx.strokeStyle = style.amber;
  ctx.stroke();

  return (mouse: Position, spectating: boolean, view: World["view"]) => {
    cursor.toggleAttribute("hidden", spectating);
    if (spectating) return;

    const x = 100 / view.width;
    const y = 100 / view.height;
    cursor.style.width = `${centre * 2 * x}vw`;
    cursor.style.height = `${centre * 2 * y}vh`;
    cursor.style.translate = `${(mouse.x - centre) * x}vw ${(mouse.y - centre) * y}vh`;
  };
};

export type Hud = Player | { roster: Player[]; visible: Player[] } | null;

export const createHud = (ctx: CanvasRenderingContext2D, world: World, scene: Scene) => {
  const style = readStyle(ctx);
  const crosshair = createCrosshair(style);
  const pistol = new Image();
  pistol.src = "/assets/arena/pistol.webp";

  const scale = 120 / world.width;
  const width = world.width * scale;
  const height = world.height * scale;
  const map = layer(width * HUD_SCALE, height * HUD_SCALE);
  map.fillStyle = style.wall;
  map.scale(scale * HUD_SCALE, scale * HUD_SCALE);
  let mapped: World["pieces"];

  return (hud: Hud, aim: number, mouse: Position, view: World["view"], camera: Position & World["view"], effects: Effects) => {
    const spectator = hud !== null && "roster" in hud;
    crosshair(mouse, spectator, view);

    if (spectator) {
      ctx.save();
      ctx.font = style.name;
      ctx.textAlign = "center";
      ctx.strokeStyle = style.ink;
      ctx.lineWidth = 3;
      ctx.lineJoin = "round";

      for (const player of hud.visible) {
        if (!player.alive) continue;
        const x = (player.x - camera.x) * view.width / camera.width;
        const y = (player.y - camera.y) * view.height / camera.height;
        if (x < 0 || y < 0 || x > view.width || y > view.height) continue;

        const name = document.getElementById(`scores-${player.id}`)?.querySelector("span")?.textContent;
        if (!name) continue;

        const top = y - (world.radius + 10) * view.height / camera.height - 4;
        ctx.fillStyle = characterAccent(player.animal);
        ctx.strokeText(name, x, top, 120);
        ctx.fillText(name, x, top, 120);
      }
      ctx.restore();
    }

    if (hud && !spectator) {
      const from = { x: hud.x - camera.x, y: hud.y - camera.y };
      for (const { x, y, age } of effects.pulses) {
        drawEdgePulse(ctx, from, { x: x - camera.x, y: y - camera.y }, view, age);
      }
    }

    if (hud) {
      const density = ctx.getTransform().a;
      ctx.translate(0, view.height);
      ctx.shadowColor = style.ink;

      if (!spectator) {
        ctx.save();
        ctx.shadowBlur = 4 * density;
        ctx.shadowOffsetY = 2 * density;
        ctx.imageSmoothingQuality = "high";
        if (hud.weapon !== "fists") drawMagazine(ctx, world, hud, scene[hud.weapon]()?.icon ?? pistol, style);

        const grenade = scene.grenade()?.icon ?? scene.fallbackGrenade;
        const grenadeRight = MARGIN + 234;
        if (hud.grenades && grenade.width) {
          ctx.drawImage(grenade, grenadeRight - 45, -MARGIN - 55, 45, 54);
        }

        if (!hud.stun) {
          ctx.translate(hud.weapon === "fists" ? MARGIN + 6 : grenadeRight + 18, -MARGIN);
          if (hud.grenades) {
            drawHint(ctx, style, "F", "THROW GRENADE");
            ctx.translate(0, -17);
          }

          if (!hud.dash) {
            drawHint(ctx, style, "SPACE", "DASH");
            ctx.translate(0, -17);
          }

          if (hud.weapon === "shotgun") {
            drawHint(ctx, style, "Q", "THROW GUN", hud.ammo ? style.ivory : style.warning);
          } else if (hud.weapon === "pistol" && !hud.reloading && hud.ammo < world.pistol.magazine) {
            drawHint(ctx, style, "R", "RELOAD");
          }
        }
        ctx.restore();
      }

      if (mapped !== world.pieces) {
        mapped = world.pieces;
        map.clearRect(0, 0, world.width, world.height);
        for (const { x, y, w, h, c, s, material } of mapped) {
          if (material !== "concrete" && material !== "glass" && material !== "wood") continue;
          map.save();
          map.transform(c, s, -s, c, x, y);
          map.fillRect(-w / 2, -h / 2, w, h);
          map.restore();
        }
      }

      ctx.save();
      ctx.translate(view.width - MARGIN - width, -MARGIN - height);
      ctx.shadowBlur = 3 * density;
      ctx.drawImage(map.canvas, 0, 0, width, height);
      ctx.strokeStyle = style.ink;
      ctx.lineWidth = 2;

      if (spectator) {
        for (const player of hud.roster) {
          if (!player.alive) continue;
          ctx.fillStyle = characterAccent(player.animal);
          ctx.beginPath();
          ctx.arc(player.x * scale, player.y * scale, 3, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fill();
        }
        ctx.restore();
        return;
      }

      for (const { x, y, age } of effects.pulses) {
        drawMapPulse(ctx, { x: x * scale, y: y * scale }, age);
      }

      ctx.translate(hud.x * scale, hud.y * scale);
      ctx.rotate(aim);
      ctx.beginPath();
      ctx.moveTo(6, 0);
      ctx.lineTo(-4, 4);
      ctx.lineTo(-2, 0);
      ctx.lineTo(-4, -4);
      ctx.closePath();
      ctx.stroke();
      ctx.fillStyle = style.amber;
      ctx.fill();
      ctx.restore();
    }
  };
};
