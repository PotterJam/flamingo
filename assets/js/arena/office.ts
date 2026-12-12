import type { World } from "./protocol";

export const layer = (width: number, height: number) =>
  Object.assign(document.createElement("canvas"), { width, height }).getContext("2d")!;

export const load = (name: string) => {
  const image = new Image();
  image.src = `/images/arena/${name}.png`;
  return image.decode().then(() => image);
};

export type Lighting = ReturnType<typeof office>["lighting"];

export function office(world: World) {
  const { width, height, pieces } = world;
  const floor = layer(width, height),
    walls = layer(width, height),
    spill = layer(width, height);
  let lights: HTMLCanvasElement | null = null;
  const lamps: number[][] = [];
  const radius = 134;
  const lighting = {
    spill: spill.canvas,
    at(x: number, y: number) {
      let dx = -0.12,
        dy = -1,
        strength = 0;
      for (const [a, b] of lamps) {
        const u = a - x,
          v = b - y;
        if (v > 0 || v < -radius) continue;
        const power = Math.min(1, (36 - (v * 94) / radius - Math.abs(u)) / 24) * (1 - Math.hypot(u, v) / radius);
        if (power > strength && Math.abs(u) < 130 && Math.hypot(u, v) < radius) {
          strength = power;
          const weight = Math.min(1, power * 2);
          dx = -0.12 * (1 - weight) + (u / 48) * weight;
          dy = -1 + (v / 48 + 0.9) * weight;
        }
      }
      const length = Math.hypot(dx, dy);
      return {
        x: dx / length,
        y: dy / length,
        elevation: 0.483 + strength * 0.86,
        level: Math.min(1, 0.312 + strength),
      };
    },
  };
  floor.fillStyle = "#484760";
  floor.fillRect(0, 0, width, height);
  walls.fillStyle = "#232338";
  const names = ["floor-carpet", "floor-stone", "wall-concrete", "sunlight"];
  let stopped = false;
  Promise.all(names.map(load))
    .then(([carpet, stone, concrete, sunlight]) => {
      if (stopped) return;
      function tile(ctx: CanvasRenderingContext2D, img: HTMLImageElement, h: number) {
        const pattern = ctx.createPattern(img, "repeat")!;
        pattern.setTransform(new DOMMatrix().scale(60 / img.width, h / img.height));
        return pattern;
      }
      for (const { texture, points } of world.floors) {
        floor.fillStyle = tile(floor, { carpet, stone }[texture], 60);
        floor.beginPath();
        for (const [x, y] of points) floor.lineTo(x, y);
        floor.fill();
      }
      for (const { at, angle, size: [w, h] } of world.decals) {
        floor.save();
        floor.translate(...at);
        floor.rotate(angle * Math.PI / 180);
        floor.drawImage(sunlight, -w / 2, -h / 2, w, h);
        floor.restore();
      }
      for (const { material, x, y, c, s, w, h } of pieces) {
        if (material !== "concrete") continue;
        walls.save();
        walls.transform(c, s, -s, c, x, y);
        walls.translate(-w / 2, -h / 2);
        walls.fillStyle = tile(walls, concrete, h);
        walls.fillRect(0, 0, w, h);
        if (s === 0 && w >= 180 && y < height - h) {
          const count = Math.round(w / 270);
          for (let i = 0; i < count; i++) lamps.push([x - w / 2 + (i + 0.5) * w / count, y + h / 2 - 5]);
        }
        walls.restore();
      }
      const shade = layer(width, height);
      shade.drawImage(walls.canvas, 0, 0);
      for (let n = 1; n <= 32; n *= 2) shade.drawImage(shade.canvas, n * 0.12, n);
      shade.globalCompositeOperation = "source-in";
      shade.fillStyle = "#262649";
      shade.fillRect(0, 0, width, height);
      floor.globalAlpha = 0.36;
      floor.drawImage(shade.canvas, 0, 0);
      floor.globalAlpha = 1;
      floor.save();
      floor.shadowColor = "#0c0f2eaa";
      floor.shadowBlur = 13;
      floor.shadowOffsetY = 5;
      floor.drawImage(walls.canvas, 0, 0);
      floor.restore();
      let seed = 21;
      const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      for (const ctx of [floor, walls]) {
        ctx.save();
        ctx.globalCompositeOperation = "source-atop";
        for (let i = 0; i < 45000; i++) {
          const x = random() * width,
            y = random() * height;
          ctx.globalAlpha = 0.08 * random();
          ctx.strokeStyle = random() > 0.5 ? "#fff2db" : "#25294c";
          ctx.lineWidth = random() * 3;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + random() * 25, y + random() * 3);
          ctx.stroke();
        }
        ctx.globalAlpha = ctx === floor ? 0.64 : 0.48;
        ctx.fillStyle = "#10173c";
        ctx.fillRect(0, 0, width, height);
        ctx.restore();
      }
      const glow = layer(width / 2, height / 2);
      glow.scale(0.5, 0.5);
      glow.fillStyle = "black";
      glow.fillRect(0, 0, width, height);
      for (const [x, y] of lamps) {
        const g = spill.createRadialGradient(x, y, 0, x, y, radius);
        g.addColorStop(0, "#ffcc83");
        g.addColorStop(0.55, "#ff97496a");
        g.addColorStop(1, "#ff985000");
        spill.fillStyle = g;
        spill.beginPath();
        spill.moveTo(x - 24, y);
        spill.lineTo(x + 24, y);
        spill.lineTo(x + 118, y + radius);
        spill.lineTo(x - 118, y + radius);
        spill.fill();
        walls.fillStyle = "#353144";
        walls.fillRect(x - 26, y - 6, 52, 12);
        walls.fillStyle = "#ffb247";
        walls.fillRect(x - 22, y - 3, 44, 6);
        walls.fillStyle = "#fffdda";
        walls.fillRect(x - 19, y - 2, 38, 4);
        glow.save();
        glow.translate(x, y);
        glow.scale(1.65, 1);
        const bloom = glow.createRadialGradient(0, 0, 0, 0, 0, 44);
        ["white", "white", "#ffec00", "#af2600", "#350000", "black"].forEach((color, i) =>
          bloom.addColorStop([0, 0.065, 0.12, 0.28, 0.65, 1][i], color),
        );
        glow.fillStyle = bloom;
        glow.fillRect(-44, -44, 88, 88);
        glow.restore();
      }
      spill.globalCompositeOperation = "source-atop";
      for (let i = 0; i < 9500; i++) {
        const x = random() * width,
          y = random() * height;
        spill.strokeStyle = random() > 0.5 ? "#603955" : "#fff2be";
        spill.globalAlpha = 0.04 + random() * 0.18;
        spill.lineWidth = random() ** 2 * 18 + 1;
        spill.beginPath();
        spill.moveTo(x, y);
        spill.lineTo(x + random() * 85, y - random() * 10);
        spill.stroke();
      }
      floor.globalCompositeOperation = "screen";
      floor.globalAlpha = 0.69;
      floor.drawImage(spill.canvas, 0, 0);
      floor.globalCompositeOperation = "soft-light";
      floor.globalAlpha = 0.25;
      floor.fillStyle = "#ff8936";
      floor.fillRect(0, 0, width, height);
      spill.globalCompositeOperation = "destination-in";
      spill.globalAlpha = 0.42;
      spill.fillStyle = "black";
      spill.fillRect(0, 0, width, height);
      lights = glow.canvas;
    })
    .catch((error) => console.error("Arena office textures unavailable", error));
  return {
    floor: floor.canvas,
    walls: walls.canvas,
    get glow() {
      return lights;
    },
    lighting,
    stop() {
      stopped = true;
    },
  };
}
