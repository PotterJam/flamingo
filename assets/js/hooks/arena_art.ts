// Painted art for the Spellslingers arena: the per-arena backdrop and ground texture,
// the wizard and minion sprite sheets, and the land itself, traced smooth from the
// server's cell grid and painted with an outline, a grass lip and darker depths.
// Physics never looks at any of this; it stays on the cells.

const BASE = "/images/spellslingers";

// Flamingo sheet frames, left to right, each WIZARD_W x WIZARD_H with the feet centred on
// the bottom edge, painted facing right: an 8-frame strut, then single poses.
export const WIZARD = {
  walk: 0,
  idle: 8,
  blink: 9,
  preen: 10,
  aimUp: 11,
  aim: 12,
  aimDown: 13,
  windup: 14,
  release: 15,
  crouch: 16,
  rise: 17,
  flapUp: 18,
  flapDown: 19,
  fall: 20,
  land: 21,
  hurt: 22,
  tumble: 23,
  stand: 24,
  follow: 25,
  recover: 26,
  dizzy: 27,
  glance: 28,
  cheer: 29,
  dance: 30,
  front: 31,
} as const;
// Where the wing tip is in the aiming and throwing frames, as fractions of the cell's
// height: across from the feet, and up from them. Spells glow and leave from there.
export const WINGTIP: Record<number, [number, number]> = {
  12: [0.57, 0.487],
  15: [0.607, 0.507],
  25: [0.543, 0.563],
};
export const WIZARD_W = 400;
export const WIZARD_H = 300;

// The aiming and throwing frames come apart into layers, so the wing and head follow the
// aim exactly instead of snapping between painted angles: the wing turns about its
// shoulder and the head and neck about the neck's base. Each joint keeps a disc of the
// body painted over it, so a turned piece never opens a gap there. In pixels of the
// frame's cell; `cut` outlines the piece and `angle` is how far above level the painted
// wing points.
type Joint = { pivot: [number, number]; r: number; cut: number[] };
type Rig = { wing: Joint & { angle: number }; head: Joint };
export const RIG: Record<number, Rig> = {
  [WIZARD.aim]: {
    wing: {
      pivot: [256, 172],
      r: 24,
      angle: 11,
      cut: [250, 150, 275, 146, 300, 136, 330, 126, 365, 124, 398, 136, 398, 165, 370, 182, 330, 193, 300, 198, 270, 198, 250, 198],
    },
    head: { pivot: [251, 149], r: 11, cut: [225, 55, 345, 55, 345, 132, 300, 136, 266, 144, 260, 150, 238, 150, 230, 135, 225, 115] },
  },
  [WIZARD.release]: {
    wing: {
      pivot: [268, 174],
      r: 24,
      angle: 22,
      cut: [272, 152, 285, 150, 320, 136, 355, 120, 398, 118, 398, 150, 370, 172, 340, 184, 300, 196, 272, 202],
    },
    head: { pivot: [255, 153], r: 11, cut: [230, 48, 345, 48, 345, 120, 320, 128, 300, 136, 270, 146, 263, 154, 242, 154, 236, 140, 230, 120] },
  },
};

type Layers = { body: HTMLCanvasElement; wing: HTMLCanvasElement; head: HTMLCanvasElement };
const rigged = new WeakMap<HTMLCanvasElement, Map<number, Layers>>();
const cell = (paint: (c: CanvasRenderingContext2D) => void) => {
  const canvas = document.createElement("canvas");
  canvas.width = WIZARD_W;
  canvas.height = WIZARD_H;
  paint(canvas.getContext("2d")!);
  return canvas;
};
const outline = (c: CanvasRenderingContext2D, pts: number[]) => {
  c.beginPath();
  for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
  c.closePath();
};

