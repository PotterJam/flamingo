import { layer, load, type Lighting } from "./office";
import type { Piece, World } from "./protocol";

const atlas = {
  leftDesk: [0, "heavy"], rightDesk: [1, "heavy"], rail: [2, "heavy"], plank: [3, "heavy"],
  keyboard: [4, "heavy"], paper: [5, "flutter"], mug: [6, "heavy"], leg: [7, "heavy"],
  splinter: [8, "scatter"], sliver: [9, "scatter"], keys: [10, "scatter"], chip: [11, "scatter"],
  pane: [12, "scatter"], glint: [13, "scatter"], wedge: [14, "scatter"], corner: [15, "scatter"],
  shard: [16, "scatter"], needle: [17, "scatter"], flake: [18, "scatter"], fleck: [19, "scatter"],
  monitor: [20, "heavy"], headphones: [21, "heavy"], laptop: [22, "heavy"], desktop: [23, "heavy"],
  tray: [24, "heavy"], roller: [25, "heavy"], panel: [26, "heavy"], printout: [27, "flutter"],
  cushion: [28, "heavy"], pillow: [29, "heavy"], spring: [30, "scatter"], foam: [31, "heavy"],
  base: [33, "heavy"], seat: [34, "heavy"], back: [35, "heavy"], leaves: [36, "flutter"],
  pottery: [37, "heavy"], soil: [38, "heavy"], beans: [39, "heavy"], cup: [40, "heavy"],
  notes: [41, "flutter"], tablet: [42, "heavy"],
} as const;

type Fragment = keyof typeof atlas;
type Placement = [fragment: Fragment, x: number, y: number, size: number, angle: number];

const desk: Placement[] = [
  ["plank", -23, -6, 34, 0.16],
  ["rail", 23, 8, 33, 0.72],
  ["rail", 10, -17, 25, -0.2],
  ["leg", -3, 19, 30, 0.34],
  ["keyboard", -29, 14, 21, -0.72],
  ["paper", 36, -13, 19, 0.32],
  ["mug", -4, 4, 17, -0.2],
];
const splitDesk: Placement[] = [
  ["leftDesk", -24, -7, 35, 0.2],
  ["rightDesk", 26, -3, 30, -0.46],
  ["leg", -9, 17, 32, -0.12],
  ["rail", 18, 21, 21, 0.95],
  ["mug", -1, 4, 17, 0.43],
];

const wreckage: Partial<Record<Piece["material"], Placement[]>> = {
  plant: [
    ["soil", 0, 0, 33, 0.1], ["pottery", -13, 7, 19, 0.4], ["pottery", 12, -9, 14, 3.2],
    ["leaves", -9, -12, 24, 0.7], ["leaves", 12, 10, 18, -1.4],
  ],
  espresso: [
    ["beans", -10, -11, 22, -0.3], ["cup", 12, 14, 19, 0.6], ["soil", -16, 3, 20, 0],
    ["roller", -6, 10, 18, 1.2], ["panel", 12, -6, 19, 0.4],
  ],
  studio: [
    ["desktop", -19, -6, 32, 0.14], ["rail", 15, 9, 35, -0.27], ["tablet", 26, -8, 23, 0.45],
    ["notes", -8, 19, 17, 0.6], ["paper", 6, -21, 17, -0.44],
  ],
  hotdesk: [["desktop", -22, -5, 36, 0.3], ["desktop", 23, 3, 31, 2.9], ["rail", 3, 16, 34, -0.1]],
  workstation: [
    ["desktop", -21, -4, 33, 0.24], ["monitor", -14, -20, 29, -0.14], ["monitor", 18, -10, 30, 0.72],
    ["headphones", -35, 14, 18, -0.6], ["laptop", 29, 16, 24, -0.3], ["keyboard", -5, 14, 22, 0.28],
  ],
  copier: [
    ["tray", -13, -12, 33, -0.34], ["roller", 4, 7, 31, 0.4], ["panel", 19, -9, 20, -0.5],
    ["printout", -21, 14, 17, 0.6], ["paper", 15, 27, 19, -0.7], ["paper", -27, -27, 16, 0.3],
  ],
  sofa: [
    ["cushion", -31, -8, 32, 0.25], ["cushion", 24, 13, 38, -0.48], ["pillow", -34, 19, 25, 0.1],
    ["spring", 1, -16, 22, 1], ["spring", 38, -14, 18, -0.2], ["foam", -9, 6, 20, -0.7],
  ],
  chair: [["base", -7, 7, 25, 0.14], ["seat", 11, -6, 19, 0.52], ["back", -13, -12, 20, -0.46]],
};

const chipsByMaterial = {
  plant: ["leaves", "pottery", "soil", "soil"], espresso: ["keys", "pottery", "soil"],
  studio: ["splinter", "notes", "sliver", "chip"], hotdesk: ["splinter", "sliver", "chip"],
  workstation: ["splinter", "sliver", "keys", "shard", "chip"], copier: ["keys", "printout", "keys"],
  sofa: ["foam", "foam", "sliver"], chair: ["keys"],
  desk: ["keys", "sliver", "chip", "splinter", "sliver", "chip"], wood: ["splinter", "sliver", "chip"],
} as const satisfies Record<Exclude<Piece["material"], "glass" | "concrete">, readonly Fragment[]>;

