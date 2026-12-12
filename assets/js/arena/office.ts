import type { World } from "./protocol";
import { solid } from "./rules";

export const layer = (width: number, height: number) =>
  Object.assign(document.createElement("canvas"), { width, height }).getContext("2d")!;

const load = (name: string) => {
  const image = new Image();
  image.src = `/images/arena/${name}.png`;
  return image.decode().then(() => image);
};

export type Lighting = ReturnType<typeof office>["lighting"];

export function office(world: World) {
  const { width, height, cell } = world;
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
  const cells: number[][] = [];
  world.walls.forEach((row, j) => {
    for (let i = 0; i < row.length; i++)
      if (solid(world, i, j)) {
        cells.push([i, j]);
        walls.fillRect(i * cell, j * cell, cell, cell);
      }
  });
  const names = ["floor-carpet", "floor-stone", "wall-concrete", "wall-wood", "desk", "plant"];
  let stopped = false;
  Promise.all(names.map(load))
    .then(([carpet, stone, concrete, wood, desk, plant]) => {
      if (stopped) return;
      function tile(ctx: CanvasRenderingContext2D, img: HTMLImageElement, h: number) {
        const pattern = ctx.createPattern(img, "repeat")!;
        pattern.setTransform(new DOMMatrix().scale(60 / img.width, h / img.height));
        return pattern;
      }
      floor.fillStyle = tile(floor, carpet, 60);
      floor.fillRect(0, 0, width, height);
      floor.fillStyle = tile(floor, stone, 60);
      floor.fillRect(0, 9 * cell, width, 5 * cell);
      floor.fillRect(38 * cell, 25 * cell, width, height);
      const masonry = tile(walls, concrete, cell),
        panel = tile(walls, wood, cell);
      const furniture = layer(width, height);
      for (const [i, j] of cells) {
        const x = i * cell,
          y = j * cell;
        const left = solid(world, i - 1, j),
          right = solid(world, i + 1, j),
          up = solid(world, i, j - 1),
          down = solid(world, i, j + 1);
        const vertical = (up || down) && !left && !right;
        walls.save();
        if (vertical) {
          walls.translate(x + cell, 0);
          walls.rotate(Math.PI / 2);
          walls.fillStyle = i > 0 && i < world.walls[j].length - 1 ? panel : masonry;
          walls.fillRect(y, 0, cell, cell);
        } else {
          walls.fillStyle = masonry;
          walls.fillRect(x, y, cell, cell);
        }
        walls.restore();
        if (!left && !right && !up && !down) furniture.drawImage(plant, x - 6, y - 6, cell + 12, cell + 12);
        if (!left && right && down && solid(world, i + 1, j + 1) && !up && j > 0) {
          let n = 2;
          while (solid(world, i + n, j) && solid(world, i + n, j + 1)) n++;
          furniture.drawImage(desk, x, y, n * cell, 2 * cell);
        }
        if (left && right && !down && !up && (i + j) % 9 === 4) lamps.push([x + cell / 2, y + cell - 5]);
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
      furniture.globalCompositeOperation = "source-atop";
      furniture.fillStyle = "#10173c66";
      furniture.fillRect(0, 0, width, height);
      walls.drawImage(furniture.canvas, 0, 0);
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
