import { layer, type Lighting } from "./office";
import type { Level, Piece } from "./protocol";
import type { Textures } from "./textures";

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
  notes: [41, "flutter"], tablet: [42, "heavy"], china: [43, "heavy"], rim: [44, "heavy"],
  tap: [45, "heavy"], book: [46, "heavy"], pawn: [47, "heavy"], paperCup: [48, "heavy"],
  paint: [49, "scatter"], teal: [50, "heavy"], ivory: [51, "heavy"], plaster: [52, "scatter"], board: [53, "heavy"],
  bough: [56, "heavy"], star: [57, "heavy"], bauble: [58, "scatter"], bow: [59, "flutter"],
  wrapping: [60, "flutter"], teddy: [61, "heavy"], quilt: [62, "heavy"], turkey: [63, "heavy"],
  casing: [64, "heavy"], cog: [65, "heavy"], spool: [66, "heavy"], rollers: [67, "heavy"],
  train: [68, "heavy"], soldier: [69, "heavy"], runner: [70, "heavy"], sack: [71, "heavy"],
  reins: [72, "heavy"], bells: [73, "heavy"], straw: [74, "flutter"], carrots: [75, "heavy"],
  steel: [76, "heavy"], piston: [77, "heavy"], biscuit: [78, "scatter"], saucepan: [79, "heavy"],
  blueprint: [80, "flutter"], spanner: [81, "heavy"], roll: [82, "heavy"], parcel: [83, "heavy"],
  car: [84, "heavy"], tyre: [85, "scatter"], plane: [86, "heavy"], wing: [87, "heavy"],
} as const;

type Fragment = keyof typeof atlas;
type Placement = [fragment: Fragment, x: number, y: number, size: number, angle: number];

const table: Placement[] = [["plank", -16, -6, 31, 0.16], ["leg", 12, 9, 30, 0.34]];
const desk: Placement[] = [
  ...table, ["desktop", 23, -7, 32, -0.46], ["monitor", -6, -17, 35, -0.2], ["keyboard", -19, 14, 21, -0.72],
];
const bowl: Placement[] = [["rim", -9, 6, 23, 0.4], ["china", 9, 3, 18, -0.7]];

const belt: Placement[] = [
  ["rollers", -78, -9, 58, 0.2], ["rollers", 62, 18, 52, -0.7], ["casing", 95, -17, 30, 2],
  ["steel", -30, 26, 67, 0.1], ["cog", -1, -22, 24, 0.6],
];