const shards: Fragment[] = ["pane", "glint", "wedge", "corner", "shard", "needle"];
const flecks: Fragment[] = ["shard", "needle", "flake", "fleck"];

const fragments = (p: Piece, id: number, direction: number) => {
  const { material } = p;
  if (material === "concrete") return [];
  let seed = (id + 1) * 7919;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const glass = material === "glass";
  const relative = direction * Math.PI / 180 - Math.atan2(p.s, p.c);
  const dx = Math.cos(relative), dy = Math.sin(relative);
  const count = glass ? 52 : material === "chair" ? 5 : 18;
  const chips: Placement[] = Array.from({ length: count }, (_, i) => {
    const angle = random() * Math.PI * 2;
    const reach = 4 + random() ** 2 * (glass ? 39 : 43);
    const x = (random() - 0.5) * p.w + Math.cos(angle) * reach;
    const y = Math.sin(angle) * reach;
    if (glass) {
      const sprite = shards[i] ?? flecks[i % flecks.length];
      const size = i < 6 ? 12 + random() * 7 : 2 + random() ** 2 * 7;
      const offset = i < 6 ? (i % 2 ? 1 : -1) * (7 + i * 3) : y;
      return [sprite, x, offset, size, random() * Math.PI];
    }
    const sprites = chipsByMaterial[material];
    return [sprites[i % sprites.length], x, y, 4 + random() * 7, angle];
  });
  const parts = material === "desk" ? (id % 2 ? desk : splitDesk) : wreckage[material];
  if (parts) chips.push(...parts);
  return chips.map(([name, x, y, size, angle]) => {
    const [sprite, motion] = atlas[name];
    const paper = motion === "flutter";
    const large = motion !== "scatter" && size > 12;
    const start = Math.min(p.w / 2, Math.max(-p.w / 2, x * 0.68));
    const drift = (large ? 10 : glass ? 43 : 32) * (0.25 + random());
    return {
      sprite,
      paper,
      size,
      start,
      x: x + random() * 5 - 2.5 + dx * drift,
      y: y + random() * 5 - 2.5 + dy * drift,
      angle: angle + random() * 0.5 - 0.25,
      spin: (random() - 0.5) * (large ? 2 : 10),
      lift: paper ? 34 : large ? 9 : 10 + random() * 20,
      duration: paper ? 740 : large ? 260 : 240 + random() * 260,
    };
  });
};

export const createDebris = ({ width, height, pieces }: World, lighting: Lighting) => {
  const floor = layer(width, height);
  floor.imageSmoothingQuality = "high";
  let sheet: HTMLImageElement | undefined;
  load("fragments").then((image) => {
    sheet = image;
  });
  let bursts: { piece: Piece; born: number; parts: ReturnType<typeof fragments> }[] = [];

  const scatter = (id: number, direction: number, animate: boolean) => {
    const piece = pieces[id];
    bursts.push({ piece, born: animate ? performance.now() : -Infinity, parts: fragments(piece, id, direction) });
  };

  const draw = (ctx: CanvasRenderingContext2D) => {
    const image = sheet;
    if (!image) return;
    const now = performance.now();
    for (const burst of bursts) {
      const { piece: p, born } = burst;
      const glass = p.material === "glass";
      burst.parts = burst.parts.filter((part) => {
        const { sprite, size, start, duration } = part;
        const t = Math.min(1, (now - born) / duration);
        const travel = 1 - (1 - t) ** 3;
        const x = start + (part.x - start) * travel;
        const y = part.y * travel;
        const bounce = t >= 0.72 && !part.paper;
        const arc = part.paper ? t : bounce ? (t - 0.72) / 0.28 : t / 0.72;
        const z = 4 * arc * (1 - arc) * part.lift * (bounce ? 0.14 : 1);
        const worldX = p.x + x * p.c - y * p.s;
        const worldY = p.y + x * p.s + y * p.c;
        const target = t === 1 ? floor : ctx;
        target.save();
        target.translate(worldX, worldY - z);
        target.rotate(Math.atan2(p.s, p.c) + part.angle + part.spin * (1 - travel));
        if (t === 1) {
          const light = lighting.at(worldX, worldY).level;
          target.globalAlpha = (glass ? 0.64 : 0.73) + light * 0.26;
          target.shadowColor = "#110e29dc";
          target.shadowOffsetY = size > 12 ? 2 : 1;
          target.shadowBlur = size > 12 ? 2 : 0;
        } else if (glass) {
          target.scale(1, 0.2 + 0.8 * Math.abs(Math.cos(t * Math.PI * 3)));
          if (Math.abs(t - 0.33) < 0.06) target.globalCompositeOperation = "lighter";
        }
        const w = image.width / 4, h = image.height / 11;
        const high = (size * h) / w;
        target.drawImage(image, (sprite % 4) * w, Math.floor(sprite / 4) * h, w, h, -size / 2, -high / 2, size, high);
        if (glass && sprite === atlas.glint[0]) {
          target.globalCompositeOperation = "lighter";
          target.fillStyle = "#b7f5ff";
          target.fillRect(-size * 0.21, -0.5, size * 0.38, 1);
        }
        target.restore();
        return t < 1;
      });
    }
    bursts = bursts.filter((burst) => burst.parts.length);
    ctx.drawImage(floor.canvas, 0, 0);
  };

  const clear = () => {
    bursts = [];
    floor.clearRect(0, 0, width, height);
  };
  return { scatter, draw, clear };
};