// A rigged frame's layers, cut once per tinted sheet.
function layersOf(sheet: HTMLCanvasElement, frame: number) {
  let byFrame = rigged.get(sheet);
  if (!byFrame) rigged.set(sheet, (byFrame = new Map()));
  const cached = byFrame.get(frame);
  if (cached) return cached;
  const rig = RIG[frame];
  const art = (c: CanvasRenderingContext2D) => c.drawImage(sheet, frame * WIZARD_W, 0, WIZARD_W, WIZARD_H, 0, 0, WIZARD_W, WIZARD_H);
  const piece = (j: Joint) =>
    cell((c) => {
      outline(c, j.cut);
      c.fill();
      // Its own share of the joint stays inside where the body's disc is solid, so the
      // kerchief and chest painted there never peek out from behind it as it turns.
      c.beginPath();
      c.arc(j.pivot[0], j.pivot[1], j.r * 0.8, 0, Math.PI * 2);
      c.fill();
      c.globalCompositeOperation = "source-in";
      art(c);
    });
  // The joint's disc fades out at its rim, so the still body melts into the turned piece.
  const disc = (j: Joint) =>
    cell((c) => {
      const [x, y] = j.pivot;
      const g = c.createRadialGradient(x, y, 0, x, y, j.r);
      g.addColorStop(0.85, "#000");
      g.addColorStop(1, "rgba(0,0,0,0)");
      c.fillStyle = g;
      c.fillRect(0, 0, WIZARD_W, WIZARD_H);
      c.globalCompositeOperation = "source-in";
      art(c);
    });
  const body = cell((c) => {
    art(c);
    c.globalCompositeOperation = "destination-out";
    for (const j of [rig.wing, rig.head]) {
      outline(c, j.cut);
      c.fill();
    }
    c.globalCompositeOperation = "source-over";
    c.drawImage(disc(rig.wing), 0, 0);
    c.drawImage(disc(rig.head), 0, 0);
  });
  const layers = { body, wing: piece(rig.wing), head: piece(rig.head) };
  byFrame.set(frame, layers);
  return layers;
}

// Paints a rigged frame into `out` (a WIZARD_W x WIZARD_H canvas) with the wing pointing
// `wing` degrees above level and the head turned `head` degrees up, both from its facing.
export function poseRig(out: HTMLCanvasElement, sheet: HTMLCanvasElement, frame: number, wing: number, head: number) {
  const rig = RIG[frame];
  const layers = layersOf(sheet, frame);
  const c = out.getContext("2d")!;
  c.clearRect(0, 0, WIZARD_W, WIZARD_H);
  const turn = (img: HTMLCanvasElement, j: Joint, deg: number) => {
    const [x, y] = j.pivot;
    c.save();
    c.translate(x, y);
    c.rotate((-deg * Math.PI) / 180);
    c.translate(-x, -y);
    c.drawImage(img, 0, 0);
    c.restore();
  };
  // Behind the body, so a wing swung low passes behind the legs and the neck tucks into
  // the neckerchief.
  turn(layers.wing, rig.wing, wing - rig.wing.angle);
  turn(layers.head, rig.head, head);
  c.drawImage(layers.body, 0, 0);
  return out;
}

// Where the wing tip is in a rigged frame with its wing at `wing` degrees, as WINGTIP gives
// it: across from the feet and up from them, as fractions of the cell's height.
export function rigTip(frame: number, wing: number): [number, number] {
  const { pivot, angle } = RIG[frame].wing;
  const [tx, ty] = WINGTIP[frame];
  const dx = tx * WIZARD_H + WIZARD_W / 2 - pivot[0];
  const dy = WIZARD_H - ty * WIZARD_H - pivot[1];
  const r = ((angle - wing) * Math.PI) / 180;
  const x = pivot[0] + dx * Math.cos(r) - dy * Math.sin(r);
  const y = pivot[1] + dx * Math.sin(r) + dy * Math.cos(r);
  return [(x - WIZARD_W / 2) / WIZARD_H, (WIZARD_H - y) / WIZARD_H];
}
// Crate sheet frames, each CRATE_SIZE square, standing on the bottom edge.
export const CRATE_FRAME: Record<string, number> = { health: 0, mana: 1 };
export const CRATE_SIZE = 200;
// The spells sheet: one CELL square frame per spell (its `sprite`), centred in the cell.
export const SPELL_CELL = 128;
// The explosion sheet: BOOM_FRAMES square frames of BOOM_CELL, flash to last wisps of smoke.
export const BOOM_CELL = 256;
export const BOOM_FRAMES = 8;

