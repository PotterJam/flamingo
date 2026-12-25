import { CRATE_FRAME, CRATE_SIZE, WIZARD, WIZARD_H, WIZARD_W, loadArt, ready, wizardSheet } from "./arena_art";
import { EDGE_VIEW, createLand, type Look } from "./arena_land";
import { SHEET_TALL } from "./arena_flamingo";


type Point = [number, number];
type Tool = "brush" | "rect" | "ellipse" | "fill" | "spawn" | "crate" | "sea";
type Draft = { cells: Uint8Array; water: number; spawns: Point[]; crates: Point[] };
type Loaded = { name: string; id: string; look: Look; water_level: number; spawns: Point[]; crates: Point[]; rows: string[] };

interface Hook {
  el: HTMLCanvasElement;
  pushEvent: (event: string, payload: object) => void;
  handleEvent: <T>(event: string, callback: (payload: T) => void) => void;
  js: () => { setAttribute: (el: HTMLElement, attr: string, val: string) => void; removeAttribute: (el: HTMLElement, attr: string) => void };
  cleanup?: () => void;
}

const DRAFT_KEY = "spellslingers_map_draft";
const COLORS = ["#ef4444", "#3b82f6", "#22c55e", "#f59e0b", "#a855f7", "#ec4899", "#14b8a6", "#f97316"];
const KEYS: Record<string, Tool> = { b: "brush", r: "rect", e: "ellipse", g: "fill", s: "spawn", c: "crate", w: "sea" };

