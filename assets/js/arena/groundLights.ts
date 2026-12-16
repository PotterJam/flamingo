import { layer } from "./office";
import type { World } from "./protocol";

const colours = ["#ff2544", "#ffb51b", "#0bed94", "#298aff", "#ee4aff"];

export const createGroundLights = (decals: World["decals"]) => {
  const strings = decals.filter(d => d.sprite === "festoon");
  const runway = decals.filter(d => d.sprite === "runway-light");
  if (!strings.length && !runway.length) return;

  const radius = 60;
  const makeHalo = (colour: string) => {
    const halo = layer(radius * 2, radius * 2);
    const glow = halo.createRadialGradient(radius, radius, 0, radius, radius, radius);
    glow.addColorStop(0, "white");
    glow.addColorStop(0.06, colour);
    glow.addColorStop(0.18, colour + "9a");
    glow.addColorStop(0.56, colour + "4a");
    glow.addColorStop(1, colour + "00");
    halo.fillStyle = glow;
    halo.fillRect(0, 0, radius * 2, radius * 2);
    return halo.canvas;
  };

  const halos = colours.map(makeHalo);
  const amber = makeHalo("#ff9018");
  const bulbs = strings.flatMap(({ at: [x, y], angle, size: [width] }, row) => {
    const a = angle * Math.PI / 180;
    return Array.from({ length: 6 }, (_, i) => {
      const t = (i + 0.5) / 3 - 1;
      const u = width * t / 2, v = 14 - 24 * t * t;
      return {
        x: x + u * Math.cos(a) - v * Math.sin(a),
        y: y + u * Math.sin(a) + v * Math.cos(a),
        halo: halos[(row + i) % halos.length],
        brightness: (time: number) => 0.68 + 0.32 * Math.sin(time * 3 + row * 1.7 + i * 2.4),
      };
    });
  });

  for (const { at: [x, y] } of runway) {
    bulbs.push({
      x, y, halo: amber,
      brightness: time => 0.22 + 0.78 * Math.max(0, Math.cos(time * 5 - y * Math.PI / 192)) ** 3,
    });
  }

  const draw = (ctx: CanvasRenderingContext2D, camera: World["view"] & { x: number; y: number }, time: number | null) => {
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    for (const { x, y, halo, brightness } of bulbs) {
      if (x < camera.x - radius || x > camera.x + camera.width + radius ||
          y < camera.y - radius || y > camera.y + camera.height + radius) continue;
      ctx.globalAlpha = time === null ? 0.68 : brightness(time);
      ctx.drawImage(halo, x - radius, y - radius);
    }
    ctx.restore();
  };
  return Object.assign(draw, { bulbs });
};