// Images load in the background; until one has, the renderer draws its older look.
// An arena asks only for its own map's backdrop and ground (`need`), and those and the
// flamingos come first, at high priority, with their progress for the loading veil.
// The effects sheets wait until they are in, so they never share the line with them.
// Each image is decoded before it counts as loaded, so its first frame costs nothing.
// Without a browser (the hook's tests) nothing loads at all.
export function loadArt(onLoad: (name: string) => void) {
  // Bytes in and expected for each image started; expected is 0 until known.
  const progress = new Map<string, { got: number; total: number; done: boolean }>();
  const load = (name: string, priority: "high" | "low") => {
    if (typeof Image === "undefined") return null;
    const img = new Image();
    const p = { got: 0, total: 0, done: false };
    progress.set(name, p);
    const url = `${BASE}/${name}.webp`;
    const finish = () => {
      p.done = true;
      onLoad(name);
    };
    (async () => {
      try {
        const res = await fetch(url, { priority } as RequestInit);
        if (!res.ok || !res.body) throw new Error(`${res.status}`);
        p.total = Number(res.headers.get("content-length")) || 0;
        const reader = res.body.getReader();
        const chunks: Uint8Array[] = [];
        for (let part = await reader.read(); !part.done; part = await reader.read()) {
          chunks.push(part.value);
          p.got += part.value.length;
        }
        img.src = URL.createObjectURL(new Blob(chunks as BlobPart[], { type: "image/webp" }));
      } catch {
        img.src = url;
      }
      // One that fails to load still counts, so the veil lifts on the older look.
      img.decode().then(finish, finish).finally(() => img.src.startsWith("blob:") && URL.revokeObjectURL(img.src));
    })();
    return img;
  };
  const art = {
    wizard: load("wizard", "high"),
    crates: null as HTMLImageElement | null,
    spells: null as HTMLImageElement | null,
    boom: null as HTMLImageElement | null,
    backdrops: {} as Record<string, HTMLImageElement | null>,
    textures: {} as Record<string, HTMLImageElement | null>,
    // Starts loading what an arena on `map` needs before it is shown, and says how much
    // of it is in, from 0 to 1.
    need(map: string) {
      if (!(map in art.backdrops)) {
        art.backdrops[map] = load(`bg_${map}`, "high");
        art.textures[map] = load(`tex_${map}`, "high");
      }
      const parts = ["wizard", `bg_${map}`, `tex_${map}`].flatMap((n) => progress.get(n) ?? []);
      if (parts.every((p) => p.done)) {
        if (!art.crates) {
          art.crates = load("crates", "low");
          art.spells = load("spells", "low");
          art.boom = load("boom", "low");
        }
        return 1;
      }
      // By bytes once every size is known; before that, by how many are in. Short of 1
      // until all are decoded too.
      if (parts.every((p) => p.total > 0)) {
        const total = parts.reduce((n, p) => n + p.total, 0);
        return Math.min(0.99, parts.reduce((n, p) => n + (p.done ? p.total : Math.min(p.got, p.total)), 0) / total);
      }
      return parts.filter((p) => p.done).length / parts.length;
    },
  };
  return art;
}

export const ready = (img: HTMLImageElement | null | undefined): img is HTMLImageElement =>
  !!img && img.complete && img.naturalWidth > 0;

