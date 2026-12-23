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
  tankGlass: [56, "heavy"], anemone: [57, "heavy"], tang: [58, "heavy"], spill: [59, "heavy"],
} as const;

type Fragment = keyof typeof atlas;
type Placement = [fragment: Fragment, x: number, y: number, size: number, angle: number];

const table: Placement[] = [["plank", -16, -6, 31, 0.16], ["leg", 12, 9, 30, 0.34]];
const desk: Placement[] = [
  ...table, ["desktop", 23, -7, 32, -0.46], ["monitor", -6, -17, 35, -0.2], ["keyboard", -19, 14, 21, -0.72],
];
const bowl: Placement[] = [["rim", -9, 6, 23, 0.4], ["china", 9, 3, 18, -0.7]];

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
  aquarium: [
    ["spill", 14, 10, 50, 0.1], ["spill", -32, 9, 32, 2.7], ["anemone", -24, 0, 30, 0.3],
    ["tankGlass", 26, -2, 44, 0.12], ["tankGlass", 40, 22, 32, 2.95], ["tang", 8, 16, 14, 0.9],
    ["tang", -4, -2, 12, -2.2],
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
  aquarium: ["shard", "needle", "fleck"],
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
    const sprites = chipsByMaterial[material];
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

export const createDebris = ({ pieces }: Level, lighting: Lighting, { load }: Textures) => {
  const scale = 3;
  let sheet: ImageBitmap | undefined;
  load("fragments").then((image) => {
    sheet = image;
  });

  const burst = (id: number, direction: number, animate: boolean) => {
    const piece = pieces[id];
    const parts = fragments(piece, id, direction);
    let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
    for (const part of parts) {
      const x = piece.x + part.x * piece.c - part.y * piece.s;
      const y = piece.y + part.x * piece.s + part.y * piece.c;
      const radius = part.size * 0.625 + 6;
      left = Math.min(left, x - radius);
      top = Math.min(top, y - radius);
      right = Math.max(right, x + radius);
      bottom = Math.max(bottom, y + radius);
    }

    const born = animate ? performance.now() : -Infinity;
    return { piece, born, parts, left, top, width: right - left, height: bottom - top };
  };

  const bursts: (ReturnType<typeof burst> & { floor?: CanvasRenderingContext2D })[] = [];
  const scatter = (id: number, direction: number, animate: boolean) => {
    bursts.push(burst(id, direction, animate));
  };

  const prepareFloor = ({ left, top, width, height }: ReturnType<typeof burst>) => {
    const floor = layer(Math.ceil(width * scale), Math.ceil(height * scale));
    floor.scale(scale, scale);
    floor.translate(-left, -top);
    floor.imageSmoothingQuality = "high";
    return floor;
  };

  const draw = (ctx: CanvasRenderingContext2D | {
    fragment: (image: ImageBitmap, sprite: number, x: number, y: number, size: number, angle: number, tilt: number, bright: boolean, glint: boolean) => void;
    settled: (canvas: HTMLCanvasElement, left: number, top: number, scale: number, remaining: number) => void;
  }) => {
    const image = sheet;
    if (!image) return;
    const now = performance.now();
    for (const burst of bursts) {
      if (!burst.parts.length) continue;
      const { piece: p, born } = burst;
      const floor = burst.floor ??= prepareFloor(burst);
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
        const angle = Math.atan2(p.s, p.c) + part.angle + part.spin * (1 - travel);
        const tilt = glass ? 0.2 + 0.8 * Math.abs(Math.cos(t * Math.PI * 3)) : 1;
        const bright = glass && Math.abs(t - 0.33) < 0.06;
        const glint = glass && sprite === atlas.glint[0];
        if (t < 1 && "fragment" in ctx) {
          ctx.fragment(image, sprite, worldX, worldY - z, size, angle, tilt, bright, glint);
          return true;
        }
        const target = t === 1 || "fragment" in ctx ? floor : ctx;
        target.save();
        target.translate(worldX, worldY - z);
        target.rotate(angle);
        if (t === 1) {
          const light = lighting.at(worldX, worldY).level;
          target.globalAlpha = (glass ? 0.64 : 0.73) + light * 0.26;
          target.shadowColor = "#110e29dc";
          target.shadowOffsetY = (size > 12 ? 2 : 1) * scale;
          target.shadowBlur = size > 12 ? 2 * scale : 0;
        } else if (glass) {
          target.scale(1, tilt);
          if (bright) target.globalCompositeOperation = "lighter";
        }
        const w = image.width / 4, h = w * 0.75;
        const high = (size * h) / w;
        target.drawImage(image, (sprite % 4) * w, Math.floor(sprite / 4) * h, w, h, -size / 2, -high / 2, size, high);
        if (glint) {
          target.globalCompositeOperation = "lighter";
          target.fillStyle = "#b7f5ff";
          target.fillRect(-size * 0.21, -0.5, size * 0.38, 1);
        }
        target.restore();
        return t < 1;
      });
    }
    for (const { floor, left, top, parts } of bursts) {
      if (!floor) continue;
      const { canvas } = floor;
      if ("settled" in ctx) ctx.settled(canvas, left, top, scale, parts.length);
      else ctx.drawImage(canvas, left, top, canvas.width / scale, canvas.height / scale);
    }
  };

  const clear = () => {
    bursts.length = 0;
  };
  return {
    scatter, draw, clear,
    get sheet() { return sheet; },
  };
};