const MapEditor = {
  mounted(this: Hook) {
    const canvas = this.el;
    const ctx = canvas.getContext("2d")!;
    const WIDTH = Number(canvas.dataset.width);
    const HEIGHT = Number(canvas.dataset.height);
    const W = canvas.width;
    let H = canvas.height;
    let pixelScale = 1;
    const CELL = W / 200;
    const ZOOM_MIN = 0.5;
    const ZOOM_MAX = 4;
    let zoom = 1;
    const cam = { x: -EDGE_VIEW, y: 0 };
    const viewW = () => W / (CELL * zoom);
    const viewH = () => H / (CELL * zoom);
    const fit = () => {
      const k = Math.min(4, Math.max(1, (canvas.clientWidth * window.devicePixelRatio) / W));
      H = canvas.clientWidth ? Math.round(W * (canvas.clientHeight / canvas.clientWidth)) : H;
      pixelScale = k;
      canvas.width = Math.round(W * k);
      canvas.height = Math.round(H * k);
    };
    const resize = new ResizeObserver(fit);
    resize.observe(canvas);
    fit();
    const frame = () => {
      zoom = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, H / ((HEIGHT + 8) * CELL)));
      cam.x = WIDTH / 2 - viewW() / 2;
      cam.y = HEIGHT + 2 - viewH();
    };

    let map: Draft = { cells: new Uint8Array(WIDTH * HEIGHT), water: HEIGHT - 6, spawns: [], crates: [] };
    let meta = { name: "", id: "", look: { backdrop: "isles", texture: "isles", palette: "isles" } as Look };
    const solid = (x: number, y: number) => x >= 0 && x < WIDTH && y >= 0 && y < HEIGHT && map.cells[y * WIDTH + x] === 1;

    const art = loadArt((name) => ground.loaded(name));
    const ground = createLand(ctx, art, () => ({ W, H, cell: CELL, zoom, zoomMin: ZOOM_MIN, x: cam.x, y: cam.y, viewW: viewW(), viewH: viewH(), pad: Math.max(4, cam.y + viewH() - HEIGHT) }));
    const showLand = () => {
      ground.set(map.cells, WIDTH, HEIGHT, meta.look);
      ground.markDirty();
      art.need(meta.look);
    };

    const store = globalThis.sessionStorage as Storage | undefined;
    let saveTimer = 0;
    const write = () => {
      const cells = Array.from(map.cells, (c) => (c ? "1" : "0")).join("");
      store?.setItem(DRAFT_KEY, JSON.stringify({ ...meta, water: map.water, spawns: map.spawns, crates: map.crates, cells }));
    };
    const keep = () => {
      clearTimeout(saveTimer);
      saveTimer = window.setTimeout(write, 300);
    };

    const open = (m: Loaded) => {
      const cells = new Uint8Array(WIDTH * HEIGHT);
      m.rows.forEach((row, y) => {
        for (let x = 0; x < WIDTH; x++) cells[y * WIDTH + x] = row[x] === "#" ? 1 : 0;
      });
      map = { cells, water: m.water_level, spawns: m.spawns.map((p) => [p[0], p[1]]), crates: m.crates.map((p) => [p[0], p[1]]) };
      meta = { name: m.name, id: m.id, look: m.look };
      undo.length = 0;
      redo.length = 0;
      showLand();
      frame();
      keep();
    };
    this.handleEvent<Loaded>("map-editor:load", open);
    this.handleEvent<Look & { name: string; id: string; fresh?: "backdrop" | "texture" | null }>("map-editor:look", (l) => {
      if (l.fresh === "backdrop") delete art.backdrops[l.backdrop];
      if (l.fresh === "texture") delete art.textures[l.texture];
      meta = { name: l.name, id: l.id, look: { backdrop: l.backdrop, texture: l.texture, palette: l.palette } };
      showLand();
      keep();
    });

    const saved = store?.getItem(DRAFT_KEY);
    const d = saved ? JSON.parse(saved) : null;
    if (d && d.cells?.length === WIDTH * HEIGHT) {
      map = { cells: Uint8Array.from(d.cells as string, (c) => (c === "1" ? 1 : 0)), water: d.water, spawns: d.spawns, crates: d.crates };
      meta = { name: d.name, id: d.id, look: d.look };
      showLand();
      frame();
      this.pushEvent("restored", meta);
    } else {
      this.pushEvent("load", { map: "isles" });
    }

    const draft = () => {
      let land = "";
      for (let i = 0; i < map.cells.length; ) {
        let n = 1;
        while (i + n < map.cells.length && map.cells[i + n] === map.cells[i]) n++;
        land += n + (map.cells[i] ? "#" : ".");
        i += n;
      }
      return { land, water_level: map.water, spawns: map.spawns, crates: map.crates };
    };
    const onSave = () => this.pushEvent("save", draft());
    const onPlay = () => {
      write();
      this.pushEvent("play", draft());
    };
    canvas.addEventListener("editor:save", onSave);
    canvas.addEventListener("editor:play", onPlay);

    const undo: Draft[] = [];
    const redo: Draft[] = [];
    const copy = (d: Draft): Draft => ({ cells: d.cells.slice(), water: d.water, spawns: d.spawns.map((p) => [...p] as Point), crates: d.crates.map((p) => [...p] as Point) });
    const remember = () => {
      undo.push(copy(map));
      if (undo.length > 80) undo.shift();
      redo.length = 0;
    };
    const step = (from: Draft[], to: Draft[]) => {
      const d = from.pop();
      if (!d) return;
      to.push(copy(map));
      map = d;
      showLand();
      keep();
    };
    const onUndo = () => step(undo, redo);
    const onRedo = () => step(redo, undo);
    canvas.addEventListener("editor:undo", onUndo);
    canvas.addEventListener("editor:redo", onRedo);

    let tool: Tool = "brush";
    let erase = false;
    const sizeInput = document.getElementById("map-size-input") as HTMLInputElement | null;
    let size = Number(sizeInput?.value) || 6;
    const onSize = () => (size = Number(sizeInput!.value));
    sizeInput?.addEventListener("input", onSize);
    const setSize = (n: number) => {
      size = Math.max(1, Math.min(30, n));
      if (sizeInput) sizeInput.value = String(size);
    };
    const mark = () => {
      document.querySelectorAll<HTMLElement>("[data-tool]").forEach((b) =>
        b.dataset.tool === tool ? this.js().setAttribute(b, "aria-pressed", "true") : this.js().removeAttribute(b, "aria-pressed"),
      );
      document.querySelectorAll<HTMLElement>("[data-mode]").forEach((b) =>
        (b.dataset.mode === "erase") === erase ? this.js().setAttribute(b, "aria-pressed", "true") : this.js().removeAttribute(b, "aria-pressed"),
      );
    };
    const setTool = (t: Tool) => {
      tool = t;
      mark();
    };
    const onTool = (e: Event) => setTool((e as CustomEvent).detail.tool);
    const onMode = (e: Event) => {
      erase = (e as CustomEvent).detail.mode === "erase";
      mark();
    };
    canvas.addEventListener("editor:tool", onTool);
    canvas.addEventListener("editor:mode", onMode);
    mark();

    const setCell = (x: number, y: number, v: number) => {
      if (x >= 0 && x < WIDTH && y >= 0 && y < HEIGHT) map.cells[y * WIDTH + x] = v;
    };
    const dab = (cx: number, cy: number, v: number) => {
      const r = size / 2;
      for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++)
        for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++)
          if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r * r) setCell(x, y, v);
    };
    const shape = (a: Point, b: Point, v: number, round: boolean) => {
      const [x0, x1] = [Math.min(a[0], b[0]), Math.max(a[0], b[0])];
      const [y0, y1] = [Math.min(a[1], b[1]), Math.max(a[1], b[1])];
      const [cx, cy, rx, ry] = [(x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2 || 0.5, (y1 - y0) / 2 || 0.5];
      for (let y = Math.floor(y0); y < Math.ceil(y1); y++)
        for (let x = Math.floor(x0); x < Math.ceil(x1); x++)
          if (!round || ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1) setCell(x, y, v);
    };
    const flood = (sx: number, sy: number, v: number) => {
      const from = map.cells[sy * WIDTH + sx];
      if (from === v) return;
      const stack = [sy * WIDTH + sx];
      while (stack.length) {
        const i = stack.pop()!;
        if (map.cells[i] !== from) continue;
        map.cells[i] = v;
        const x = i % WIDTH;
        if (x > 0) stack.push(i - 1);
        if (x < WIDTH - 1) stack.push(i + 1);
        if (i >= WIDTH) stack.push(i - WIDTH);
        if (i < WIDTH * (HEIGHT - 1)) stack.push(i + WIDTH);
      }
    };
    const settle = ([x, y]: Point): [number, number, boolean] => {
      while (y > 1 && solid(x, y)) y--;
      for (let gy = Math.max(0, y); gy < map.water; gy++) if (!solid(x, gy) && solid(x, gy + 1)) return [x, gy, true];
      return [x, y, false];
    };
    const toggleMarker = (list: Point[], at: Point, remove: boolean) => {
      const near = list.findIndex((p) => Math.abs(p[0] - at[0]) <= 3 && Math.abs(settle(p)[1] - at[1]) <= 6);
      if (near >= 0) list.splice(near, 1);
      else if (!remove) list.push(at);
    };

    const cellAt = (e: { clientX: number; clientY: number }): Point => {
      const r = canvas.getBoundingClientRect();
      const px = ((e.clientX - r.left) / r.width) * W;
      const py = ((e.clientY - r.top) / r.height) * H;
      return [cam.x + px / (CELL * zoom), cam.y + py / (CELL * zoom)];
    };
    let hover: Point | null = null;
    let drag: { start: Point; last: Point; v: number; tool: Tool } | null = null;
    let pan: { x: number; y: number; cx: number; cy: number } | null = null;
    let spaceHeld = false;
    let paintMs = 0;
    const status = document.getElementById("map-status");

    const onDown = (e: PointerEvent) => {
      canvas.focus();
      canvas.setPointerCapture?.(e.pointerId);
      if (e.button !== 0 || spaceHeld) {
        pan = { x: e.clientX, y: e.clientY, cx: cam.x, cy: cam.y };
        return;
      }
      const at = cellAt(e);
      const cell: Point = [Math.floor(at[0]), Math.floor(at[1])];
      const remove = erase || e.altKey;
      const v = remove ? 0 : 1;
      remember();
      if (tool === "spawn" || tool === "crate") {
        if (cell[0] >= 0 && cell[0] < WIDTH && cell[1] > 0 && cell[1] < HEIGHT) toggleMarker(tool === "spawn" ? map.spawns : map.crates, cell, remove);
        keep();
        return;
      }
      if (tool === "fill") {
        if (cell[0] >= 0 && cell[0] < WIDTH && cell[1] >= 0 && cell[1] < HEIGHT) flood(cell[0], cell[1], v);
        ground.markDirty();
        keep();
        return;
      }
      if (tool === "sea") map.water = Math.max(20, Math.min(HEIGHT - 1, cell[1]));
      if (tool === "brush") {
        dab(at[0], at[1], v);
        ground.markDirty();
      }
      drag = { start: at, last: at, v, tool };
    };
    const onMove = (e: PointerEvent) => {
      if (pan) {
        const r = canvas.getBoundingClientRect();
        cam.x = pan.cx - ((e.clientX - pan.x) / r.width) * viewW();
        cam.y = pan.cy - ((e.clientY - pan.y) / r.height) * viewH();
        return;
      }
      const at = cellAt(e);
      hover = at;
      if (status) status.textContent = `${Math.floor(at[0])}, ${Math.floor(at[1])}`;
      if (!drag) return;
      if (drag.tool === "brush") {
        const [lx, ly] = drag.last;
        const n = Math.max(1, Math.ceil(Math.hypot(at[0] - lx, at[1] - ly) / Math.max(0.5, size / 4)));
        for (let i = 1; i <= n; i++) dab(lx + ((at[0] - lx) * i) / n, ly + ((at[1] - ly) * i) / n, drag.v);
        ground.markDirty();
      }
      if (drag.tool === "sea") map.water = Math.max(20, Math.min(HEIGHT - 1, Math.floor(at[1])));
      drag.last = at;
    };
    const onUp = () => {
      pan = null;
      if (!drag) return;
      if (drag.tool === "rect" || drag.tool === "ellipse") shape(drag.start, drag.last, drag.v, drag.tool === "ellipse");
      drag = null;
      ground.markDirty();
      keep();
    };
    const onLeave = () => {
      hover = null;
      if (status) status.textContent = "";
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
        cam.x += (e.deltaX / canvas.getBoundingClientRect().width) * viewW();
        return;
      }
      const before = cellAt(e);
      zoom = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, zoom * Math.exp(-e.deltaY * 0.0015)));
      const after = cellAt(e);
      cam.x += before[0] - after[0];
      cam.y += before[1] - after[1];
    };
    const typing = (t: EventTarget | null) => t instanceof HTMLElement && /^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName);
    const onKey = (e: KeyboardEvent) => {
      if (typing(e.target)) return;
      if (e.code === "Space") {
        spaceHeld = e.type === "keydown";
        e.preventDefault();
        return;
      }
      if (e.type !== "keydown") return;
      const k = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && k === "z") {
        e.preventDefault();
        if (e.shiftKey) onRedo();
        else onUndo();
      } else if ((e.ctrlKey || e.metaKey) && k === "y") onRedo();
      else if (e.ctrlKey || e.metaKey || e.altKey) return;
      else if (KEYS[k]) setTool(KEYS[k]);
      else if (k === "x") {
        erase = !erase;
        mark();
      } else if (k === "[") setSize(size - 1);
      else if (k === "]") setSize(size + 1);
    };
    const noMenu = (e: Event) => e.preventDefault();
    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", onUp);
    canvas.addEventListener("pointerleave", onLeave);
    canvas.addEventListener("wheel", onWheel, { passive: false });
    canvas.addEventListener("contextmenu", noMenu);
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onKey);

    const clampCam = () => {
      cam.x = Math.max(-EDGE_VIEW - 20, Math.min(WIDTH + EDGE_VIEW + 20 - viewW(), cam.x));
      cam.y = Math.max(Math.min(-6, HEIGHT + 2 - viewH()), Math.min(HEIGHT + 10 - viewH(), cam.y));
    };
    const drawSpawns = () => {
      const s = CELL;
      map.spawns
        .slice()
        .sort((a, b) => a[0] - b[0])
        .forEach((p, i) => {
          const [x, y, grounded] = settle(p);
          ctx.globalAlpha = grounded ? 1 : 0.35;
          if (ready(art.wizard)) {
            const sheet = wizardSheet(art.wizard, COLORS[i % COLORS.length]);
            const h = SHEET_TALL * s;
            const w = (h * WIZARD_W) / WIZARD_H;
            ctx.drawImage(sheet, WIZARD.idle * WIZARD_W, 0, WIZARD_W, WIZARD_H, (x + 0.5) * s - w / 2, (y + 1) * s - h, w, h);
          }
          tag((x + 0.5) * s, (y - SHEET_TALL + 0.5) * s, String(i + 1), COLORS[i % COLORS.length]);
          ctx.globalAlpha = 1;
        });
    };
    const drawCrates = () => {
      const s = CELL;
      const size = 13;
      for (const p of map.crates) {
        const [x, y, grounded] = settle(p);
        ctx.globalAlpha = grounded ? 1 : 0.35;
        const cx = (x + 0.5) * s;
        const feet = (y + 1) * s;
        if (ready(art.crates)) ctx.drawImage(art.crates, CRATE_FRAME.mana * CRATE_SIZE, 0, CRATE_SIZE, CRATE_SIZE, cx - size / 2, feet - size, size, size);
        else {
          ctx.fillStyle = "#b45309";
          ctx.fillRect(cx - size / 2, feet - size, size, size);
        }
        ctx.globalAlpha = 1;
      }
    };
    const tag = (x: number, y: number, text: string, color: string) => {
      ctx.font = `bold ${12 / zoom}px ui-sans-serif, system-ui`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const r = 8 / zoom;
      ctx.fillStyle = color;
      ctx.strokeStyle = "#111827";
      ctx.lineWidth = 2 / zoom;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#fff";
      ctx.fillText(text, x, y + 0.5 / zoom);
    };
    const drawTop = () => {
      if (cam.y >= 0) return;
      const s = CELL;
      const x0 = (cam.x - 1) * s;
      const x1 = (cam.x + viewW() + 1) * s;
      ctx.fillStyle = "rgba(17,24,39,0.45)";
      ctx.fillRect(x0, (cam.y - 1) * s, x1 - x0, (1 - cam.y) * s);
      ctx.save();
      ctx.setLineDash([10 / zoom, 6 / zoom]);
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 2 / zoom;
      ctx.beginPath();
      ctx.moveTo(x0, 0);
      ctx.lineTo(x1, 0);
      ctx.stroke();
      ctx.restore();
      ctx.font = `bold ${12 / zoom}px ui-sans-serif, system-ui`;
      ctx.textAlign = "left";
      ctx.textBaseline = "bottom";
      ctx.fillStyle = "#fff";
      ctx.fillText("Top of the map", (cam.x + 1) * s, -4 / zoom);
    };
    const drawCursor = () => {
      const s = CELL;
      ctx.save();
      ctx.lineWidth = 2 / zoom;
      ctx.setLineDash([6 / zoom, 4 / zoom]);
      ctx.strokeStyle = erase ? "#ef4444" : "#ffffff";
      if (drag && (drag.tool === "rect" || drag.tool === "ellipse")) {
        const [a, b] = [drag.start, drag.last];
        const [x0, y0] = [Math.min(a[0], b[0]), Math.min(a[1], b[1])];
        const [w, h] = [Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])];
        ctx.fillStyle = drag.v ? "rgba(255,255,255,0.25)" : "rgba(239,68,68,0.25)";
        ctx.beginPath();
        if (drag.tool === "rect") ctx.rect(x0 * s, y0 * s, w * s, h * s);
        else ctx.ellipse((x0 + w / 2) * s, (y0 + h / 2) * s, (w / 2) * s, (h / 2) * s, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (hover && tool === "brush") {
        ctx.beginPath();
        ctx.arc(hover[0] * s, hover[1] * s, (size / 2) * s, 0, Math.PI * 2);
        ctx.stroke();
      } else if (hover && tool === "sea") {
        ctx.beginPath();
        ctx.moveTo(-EDGE_VIEW * s, Math.floor(hover[1]) * s);
        ctx.lineTo((WIDTH + EDGE_VIEW) * s, Math.floor(hover[1]) * s);
        ctx.stroke();
      }
      ctx.restore();
    };

    let raf = 0;
    const render = (now: number) => {
      raf = requestAnimationFrame(render);
      if (ground.dirty) {
        const flat = !!drag && drag.tool === "brush" && paintMs > 30;
        const t0 = performance.now();
        ground.build([], flat);
        if (!flat) paintMs = performance.now() - t0;
      }
      clampCam();
      ctx.setTransform(pixelScale, 0, 0, pixelScale, 0, 0);
      ground.drawBackground(now);
      ctx.save();
      ctx.scale(zoom, zoom);
      ctx.translate(-cam.x * CELL, -cam.y * CELL);
      if (ground.drawLand()) {
        ground.drawEdgeLines(map.water);
        drawCrates();
        drawSpawns();
        ground.drawWater(now, map.water);
        drawTop();
        drawCursor();
      }
      ctx.restore();
    };
    raf = requestAnimationFrame(render);

    this.cleanup = () => {
      cancelAnimationFrame(raf);
      clearTimeout(saveTimer);
      resize.disconnect();
      canvas.removeEventListener("editor:save", onSave);
      canvas.removeEventListener("editor:play", onPlay);
      canvas.removeEventListener("editor:undo", onUndo);
      canvas.removeEventListener("editor:redo", onRedo);
      canvas.removeEventListener("editor:tool", onTool);
      canvas.removeEventListener("editor:mode", onMode);
      sizeInput?.removeEventListener("input", onSize);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKey);
    };
  },

  destroyed(this: Hook) {
    this.cleanup?.();
  },
};

export const MapArtUpload = {
  mounted(this: Hook & { upload: (name: string, files: File[]) => void }) {
    this.el.addEventListener("change", async (e) => {
      const input = e.target as HTMLInputElement;
      const file = input.files?.[0];
      const kind = input.dataset.kind;
      if (!file || !kind) return;
      input.value = "";
      if (file.type === "image/webp") return this.upload(kind, [file]);
      const bitmap = await createImageBitmap(file);
      const c = document.createElement("canvas");
      c.width = bitmap.width;
      c.height = bitmap.height;
      c.getContext("2d")!.drawImage(bitmap, 0, 0);
      const blob = await new Promise<Blob | null>((done) => c.toBlob(done, "image/webp", 0.88));
      if (blob) this.upload(kind, [new File([blob], file.name.replace(/\.\w+$/, "") + ".webp", { type: "image/webp" })]);
    });
  },
};

export default MapEditor;