function hexRgb(hex: string): Rgb {
  const n = parseInt(hex.replace("#", ""), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbHsl([r, g, b]: Rgb): Rgb {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h / 6, s, l];
}

function hslRgb([h, s, l]: Rgb): Rgb {
  if (s === 0) return [l * 255, l * 255, l * 255];
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const f = (t: number) => {
    t = (t + 1) % 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  return [f(h + 1 / 3) * 255, f(h) * 255, f(h - 1 / 3) * 255];
}

// The flamingo is painted with one blue neckerchief; each player's copy swaps that blue
// for their colour, keeping the painted light and shade.
const tinted = new Map<string, HTMLCanvasElement>();
export function wizardSheet(img: HTMLImageElement, color: string) {
  const cached = tinted.get(color);
  if (cached) return cached;
  const canvas = document.createElement("canvas");
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const c = canvas.getContext("2d")!;
  c.drawImage(img, 0, 0);
  const data = c.getImageData(0, 0, canvas.width, canvas.height);
  const px = data.data;
  const [th, ts, tl] = rgbHsl(hexRgb(color));
  for (let i = 0; i < px.length; i += 4) {
    const r = px[i];
    const g = px[i + 1];
    const b = px[i + 2];
    if (px[i + 3] === 0 || b < r + 35 || b < g + 20) continue;
    const [, , l] = rgbHsl([r, g, b]);
    const out = hslRgb([th, Math.min(1, ts * 1.05), Math.min(0.92, (l * tl) / 0.52)]);
    px[i] = out[0];
    px[i + 1] = out[1];
    px[i + 2] = out[2];
  }
  c.putImageData(data, 0, 0);

  // A dark rim around the silhouette, as the land and the HUD have, so the pale bird
  // holds its shape against a pink sky. Stamped frame by frame, so no frame's rim
  // spills into its neighbour's cell.
  const silhouette = document.createElement("canvas");
  silhouette.width = canvas.width;
  silhouette.height = canvas.height;
  const sc = silhouette.getContext("2d")!;
  sc.drawImage(canvas, 0, 0);
  sc.globalCompositeOperation = "source-in";
  sc.fillStyle = "rgba(28,25,23,0.9)";
  sc.fillRect(0, 0, canvas.width, canvas.height);
  const sheet = document.createElement("canvas");
  sheet.width = canvas.width;
  sheet.height = canvas.height;
  const out = sheet.getContext("2d")!;
  for (let x = 0; x < canvas.width; x += WIZARD_W) {
    out.save();
    out.beginPath();
    out.rect(x, 0, WIZARD_W, canvas.height);
    out.clip();
    for (let a = 0; a < 8; a++) {
      const k = (a * Math.PI) / 4;
      out.drawImage(silhouette, Math.round(Math.cos(k) * RIM), Math.round(Math.sin(k) * RIM));
    }
    out.restore();
  }
  out.drawImage(canvas, 0, 0);
  tinted.set(color, sheet);
  return sheet;
}
// The rim's width in the sheet's pixels: drawn about a third of size, it is about 1.5
// screen pixels.
const RIM = 5;

// Pixels per cell in the painted land. The view shows about 10 to 20 screen pixels per
// cell, so 8 keeps the outline crisp without a huge canvas.
export const LAND_RES = 8;

// Traces the land smooth from the cell grid: the grid is scaled up with smoothing and
// blurred, and the edge sits where it crosses half. Then the ground texture fills it,
// a grass lip runs along every top surface with a shadow under it, and a dark outline
// goes around the whole shape.
export function paintLand(
  cells: Uint8Array,
  width: number,
  height: number,
  texture: HTMLImageElement,
  pal: Palette,
  scorches: { x: number; y: number; r: number }[] = [],
) {
  const R = LAND_RES;
  // The grid extends past every edge of the world, so land touching one (a cave's
  // ceiling included) runs off it instead of being rounded and outlined there.
  const PAD = 4;
  const mw = width + PAD * 2;
  const mh = height + PAD * 2;
  const mask = document.createElement("canvas");
  mask.width = mw;
  mask.height = mh;
  const mctx = mask.getContext("2d")!;
  const mimg = mctx.createImageData(mw, mh);
  for (let y = 0; y < mh; y++) {
    const cy = Math.max(0, Math.min(height - 1, y - PAD));
    for (let x = 0; x < mw; x++) {
      const cx = Math.max(0, Math.min(width - 1, x - PAD));
      if (cells[cy * width + cx]) mimg.data.set([255, 255, 255, 255], (y * mw + x) * 4);
    }
  }
  mctx.putImageData(mimg, 0, 0);

  const w = width * R;
  const h = height * R;
  const smooth = document.createElement("canvas");
  smooth.width = w;
  smooth.height = h;
  const sctx = smooth.getContext("2d", { willReadFrequently: true })!;
  sctx.imageSmoothingEnabled = true;
  sctx.imageSmoothingQuality = "high";
  sctx.filter = `blur(${R * 0.55}px)`;
  sctx.drawImage(mask, -PAD * R, -PAD * R, mw * R, mh * R);
  sctx.filter = "none";
  const alpha = sctx.getImageData(0, 0, w, h).data;

  // The texture, tiled so one tile spans about 28 cells.
  const land = document.createElement("canvas");
  land.width = w;
  land.height = h;
  const lctx = land.getContext("2d", { willReadFrequently: true })!;
  const pattern = lctx.createPattern(texture, "repeat")!;
  const tile = (28 * R) / texture.naturalWidth;
  pattern.setTransform?.(new DOMMatrix([tile, 0, 0, tile, 0, 0]));
  lctx.fillStyle = pattern;
  lctx.fillRect(0, 0, w, h);
  const out = lctx.getImageData(0, 0, w, h);
  const px = out.data;

  const grass = Math.round(R * 1.15);
  const [hi, mid, lo] = pal.grass;
  for (let x = 0; x < w; x++) {
    // How far down from the open air above each pixel is, column by column. Land at the
    // top edge carries on above it, so it gets no crust there.
    let depth = alpha[x * 4 + 3] >= 128 ? grass : 0;
    for (let y = 0; y < h; y++) {
      const i = (y * w + x) * 4;
      const a = alpha[i + 3];
      if (a < 128) {
        depth = 0;
        px[i + 3] = 0;
        continue;
      }
      // A soft edge a pixel or two wide, so the outline is not jagged.
      px[i + 3] = Math.min(255, (a - 128) * 5 + 64);
      if (depth < grass) {
        const c = depth < 2 ? hi : depth > grass - 2 ? lo : mid;
        px[i] = c[0];
        px[i + 1] = c[1];
        px[i + 2] = c[2];
      } else {
        // A shadow just under the grass. Only that: shading by depth below the
        // surface would leave light columns under every hole.
        if (depth - grass < R * 0.6) {
          px[i] *= 0.68;
          px[i + 1] *= 0.68;
          px[i + 2] *= 0.68;
        }
      }
      depth++;
    }
  }
  lctx.putImageData(out, 0, 0);

  // A dark outline: the shape's silhouette, stamped around it, under the land.
  const outline = document.createElement("canvas");
  outline.width = w;
  outline.height = h;
  const octx = outline.getContext("2d")!;
  octx.drawImage(land, 0, 0);
  octx.globalCompositeOperation = "source-in";
  octx.fillStyle = "#1c1917";
  octx.fillRect(0, 0, w, h);

  const result = document.createElement("canvas");
  result.width = w;
  result.height = h;
  const rctx = result.getContext("2d")!;
  const t = Math.max(2, Math.round(R * 0.35));
  for (let a = 0; a < 8; a++) {
    rctx.drawImage(outline, Math.round(Math.cos((a * Math.PI) / 4) * t), Math.round(Math.sin((a * Math.PI) / 4) * t));
  }
  rctx.drawImage(land, 0, 0);
  rctx.globalCompositeOperation = "source-atop";
  for (const { x, y, r } of scorches) scorch(rctx, x, y, r);
  return result;
}

// Blasts leave their craters ringed in charred earth, like Worms: a dark band right at
// the edge of the hole that browns out into the ground around it. Drawn source-atop on
// painted land, so it only darkens land. The band starts inside the carved radius
// because the traced edge sits a little inside it. It stays translucent and a couple of
// cells wide, so the texture shows through: a sliver of land left over a crater, or a
// whole thin platform, still reads as ground to stand on rather than part of the hole.
function scorch(c: CanvasRenderingContext2D, x: number, y: number, r: number) {
  const R = LAND_RES;
  const outer = r + 2.4;
  const g = c.createRadialGradient(x * R, y * R, Math.max(0, r - 1.5) * R, x * R, y * R, outer * R);
  const at = (d: number) => Math.max(0, Math.min(1, (d - (r - 1.5)) / (outer - (r - 1.5))));
  g.addColorStop(0, "rgba(30,14,9,0.74)");
  g.addColorStop(at(r + 0.7), "rgba(36,18,11,0.62)");
  g.addColorStop(at(r + 1.5), "rgba(64,30,16,0.3)");
  g.addColorStop(1, "rgba(64,30,16,0)");
  c.fillStyle = g;
  c.fillRect((x - outer) * R, (y - outer) * R, outer * 2 * R, outer * 2 * R);
}

// Cuts a blast's crater straight out of land painted by paintLand, with the outline
// and scorched rim a full repaint would give it, in well under a frame.
export function carveLand(land: HTMLCanvasElement, x: number, y: number, r: number) {
  const R = LAND_RES;
  const c = land.getContext("2d")!;
  c.save();
  c.globalCompositeOperation = "destination-out";
  c.beginPath();
  c.arc(x * R, y * R, r * R, 0, Math.PI * 2);
  c.fill();
  c.globalCompositeOperation = "source-atop";
  scorch(c, x, y, r);
  // The dark outline paintLand stamps around every edge, here around the new one.
  const t = Math.max(2, Math.round(R * 0.35));
  c.strokeStyle = "#1c1917";
  c.lineWidth = t * 2;
  c.beginPath();
  c.arc(x * R, y * R, r * R + t * 0.5, 0, Math.PI * 2);
  c.stroke();
  c.restore();
}

type Rgb = [number, number, number];

export type Palette = {
  sky: [string, string, string];
  hills: string;
  water: string;
  grass: Rgb[];
  soil: Rgb[];
  rock: Rgb[];
};

// Each mine's colours: the sky above the painted backdrop, the crust along the top of
// the land, the clods a blast throws, and its murky water.
export const PALETTES: Record<string, Palette> = {
  isles: {
    sky: ["#a77a9e", "#e3948c", "#f4bd8c"],
    hills: "#c98a8a",
    water: "rgba(64, 160, 164, 0.82)",
    grass: [[150, 178, 82], [108, 138, 58], [72, 98, 42]],
    soil: [[74, 58, 44], [54, 44, 36]],
    rock: [[116, 74, 40], [42, 38, 36], [92, 82, 72]],
  },
  flamingo: {
    sky: ["#c9607e", "#e08aa0", "#f0b096"],
    hills: "#b46a7a",
    water: "rgba(110, 86, 104, 0.8)",
    grass: [[222, 160, 158], [184, 116, 120], [140, 82, 90]],
    soil: [[192, 132, 132], [160, 104, 108]],
    rock: [[214, 160, 170], [120, 80, 84], [170, 120, 124]],
  },
  castles: {
    sky: ["#c0707a", "#e8906a", "#f6c07a"],
    hills: "#c9886e",
    water: "rgba(80, 150, 160, 0.84)",
    grass: [[150, 172, 90], [110, 132, 64], [76, 96, 46]],
    soil: [[122, 102, 90], [96, 84, 76]],
    rock: [[142, 72, 52], [70, 64, 60], [112, 100, 92]],
  },
  cavern: {
    sky: ["#1a1434", "#2a2152", "#3b2c6b"],
    hills: "#2a2152",
    water: "rgba(40, 150, 140, 0.72)",
    grass: [[132, 226, 214], [74, 164, 172], [52, 112, 132]],
    soil: [[72, 62, 102], [56, 48, 84]],
    rock: [[52, 44, 74], [40, 34, 60], [104, 222, 210]],
  },
  archipelago: {
    sky: ["#6b857c", "#9fb0a2", "#c9cbb4"],
    hills: "#7f8f7c",
    water: "rgba(64, 112, 104, 0.82)",
    grass: [[156, 150, 82], [116, 118, 58], [84, 90, 44]],
    soil: [[178, 128, 60], [150, 106, 48]],
    rock: [[122, 104, 84], [96, 70, 50], [152, 130, 100]],
  },
};

export function decodeTerrain(encoded: string, width: number, height: number) {
  const bytes = Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0));
  const cells = new Uint8Array(width * height);
  for (let i = 0; i < cells.length; i++) cells[i] = (bytes[i >> 3] >> (7 - (i & 7))) & 1;
  return cells;
}

function hash(x: number, y: number) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

// The land before its texture has loaded: flat colours by depth.
export function terrainImage(cells: Uint8Array, width: number, height: number, palette: Palette) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;
  const image = ctx.createImageData(width, height);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      if (!cells[i]) continue;

      let depth = 0;
      while (depth < 5 && y - depth - 1 >= 0 && cells[i - (depth + 1) * width]) depth++;
      const n = hash(x, y);
      let rgb: Rgb;

      if (depth === 0) rgb = palette.grass[n > 0.5 ? 0 : 1];
      else if (depth === 1) rgb = palette.grass[2];
      else if (depth < 5) rgb = palette.soil[n > 0.6 ? 0 : 1];
      else rgb = palette.rock[n > 0.93 ? 2 : n > 0.45 ? 0 : 1];

      image.data.set([...rgb, 255], i * 4);
    }
  }

  ctx.putImageData(image, 0, 0);
  return canvas;
}