const wreckage: Partial<Record<Piece["material"], Placement[]>> = {
  basin: [...bowl, ["tap", 4, -12, 15, 0.2]],
  toilet: [...bowl, ["rim", 4, -12, 21, 3.1]],
  desk, workstation: desk,
  "coffee-table": [...table, ["book", 9, -9, 19, 0.3], ["mug", -9, 11, 16, 0.2]],
  "lunch-table": [...table, ...bowl, ["mug", 15, -12, 16, 0.4]],
  "coffee-station": [...table, ["paperCup", 11, -10, 16, 0.3], ["paperCup", -19, 9, 15, -1]],
  "chess-table": [...table, ["board", 3, -9, 29, 0.4], ["pawn", -11, 8, 12, -1]],
  "conference-hub": [...table, ["tablet", 15, -10, 19, 0.5], ["panel", -14, 12, 17, 0.1]],
  "drafting-table": [...table, ["leftDesk", 19, -12, 32, 0.2], ["notes", -12, 10, 18, 0.4]],
  bookcase: [...table, ["book", -24, 11, 21, 0.4], ["book", 15, -9, 18, -0.5]],
  bistro: [["laptop", 14, -12, 28, 0.4], ["plank", -12, 8, 30, -0.2], ["mug", -19, -11, 15, 0.7]],
  beanbag: [["teal", -8, 6, 33, 0.3], ["foam", 15, -8, 24, -0.5]],
  pouf: [["cushion", 8, -6, 33, 0.2], ["foam", -17, 10, 24, -0.4]],
  cars: [...belt, ["car", 31, -11, 42, 0.7], ["tyre", -43, 5, 20, 1]],
  bears: [...belt, ["teddy", 29, -9, 43, -0.4], ["foam", -39, 8, 27, 0.4]],
  planes: [...belt, ["plane", 35, -13, 46, -0.8], ["wing", -37, 2, 26, 0.2]],
  plans: [["blueprint", 7, 8, 45, -0.2], ["plank", -35, -8, 41, 0.5], ["rail", 38, -13, 38, 1]],
  toolbox: [["spanner", 23, 6, 37, -1], ["steel", -16, -6, 47, 0.5], ["cog", -28, 17, 21, 1]],
  wrapping: [["roll", -30, 8, 41, 0.3], ["bow", 9, 11, 27, 1], ["plank", 33, -13, 45, -0.2]],
  rack: [
    ["casing", -39, -13, 62, 0.1], ["parcel", -52, 14, 34, 0.4], ["wrapping", 14, -20, 36, 2],
    ["parcel", 41, 12, 40, -0.6], ["steel", 65, -14, 41, 1], ["bow", -7, 21, 22, 0.5],
  ],
  tack: [["reins", -25, 5, 43, 0.6], ["bells", 24, 9, 38, -1], ["rail", 0, -16, 46, -0.2]],
  hay: [["straw", -17, -9, 38, 1], ["carrots", 16, 13, 33, 0.6], ["straw", 22, -16, 29, 0.4]],
  press: [
    ["steel", -31, -12, 46, 0.2], ["piston", 14, 4, 56, -0.8], ["cog", -13, 24, 32, 0.4],
    ["steel", 33, -23, 28, 1.7],
  ],
  baking: [
    ["saucepan", -25, 8, 35, 0.34], ["biscuit", 8, -9, 25, -0.6], ["plank", 26, 20, 42, 0.3],
    ["rail", -20, -22, 41, -0.25],
  ],
  fir: [
    ["bough", -28, -20, 50, 0.45], ["bough", 31, 9, 46, 2.5], ["bough", -12, 31, 38, 1.8],
    ["star", 4, -12, 32, 0.45], ["bauble", -29, 6, 18, 0.3],
  ],
  gifts: [["wrapping", -14, -9, 32, 0.3], ["bow", 15, -10, 23, 1], ["teddy", 6, 14, 31, 0.5]],
  bed: [
    ["quilt", 25, 11, 58, 0.4], ["pillow", -39, -20, 42, -0.3], ["rail", -23, 24, 51, -0.6],
    ["spring", -6, -8, 26, 1.1], ["plank", 31, -27, 44, 0.2],
  ],
  feast: [
    ["plank", -36, 19, 60, -0.25], ["rail", 39, -23, 49, 0.6], ["turkey", -9, -17, 44, 0.3],
    ["cup", 23, 25, 24, -0.7], ["leg", 48, 9, 45, 1.2],
  ],
  conveyor: [
    ["rollers", -31, -9, 54, 0.2], ["rollers", 22, 16, 46, -0.7], ["casing", 40, -10, 32, 2],
    ["wrapping", -11, 21, 24, 1.3], ["bow", 6, -12, 23, 0.5],
  ],
  toys: [
    ["plank", 21, 15, 51, -0.3], ["train", 12, -18, 35, 0.35], ["soldier", -29, 1, 45, -1],
    ["leg", -12, 27, 33, 1.2],
  ],
  wrapper: [["casing", -22, 8, 41, 0.2], ["cog", 21, 16, 31, 0.5], ["spool", 6, -24, 42, -0.7]],
  sleigh: [
    ["runner", -30, 20, 62, 0.3], ["sack", 29, -26, 56, 0.4], ["cushion", -41, -18, 40, 0.7],
    ["runner", 39, 19, 46, 2.8], ["bow", -5, -6, 25, 1.2],
  ],
  plant: [
    ["soil", 0, 0, 33, 0.1], ["pottery", -13, 7, 19, 0.4], ["pottery", 12, -9, 14, 3.2],
    ["leaves", -9, -12, 24, 0.7], ["leaves", 12, 10, 18, -1.4],
  ],
  espresso: [
    ["beans", -10, -11, 22, -0.3], ["cup", 12, 14, 19, 0.6],
    ["roller", -6, 10, 18, 1.2], ["panel", 12, -6, 19, 0.4],
  ],
  studio: [...table, ["laptop", -8, -13, 31, 0.23], ["mug", 19, -12, 16, -0.4]],
  hotdesk: [["desktop", -22, -5, 36, 0.3], ["desktop", 23, 3, 31, 2.9], ["rail", 3, 16, 34, -0.1]],
  copier: [
    ["tray", -13, -12, 33, -0.34], ["roller", 4, 7, 31, 0.4], ["panel", 19, -9, 20, -0.5],
    ["printout", -21, 14, 17, 0.6], ["paper", 15, 27, 19, -0.7], ["paper", -27, -27, 16, 0.3],
  ],
  banquette: [["rail", -16, -6, 38, 0.12], ["cushion", 22, 10, 34, -0.34], ["foam", -9, 5, 22, -0.25]],
  "terrace-seat": [["rail", 15, -7, 40, -0.1], ["ivory", -19, 7, 32, 0.21], ["ivory", 12, 9, 24, -0.38]],
  sofa: [
    ["teal", -31, -8, 32, 0.25], ["teal", 24, 13, 38, -0.48], ["pillow", -34, 19, 25, 0.1],
    ["spring", 1, -16, 22, 1], ["spring", 38, -14, 18, -0.2], ["foam", -9, 6, 20, -0.7],
  ],
  chair: [["base", -7, 7, 25, 0.14], ["seat", 11, -6, 19, 0.52], ["back", -13, -12, 20, -0.46]],
};

