import { LAND_RES, PALETTES, carveLand, paintLand, ready, terrainImage } from "./arena_art";

export type Look = { backdrop: string; texture: string; palette: string };
export const lookOf = (state: { look?: Look | null; map_id: string }): Look =>
  state.look ?? { backdrop: state.map_id, texture: state.map_id, palette: state.map_id };
export const paletteOf = (look: Look) => PALETTES[look.palette] ?? PALETTES.isles;

// Cells past the world's left and right edges the camera may show, and how far the
// land is drawn on past them: further than any view reaches, so it never ends on screen.
export const EDGE_VIEW = 14;
export const EDGE_FADE = 22;

export type View = { W: number; H: number; cell: number; zoom: number; zoomMin: number; x: number; y: number; viewW: number; viewH: number; pad: number };

type Art = { backdrops: Record<string, HTMLImageElement | null>; textures: Record<string, HTMLImageElement | null> };

export function createLand(ctx: CanvasRenderingContext2D, art: Art, view: () => View) {
  let width = 0;
  let height = 0;
  let cells: Uint8Array | null = null;
  let look: Look = { backdrop: "isles", texture: "isles", palette: "isles" };
  let canvas: HTMLCanvasElement | null = null;
  // Pixels per cell in `canvas`: the painted land once its texture has loaded, one flat
  // pixel per cell until then.
  let res = 1;
  let dirty = false;
  // A world whose top row is mostly rock (the cavern) has a ceiling to continue upward.
  let ceiling = false;
  let edges: { left: HTMLCanvasElement; right: HTMLCanvasElement; top: HTMLCanvasElement | null } | null = null;
  const palette = () => paletteOf(look);

  const solid = (x: number, y: number) => !!cells && x >= 0 && x < width && y >= 0 && y < height && cells[y * width + x] === 1;

  // The land carries on past each edge as its own mirror image, so the world's left
  // and right ends don't look cut off; a cave's ceiling carries on above, fading into
  // solid rock.
  const buildEdges = () => {
    if (!canvas) return;
    const R = res;
    const n = EDGE_FADE * R;
    const h = height * R;
    const land = canvas;
    const mirror = (c: CanvasRenderingContext2D, from: number) => {
      c.translate(n, 0);
      c.scale(-1, 1);
      c.drawImage(land, from, 0, n, h, 0, 0, n, h);
      c.setTransform(1, 0, 0, 1, 0, 0);
    };
    // The mirrored land runs on at full strength, so the edge column meets its own
    // reflection and the ground and sea carry on seamlessly past the dashed line.
    const shore = (side: "left" | "right") => {
      const strip = document.createElement("canvas");
      strip.width = n;
      strip.height = h;
      mirror(strip.getContext("2d")!, side === "left" ? 0 : land.width - n);
      return strip;
    };
    let top: HTMLCanvasElement | null = null;
    if (ceiling) {
      const rows = 24 * R;
      top = document.createElement("canvas");
      top.width = land.width;
      top.height = rows;
      const c = top.getContext("2d")!;
      c.translate(0, rows);
      c.scale(1, -1);
      c.drawImage(land, 0, 0, land.width, rows, 0, 0, land.width, rows);
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.globalCompositeOperation = "destination-in";
      const g = c.createLinearGradient(0, rows, 0, 0);
      g.addColorStop(0, "rgba(0,0,0,1)");
      g.addColorStop(1, "rgba(0,0,0,0)");
      c.fillStyle = g;
      c.fillRect(0, 0, land.width, rows);
    }
    edges = { left: shore("left"), right: shore("right"), top };
  };

  return {
    solid,
    palette,
    look: () => look,
    cells: () => cells,
    get dirty() {
      return dirty;
    },
    markDirty() {
      dirty = true;
    },
    set(next: Uint8Array, w: number, h: number, nextLook: Look) {
      const same = !!cells && w === width && cells.length === next.length && next.every((v, i) => v === cells![i]);
      const sameLook = nextLook.texture === look.texture && nextLook.palette === look.palette;
      width = w;
      height = h;
      cells = next;
      look = nextLook;
      let top = 0;
      for (let x = 0; x < w; x++) top += cells[x];
      ceiling = top > w / 2;
      if (!same || !sameLook) dirty = true;
    },
    loaded(name: string) {
      if (name === `tex_${look.texture}`) dirty = true;
    },
    build(scorches: { x: number; y: number; r: number }[] = [], flat = false) {
      if (!cells) return;
      dirty = false;
      const texture = art.textures[look.texture];
      if (ready(texture) && !flat) {
        canvas = paintLand(cells, width, height, texture, palette(), scorches);
        res = LAND_RES;
      } else {
        canvas = terrainImage(cells, width, height, palette());
        res = 1;
      }
      buildEdges();
    },
    // Opens a crater by the server's rule (a cell goes when its centre is inside the
    // circle), cutting the painted land in place: repainting it all takes a few hundred
    // milliseconds, a visible freeze right on the hit.
    carve(cx: number, cy: number, r: number) {
      if (!cells) return;
      for (let y = Math.max(0, Math.floor(cy - r)); y <= Math.min(height - 1, Math.ceil(cy + r)); y++) {
        for (let x = Math.max(0, Math.floor(cx - r)); x <= Math.min(width - 1, Math.ceil(cx + r)); x++) {
          if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r * r) cells[y * width + x] = 0;
        }
      }
      if (canvas && res === LAND_RES) {
        carveLand(canvas, cx, cy, r);
        if (cx - r < EDGE_FADE || cx + r > width - EDGE_FADE || (ceiling && cy - r < 24)) buildEdges();
      } else dirty = true;
    },

    drawBackground(t: number, wind = 0) {
      const { W, H, cell, zoom, zoomMin, x: camX, y: camY, viewW, viewH } = view();
      const pal = palette();
      const backdrop = art.backdrops[look.backdrop];
      const cavern = look.backdrop === "cavern";
      const sparkle = () => {
        for (let i = 0; i < 40; i++) {
          ctx.globalAlpha = 0.3 + 0.3 * Math.sin(t / 700 + i);
          ctx.fillStyle = i % 3 === 0 ? "#67e8f9" : "#c4b5fd";
          ctx.fillRect((i * 137) % W, (i * 89) % H, 2, 2);
        }
        ctx.globalAlpha = 1;
      };
      if (cells && ready(backdrop)) {
        // The painting is a far layer: it slides a tenth as far as the world when the
        // camera pans and grows a little when it zooms, both around the view's middle,
        // so the distance reads as distance. It is sized so it never runs out, even
        // zoomed all the way in at the edge of the world.
        const DEPTH = 0.1;
        const grow = (zoom / zoomMin) ** 0.2;
        const k = Math.max(W / backdrop.naturalWidth, H / backdrop.naturalHeight) * 1.08 * grow;
        const bw = backdrop.naturalWidth * k;
        const bh = backdrop.naturalHeight * k;
        const slideX = (camX + viewW / 2 - width / 2) * cell * zoom * DEPTH;
        const slideY = (camY + viewH / 2 - height / 2) * cell * zoom * DEPTH;
        const x = Math.max(W - bw, Math.min(0, (W - bw) / 2 - slideX));
        const y = Math.max(H - bh, Math.min(0, (H - bh) / 2 - slideY));
        ctx.drawImage(backdrop, x, y, bw, bh);
        if (cavern) sparkle();
        return;
      }
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, pal.sky[0]);
      sky.addColorStop(0.7, pal.sky[1]);
      sky.addColorStop(1, pal.sky[2]);
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      if (cavern) sparkle();
      else {
        const castles = look.backdrop === "castles";
        ctx.fillStyle = castles ? "rgba(254, 240, 138, 0.9)" : "rgba(255, 237, 213, 0.9)";
        ctx.beginPath();
        ctx.arc(W * 0.82, H * (castles ? 0.42 : 0.18), 34, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = pal.hills;
      ctx.beginPath();
      ctx.moveTo(0, H - 190);
      for (let x = 0; x <= W; x += 40) ctx.lineTo(x, H - 250 + Math.sin(x * 0.011) * 40 + Math.sin(x * 0.031) * 14);
      ctx.lineTo(W, H);
      ctx.lineTo(0, H);
      ctx.fill();

      if (cavern) return;
      ctx.fillStyle = "rgba(255,255,255,0.8)";
      for (let i = 0; i < 5; i++) {
        const drift = (t / 1000) * (6 + wind * 6);
        const x = ((((i * 233 + drift) % (W + 200)) + W + 200) % (W + 200)) - 100;
        const y = 40 + ((i * 71) % 110);
        for (const [dx, dy, r] of [[0, 0, 18], [18, -8, 22], [40, 0, 16]]) {
          ctx.beginPath();
          ctx.arc(x + dx, y + dy, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    },

    drawLand() {
      if (!canvas) return false;
      const { cell: CELL, y: camY } = view();
      ctx.imageSmoothingEnabled = res > 1;
      if (edges?.top && camY < 0) {
        // Rock carries on above the cave: its top rows mirrored, deepening into solid rock.
        const rows = 24;
        const rock = palette().rock[1];
        ctx.fillStyle = `rgb(${rock[0]}, ${rock[1]}, ${rock[2]})`;
        ctx.fillRect(-EDGE_FADE * CELL, (camY - 2) * CELL, (width + EDGE_FADE * 2) * CELL, (2 - camY) * CELL);
        ctx.drawImage(edges.top, 0, -rows * CELL, width * CELL, rows * CELL);
      }
      if (edges) {
        ctx.drawImage(edges.left, -EDGE_FADE * CELL, 0, EDGE_FADE * CELL, height * CELL);
        ctx.drawImage(edges.right, width * CELL, 0, EDGE_FADE * CELL, height * CELL);
      }
      ctx.drawImage(canvas, 0, 0, width * CELL, height * CELL);
      ctx.imageSmoothingEnabled = true;
      return true;
    },

    // Dashed lines mark how far a wizard can walk. Only a knock carries anyone past
    // them, and then nothing stops the fall until the sea.
    drawEdgeLines(waterLevel: number) {
      const { cell: CELL, y: camY, zoom } = view();
      const top = (camY - 2) * CELL;
      const bottom = waterLevel * CELL;
      ctx.save();
      ctx.lineCap = "round";
      for (const x of [0, width * CELL]) {
        // The same width and dashes on screen at any zoom.
        for (const [color, w] of [["rgba(28,25,23,0.45)", 8], ["rgba(255,255,255,0.9)", 4]] as const) {
          ctx.setLineDash([18 / zoom, 14 / zoom]);
          ctx.lineDashOffset = -top;
          ctx.strokeStyle = color;
          ctx.lineWidth = w / zoom;
          ctx.beginPath();
          ctx.moveTo(x, top);
          ctx.lineTo(x, bottom);
          ctx.stroke();
        }
      }
      ctx.restore();
    },

    drawWater(t: number, waterLevel: number) {
      const { cell: s, pad } = view();
      const water = palette().water;
      const top = waterLevel * s;
      ctx.fillStyle = water;
      ctx.beginPath();
      const x0 = -EDGE_FADE * s;
      const x1 = width * s + EDGE_FADE * s;
      const bottom = (height + pad + 4) * s;
      ctx.moveTo(x0, bottom);
      for (let x = x0; x <= x1; x += 10) ctx.lineTo(x, top + Math.sin(x * 0.04 + t / 400) * 3);
      ctx.lineTo(x1, bottom);
      ctx.fill();
      // Deeper down the sea turns opaque, so rock under it and open water read as one
      // sea instead of lighter and darker blocks with hard seams between them.
      const deep = ctx.createLinearGradient(0, top + 0.5 * s, 0, top + 4 * s);
      deep.addColorStop(0, "rgba(0,0,0,0)");
      deep.addColorStop(1, water.replace(/[\d.]+\)$/, "1)"));
      ctx.fillStyle = deep;
      ctx.fillRect(x0, top + 0.5 * s, x1 - x0, bottom - top);
      // A lighter band of rolling swell just under the surface.
      ctx.fillStyle = "rgba(255,255,255,0.13)";
      ctx.beginPath();
      for (let x = x0; x <= x1; x += 10) ctx.lineTo(x, top + 2 * s + Math.sin(x * 0.025 - t / 650) * 3);
      for (let x = x1; x >= x0; x -= 10) ctx.lineTo(x, top + 3.2 * s + Math.sin(x * 0.03 - t / 500) * 3);
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.85)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let x = x0; x <= x1; x += 10) ctx.lineTo(x, top + Math.sin(x * 0.04 + t / 400) * 3);
      ctx.stroke();
    },
  };
}