const chipsByMaterial = {
  basin: ["china", "rim"], toilet: ["rim", "china"],
  "coffee-table": ["splinter", "china", "chip"], "lunch-table": ["china", "rim", "chip"],
  "chess-table": ["pawn", "chip", "pawn"], "coffee-station": ["paper", "chip", "sliver"],
  "conference-hub": ["panel", "chip", "sliver"], bookcase: ["paper", "chip", "sliver"],
  "drafting-table": ["notes", "paper", "splinter"],
  "terrace-seat": ["foam", "sliver"],
  bistro: ["keys", "sliver", "splinter"], beanbag: ["foam"], pouf: ["foam"],
  plant: ["leaves", "pottery", "soil", "soil"], espresso: ["roller", "china", "panel"],
  studio: ["splinter", "keys", "sliver", "chip"], hotdesk: ["splinter", "sliver", "chip"],
  workstation: ["splinter", "sliver", "keys", "chip"], copier: ["keys", "printout", "keys"],
  sofa: ["foam", "foam", "sliver"], banquette: ["foam", "sliver"], chair: ["keys"],
  desk: ["keys", "sliver", "chip", "splinter"], wood: ["paint", "plaster", "paint", "sliver"],
  plans: ["splinter", "paper", "sliver"], toolbox: ["steel", "cog"],
  wrapping: ["wrapping", "bow", "chip"], rack: ["steel", "wrapping", "bow"],
  cars: ["tyre", "casing", "cog"], bears: ["foam", "casing", "cog"], planes: ["wing", "casing", "cog"],
  tack: ["sliver", "bells", "chip"], hay: ["straw", "straw", "carrots"],
  press: ["cog", "steel", "casing"], baking: ["splinter", "chip", "biscuit"],
  fir: ["bauble", "bough", "splinter"], gifts: ["wrapping", "bow"], bed: ["foam", "sliver", "quilt"],
  feast: ["china", "sliver", "chip"], conveyor: ["casing", "cog", "wrapping"],
  toys: ["splinter", "chip", "cog"], wrapper: ["cog", "casing", "bow"], sleigh: ["splinter", "wrapping", "chip"],
} as const satisfies Record<Exclude<Piece["material"], "glass" | "concrete">, readonly Fragment[]>;

const shards: Fragment[] = ["pane", "glint", "wedge", "corner", "shard", "needle"];
const flecks: Fragment[] = ["shard", "needle", "flake", "fleck"];

const fragments = (p: Piece, id: number, direction: number, level: string) => {
  const { material } = p;
  if (material === "concrete") return [];
  let seed = (id + 1) * 7919;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const glass = material === "glass";
  const relative = direction * Math.PI / 180 - Math.atan2(p.s, p.c);
  const dx = Math.cos(relative), dy = Math.sin(relative);
  const porcelain = material === "basin" || material === "toilet";
  const count = glass ? 52 : material === "chair" ? 5 : porcelain ? 7 : 18;
  const chips: Placement[] = Array.from({ length: count }, (_, i) => {
    const angle = random() * Math.PI * 2;
    const reach = 4 + random() ** 2 * (glass ? 39 : porcelain ? 17 : 43);
    const x = (random() - 0.5) * p.w + Math.cos(angle) * reach;
    const y = Math.sin(angle) * reach;
    if (glass) {
      const sprite = shards[i] ?? flecks[i % flecks.length];
      const size = i < 6 ? 12 + random() * 7 : 2 + random() ** 2 * 7;
      const offset = i < 6 ? (i % 2 ? 1 : -1) * (7 + i * 3) : y;
      return [sprite, x, offset, size, random() * Math.PI];
    }
    const sprites = material === "wood" && level === "santas_grotto"
      ? ["splinter", "sliver"] as const
      : chipsByMaterial[material];
    return [sprites[i % sprites.length], x, y, 4 + random() * 7, angle];
  });
  const parts = wreckage[material];
  if (parts) chips.push(...parts);
  return chips.map(([name, x, y, size, angle]) => {
    const [sprite, motion] = atlas[name];
    const paper = motion === "flutter";
    const large = porcelain || (motion !== "scatter" && size > 12);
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

export const createDebris = ({ width, height, pieces, level }: Level, lighting: Lighting, { load }: Textures) => {
  const floor = layer(width, height);
  floor.imageSmoothingQuality = "high";
  let sheet: ImageBitmap | undefined;
  load("fragments").then((image) => {
    sheet = image;
  });
  let bursts: { piece: Piece; born: number; parts: ReturnType<typeof fragments> }[] = [];

  const scatter = (id: number, direction: number, animate: boolean) => {
    const piece = pieces[id];
    bursts.push({ piece, born: animate ? performance.now() : -Infinity, parts: fragments(piece, id, direction, level) });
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
        const w = image.width / 4, h = w * 0.75;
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
