import { CANVAS_WIDTH, CANVAS_HEIGHT, clear, drawBetween, fill } from "../lib/canvas";

export type DrawEvent = { drawn_at?: number } & (
  | { event_type: "start"; x: number; y: number; color: string; line_width: number }
  | { event_type: "draw"; start_x: number; start_y: number; end_x: number; end_y: number; color: string; line_width: number }
  | { event_type: "end"; start_x: number; start_y: number; end_x: number; end_y: number; color: string; line_width: number }
  | { event_type: "fill"; x: number; y: number; color: string }
  | { event_type: "clear" }
  | { event_type: "undo" }
  | { event_type: "redo" });

// Compact representation used for share links and final-drawing payloads:
// pen stroke polyline (delta-encoded after the first point), flood fill, or
// canvas clear.
export type CompactOp =
  | ["p", string, number, number[]]
  | ["f", string, number, number]
  | ["c"];

export const opsToEvents = (ops: CompactOp[]) => {
  const events: DrawEvent[] = [];

  for (const op of ops) {
    if (op[0] === "p") {
      const [, color, lineWidth, nums] = op;
      let x = nums[0];
      let y = nums[1];
      events.push({ event_type: "start", x, y, color, line_width: lineWidth });
      for (let i = 2; i + 1 < nums.length; i += 2) {
        const nextX = x + nums[i];
        const nextY = y + nums[i + 1];
        events.push({
          event_type: "draw",
          start_x: x, start_y: y,
          end_x: nextX, end_y: nextY,
          color, line_width: lineWidth,
        });
        x = nextX;
        y = nextY;
      }
    } else if (op[0] === "f") {
      events.push({ event_type: "fill", x: op[2], y: op[3], color: op[1] });
    } else if (op[0] === "c") {
      events.push({ event_type: "clear" });
    }
  }

  return events;
};

interface Point {
  x: number;
  y: number;
}

type ActiveTool = "pen" | "fill";
export type DrawingConstraint = "hidden_canvas" | "single_stroke" | "straight_lines" | "rotating_canvas" | "mirror" | "big_brush" | "rainbow_strokes" | "fading_ink" | "kaleidoscope" | "wrapped_present" | "jumper" | "";

interface DrawingCanvasHook {
  el: HTMLElement;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  isDrawer: boolean;
  constraint: DrawingConstraint;
  isPainting: boolean;
  strokeUsed: boolean;
  straightStart: Point | null;
  lastCoord: Point | null;
  selectedColor: string;
  selectedThickness: number;
  activeTool: ActiveTool;
  eventStack: DrawEvent[];
  redoStack: DrawEvent[][];
  finalReplayToken: number;
  fadeTimer?: number;
  spinFrame?: number;
  syncSpin: () => void;
  wrapTimer?: number;
  syncWrap: () => void;
  voteFlash?: Animation;
  clockOffset: number;
  redraw: () => void;
  replayFinalDrawingListener?: () => void;
  handleEvent: <T>(event: string, callback: (payload: T) => void) => void;
  pushEvent: (event: string, payload: DrawEvent) => void;
  replayFinalDrawing: () => void;
  setupDrawerEvents: () => void;
  setupToolbar: () => void;
  performUndo: () => void;
  performRedo: () => void;
  performClear: () => void;
}

const isUndoBoundary = (type: string) =>
  type === "start" || type === "fill" || type === "clear";

// Each canvas's pixels live here and are only ever written out. Reading them
// back with getImageData returns slightly randomised pixels in browsers with
// canvas fingerprinting protection (Safari, Firefox, Brave), and writing that
// back on every stroke segment piles the noise up into static around lines.
const pixels = new WeakMap<CanvasRenderingContext2D, ImageData>();

const jumper = "M280 36 Q350 112 420 36 L506 70 Q528 78 546 108 L666 338 L579 384 L500 222 L500 461 H200 V222 L121 384 L34 338 L154 108 Q172 78 194 70 Z";
const seams = "M255 46 Q350 164 445 46 M200 425 H500 M50 308 L137 353 M650 308 L563 353";

let jumperMask: ImageData | undefined;

const jumperEdges = () => {
  if (!jumperMask) {
    const ctx = new OffscreenCanvas(CANVAS_WIDTH, CANVAS_HEIGHT).getContext("2d")!;
    ctx.lineWidth = 4;
    ctx.stroke(new Path2D(`${jumper} ${seams}`));
    jumperMask = ctx.getImageData(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  }
  return jumperMask;
};

const frameJumper = (ctx: CanvasRenderingContext2D) => {
  ctx.save();
  ctx.fillStyle = "#fff";
  ctx.fill(new Path2D(`M0 0H700V500H0Z ${jumper}`), "evenodd");
  ctx.lineJoin = "round";
  ctx.lineWidth = 7;
  ctx.strokeStyle = "#151118";
  ctx.stroke(new Path2D(jumper));
  ctx.lineWidth = 5;
  ctx.stroke(new Path2D(seams));
  ctx.lineWidth = 2;
  ctx.setLineDash([3, 8]);
  ctx.stroke(new Path2D("M245 51 Q350 184 455 51 M200 415 H500 M55 299 L142 344 M645 299 L558 344"));
  ctx.restore();
};

const canvasEffect = (
  ctx: CanvasRenderingContext2D,
  fn: (imageData: ImageData) => void,
  constraint: DrawingConstraint = ""
) => {
  let imageData = pixels.get(ctx);
  if (!imageData) {
    imageData = ctx.createImageData(CANVAS_WIDTH, CANVAS_HEIGHT);
    clear(imageData);
    pixels.set(ctx, imageData);
  }
  fn(imageData);
  ctx.putImageData(imageData, 0, 0);
  if (constraint === "jumper") frameJumper(ctx);
};

const renderDrawEvent = (imageData: ImageData, event: DrawEvent) => {
  switch (event.event_type) {
    case "start":
      drawBetween(event.x, event.y, event.x, event.y, event.line_width, event.color, imageData);
      break;
    case "draw":
    case "end":
      drawBetween(event.start_x, event.start_y, event.end_x, event.end_y, event.line_width, event.color, imageData);
      break;
    case "fill":
      fill(event.x, event.y, event.color, imageData);
      break;
    case "clear":
      clear(imageData);
      break;
  }
};

// The four quarter-turns about the canvas centre and their reflections, as
// [a, b, c, d] in (x, y) -> (a·x + b·y, c·x + d·y). Stored drawings keep only
// the drawer's own strokes; every canvas adds the copies when rendering.
const KALEIDOSCOPE = [
  [1, 0, 0, 1], [0, -1, 1, 0], [-1, 0, 0, -1], [0, 1, -1, 0],
  [-1, 0, 0, 1], [0, 1, 1, 0], [1, 0, 0, -1], [0, -1, -1, 0],
];

export const kaleidoscopeEvents = (event: DrawEvent) => {
  if (!("color" in event)) return [event];

  return KALEIDOSCOPE.flatMap(([a, b, c, d]): DrawEvent[] => {
    const cx = CANVAS_WIDTH / 2;
    const cy = CANVAS_HEIGHT / 2;
    const at = (x: number, y: number) =>
      [cx + a * (x - cx) + b * (y - cy), cy + c * (x - cx) + d * (y - cy)];

    switch (event.event_type) {
      case "start": {
        const [x, y] = at(event.x, event.y);
        return [{ ...event, x, y }];
      }
      case "draw":
      case "end": {
        const [start_x, start_y] = at(event.start_x, event.start_y);
        const [end_x, end_y] = at(event.end_x, event.end_y);
        return [{ ...event, start_x, start_y, end_x, end_y }];
      }
      case "fill": {
        const [x, y] = at(event.x, event.y);
        const inside = x >= 0 && x < CANVAS_WIDTH && y >= 0 && y < CANVAS_HEIGHT;
        return inside ? [{ ...event, x, y }] : [];
      }
    }
  });
};

const renderConstrainedEvent = (imageData: ImageData, event: DrawEvent, constraint: DrawingConstraint) => {
  if (constraint === "jumper" && event.event_type === "fill") {
    fill(event.x, event.y, event.color, imageData, jumperEdges());
    return;
  }
  const events = constraint === "kaleidoscope" ? kaleidoscopeEvents(event) : [event];
  for (const e of events) renderDrawEvent(imageData, e);
};

export const fadingEvent = (event: DrawEvent, now: number): DrawEvent | null => {
  if (!("color" in event) || event.drawn_at === undefined) return event;
  const age = Math.max(0, (now - event.drawn_at) / 5000);
  if (age >= 1) return null;
  const color = "#" + [1, 3, 5].map((offset) => {
    const channel = parseInt(event.color.slice(offset, offset + 2), 16);
    return Math.round(channel + (255 - channel) * age).toString(16).padStart(2, "0");
  }).join("");
  return { ...event, color };
};

const renderEvents = (
  ctx: CanvasRenderingContext2D,
  events: DrawEvent[],
  now?: number,
  constraint: DrawingConstraint = ""
) => {
  canvasEffect(ctx, (imageData) => {
    clear(imageData);
    for (const e of events) {
      const visible = now === undefined ? e : fadingEvent(e, now);
      if (visible) renderConstrainedEvent(imageData, visible, constraint);
    }
  }, constraint);
};

export const replayEvents = (
  ctx: CanvasRenderingContext2D,
  events: DrawEvent[],
  isCurrentReplay: () => boolean,
  constraint: DrawingConstraint = "",
  delayMs = 15
) => {
  canvasEffect(ctx, (imageData) => clear(imageData), constraint);

  if (events.length === 0) return;

  let index = 0;

  const renderNext = () => {
    if (!isCurrentReplay()) return;

    canvasEffect(ctx, (imageData) => {
      renderConstrainedEvent(imageData, events[index], constraint);
    }, constraint);

    index += 1;

    if (index < events.length) {
      window.setTimeout(renderNext, delayMs);
    }
  };

  renderNext();
};

const findUndoBoundaryIndex = (events: DrawEvent[]): number => {
  for (let i = events.length - 1; i >= 0; i--) {
    if (isUndoBoundary(events[i].event_type)) {
      return i;
    }
  }
  return -1;
};

const translatePointerToCanvas = (
  e: PointerEvent,
  canvas: HTMLCanvasElement,
  constraint: DrawingConstraint
): [number, number] => {
  const scaleX = CANVAS_WIDTH / canvas.clientWidth;
  const scaleY = CANVAS_HEIGHT / canvas.clientHeight;
  const localX = Math.max(0, Math.min(CANVAS_WIDTH, e.offsetX * scaleX));
  const localY = Math.max(0, Math.min(CANVAS_HEIGHT, e.offsetY * scaleY));
  return [constraint === "mirror" ? CANVAS_WIDTH - localX : localX, localY];
};

export const tornStrips = (strips: number, endsAt: number, turnLength: number, now: number) => {
  const sinceFirst = now - (endsAt - turnLength * 900);
  return Math.max(0, Math.min(strips, Math.floor(sinceFirst * (strips - 1) / (turnLength * 800)) + 1));
};

const TEAR_ORDER = [3, 6, 1, 4, 7, 0, 5, 2];

// One second of warning, then one eight-second rotation. Absolute server time
// means reconnects and unrelated LiveView patches cannot restart the effect.
export const spinProgress = (startedAt: number, now: number) =>
  Math.max(0, Math.min(1, (now - startedAt - 1000) / 8000));

const DrawingCanvas = {
  mounted(this: DrawingCanvasHook) {
    this.canvas = this.el.querySelector("canvas") as HTMLCanvasElement;
    this.ctx = this.canvas.getContext("2d", { willReadFrequently: true })!;
    this.isDrawer = this.el.dataset.isDrawer === "true";
    this.constraint = (this.el.dataset.constraint ?? "") as DrawingConstraint;
    this.isPainting = false;
    this.strokeUsed = false;
    this.straightStart = null;
    this.lastCoord = null as Point | null;
    this.selectedColor = "#000000";
    this.selectedThickness = 9;
    this.activeTool = "pen";
    this.eventStack = [] as DrawEvent[];
    this.redoStack = [] as DrawEvent[][];
    this.finalReplayToken = 0;
    this.clockOffset = 0;

    if (this.constraint === "big_brush") this.selectedThickness = 45;
    if (this.constraint === "fading_ink" && !this.el.dataset.finalDrawingEvents) {
      this.fadeTimer = window.setInterval(() => this.redraw(), 100);
    }

    canvasEffect(this.ctx, clear, this.constraint);

    if (this.isDrawer && this.constraint === "hidden_canvas") {
      this.canvas.classList.add("roulette-hidden-canvas");
    }

    if (this.isDrawer && this.constraint === "rotating_canvas") {
      this.canvas
        .closest(".drawing-canvas-frame")
        ?.classList.add("roulette-rotating-canvas-frame");
    }

    if (this.el.dataset.finalDrawingEvents) {
      const ops = JSON.parse(this.el.dataset.finalDrawingEvents) as CompactOp[];
      this.eventStack = opsToEvents(ops);
      renderEvents(this.ctx, this.eventStack, undefined, this.constraint);

      if (this.el.dataset.finalDrawingReplay === "true") {
        this.replayFinalDrawing();
      }
    }

    if (this.isDrawer) {
      this.setupDrawerEvents();
      this.setupToolbar();
    }

    // Pushes describe the live canvas; static drawings keep their own events.
    const isStatic = this.el.dataset.finalDrawingEvents !== undefined;

    this.handleEvent("draw_event", (event: DrawEvent) => {
      if (isStatic) return;
      this.redoStack = [];

      if (event.event_type === "undo") {
        const idx = findUndoBoundaryIndex(this.eventStack);
        if (idx >= 0) {
          this.eventStack.splice(idx);
        }
        this.redraw();
        return;
      }

      this.eventStack.push(event);
      canvasEffect(this.ctx, (imageData: ImageData) => {
        renderConstrainedEvent(imageData, event, this.constraint);
      }, this.constraint);
    });

    this.handleEvent("drawing_state", (data: { events: DrawEvent[]; server_now?: number }) => {
      if (isStatic) return;
      if (data.server_now !== undefined) this.clockOffset = data.server_now - Date.now();
      this.eventStack = [...data.events];
      this.redoStack = [];
      this.redraw();
      this.syncSpin();
      this.syncWrap();
    });

    this.handleEvent("drawing_vote", ({ vote }: { vote: "up" | "down" }) => {
      const overlay = this.el.querySelector<HTMLElement>("[data-vote-flash]");
      if (!overlay) return;

      this.voteFlash?.cancel();
      const color = vote === "up" ? "34, 197, 94" : "239, 68, 68";
      overlay.style.boxShadow = `inset 0 0 90px 30px rgba(${color}, 0.85), inset 0 0 24px 8px rgb(${color})`;
      const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      this.voteFlash = overlay.animate(
        [{ opacity: reducedMotion ? 0.35 : 1 }, { opacity: 0 }],
        { duration: reducedMotion ? 250 : 800, easing: "ease-out" }
      );
    });

    this.replayFinalDrawingListener = () => {
      this.replayFinalDrawing();
    };
    window.addEventListener("flamingo:replay-final-drawings", this.replayFinalDrawingListener);
    this.syncSpin();
    this.syncWrap();
  },

  syncWrap(this: DrawingCanvasHook) {
    window.clearInterval(this.wrapTimer);
    const wrap = this.el.querySelector<HTMLElement>("[data-wrap]");
    if (!wrap) return;
    const { constraint, phase, turnEndsAt, turnLength } = this.el.dataset;
    wrap.hidden = constraint !== "wrapped_present" || phase !== "playing" || !turnEndsAt || !turnLength;
    if (wrap.hidden) return;

    const strips = wrap.querySelectorAll(".present-wrap-strip");
    const tick = () => {
      const torn = tornStrips(strips.length, Number(turnEndsAt), Number(turnLength), Date.now() + this.clockOffset);
      TEAR_ORDER.forEach((strip, i) => strips[strip].toggleAttribute("data-torn", i < torn));
    };
    tick();
    this.wrapTimer = window.setInterval(tick, 250);
  },

  syncSpin(this: DrawingCanvasHook) {
    window.cancelAnimationFrame(this.spinFrame ?? 0);
    const frame = this.canvas.closest<HTMLElement>(".drawing-canvas-frame");
    const status = this.el.querySelector<HTMLElement>("[data-spin-status]");
    if (!frame || !status) return;
    frame.style.removeProperty("transform");
    status.hidden = true;
    if (!this.el.dataset.spinStartedAt || this.el.dataset.phase !== "playing") return;

    const startedAt = Number(this.el.dataset.spinStartedAt);
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const tick = () => {
      const now = Date.now() + this.clockOffset;
      const progress = spinProgress(startedAt, now);
      if (progress >= 1) {
        frame.style.removeProperty("transform");
        status.hidden = true;
        return;
      }
      status.hidden = false;
      const text = progress === 0 ? "Spin incoming!" : `Canvas spin · ${Math.ceil((1 - progress) * 8)}s`;
      if (status.textContent !== text) status.textContent = text;
      if (progress > 0) {
        frame.style.transform = reducedMotion.matches
          ? "rotate(180deg)"
          : `rotate(${progress * 360}deg) scale(0.56)`;
      }
      this.spinFrame = window.requestAnimationFrame(tick);
    };
    tick();
  },

  redraw(this: DrawingCanvasHook) {
    const fading = this.constraint === "fading_ink" && this.el.dataset.phase === "playing";
    renderEvents(this.ctx, this.eventStack, fading ? Date.now() + this.clockOffset : undefined, this.constraint);
  },

  updated(this: DrawingCanvasHook) {
    if (this.fadeTimer) this.redraw();
    this.syncSpin();
    this.syncWrap();
  },

  replayFinalDrawing(this: DrawingCanvasHook) {
    if (this.el.dataset.finalDrawingReplay !== "true") return;

    this.finalReplayToken += 1;
    const token = this.finalReplayToken;

    replayEvents(
      this.ctx,
      this.eventStack,
      () => this.finalReplayToken === token,
      this.constraint
    );
  },

  setupDrawerEvents(this: DrawingCanvasHook) {
    const canvas = this.canvas as HTMLCanvasElement;

    const pushDrawEvent = (event: DrawEvent) => {
      if (this.constraint === "fading_ink") event.drawn_at = Date.now() + this.clockOffset;
      this.eventStack.push(event);
      this.redoStack = [];
      canvasEffect(this.ctx, (imageData) => renderConstrainedEvent(imageData, event, this.constraint), this.constraint);
      this.pushEvent("draw_event", event);
    };

    canvas.addEventListener("pointerdown", (e: PointerEvent) => {
      e.preventDefault();
      if (this.constraint === "single_stroke" && this.strokeUsed) return;
      if (this.isPainting) return;

      if (this.constraint === "rainbow_strokes") {
        const colors = Array.from(this.el.querySelectorAll<HTMLElement>("[data-color]"),
          (button) => button.dataset.color!)
          .filter((color) => color !== this.selectedColor);
        this.selectedColor = colors[Math.floor(Math.random() * colors.length)];
      }

      const [x, y] = translatePointerToCanvas(e, canvas, this.constraint);

      if (this.activeTool === "fill") {
        const fillEvent: DrawEvent = {
          event_type: "fill", x: Math.round(x), y: Math.round(y), color: this.selectedColor,
        };
        pushDrawEvent(fillEvent);
        return;
      }

      this.isPainting = true;
      this.strokeUsed = true;
      this.lastCoord = { x, y };
      this.straightStart = { x, y };
      canvas.setPointerCapture(e.pointerId);

      const startEvent: DrawEvent = {
        event_type: "start", x, y,
        color: this.selectedColor, line_width: this.selectedThickness,
      };
      pushDrawEvent(startEvent);
    });

    canvas.addEventListener("pointermove", (e: PointerEvent) => {
      if (!this.isPainting) return;
      e.preventDefault();

      const [x, y] = translatePointerToCanvas(e, canvas, this.constraint);

      if (this.constraint === "straight_lines") {
        const start = this.straightStart ?? { x, y };
        renderEvents(this.ctx, this.eventStack);
        canvasEffect(this.ctx, (imageData: ImageData) => {
          renderDrawEvent(imageData, {
            event_type: "end",
            start_x: start.x, start_y: start.y, end_x: x, end_y: y,
            color: this.selectedColor, line_width: this.selectedThickness,
          });
        });
        return;
      }

      const prev: Point = this.lastCoord ?? { x, y };
      this.lastCoord = { x, y };

      const drawEvent: DrawEvent = {
        event_type: "draw",
        start_x: prev.x, start_y: prev.y, end_x: x, end_y: y,
        color: this.selectedColor, line_width: this.selectedThickness,
      };
      pushDrawEvent(drawEvent);
    });

    const handlePointerUp = (e: PointerEvent) => {
      if (!this.isPainting) return;
      // One Stroke stays connected even after releasing or cancelling the pointer.
      if (this.constraint === "single_stroke") return;
      this.isPainting = false;

      const [x, y] = translatePointerToCanvas(e, canvas, this.constraint);
      const prev: Point = this.constraint === "straight_lines"
        ? (this.straightStart ?? { x, y })
        : (this.lastCoord ?? { x, y });
      this.lastCoord = null;
      this.straightStart = null;

      const endEvent: DrawEvent = {
        event_type: "end",
        start_x: prev.x, start_y: prev.y, end_x: x, end_y: y,
        color: this.selectedColor, line_width: this.selectedThickness,
      };
      pushDrawEvent(endEvent);
    };

    canvas.addEventListener("pointerup", handlePointerUp);
    canvas.addEventListener("pointercancel", handlePointerUp);
  },

  performUndo(this: DrawingCanvasHook) {
    const idx = findUndoBoundaryIndex(this.eventStack);
    if (idx < 0) return;

    const removed = this.eventStack.splice(idx);
    this.redoStack.push(removed);
    this.redraw();
    this.pushEvent("draw_event", { event_type: "undo" });
  },

  performRedo(this: DrawingCanvasHook) {
    if (this.redoStack.length === 0) return;

    const restored = this.redoStack.pop()!;
    for (const event of restored) {
      this.eventStack.push(event);
      this.pushEvent("draw_event", event);
    }
    this.redraw();
  },

  performClear(this: DrawingCanvasHook) {
    const clearEvent: DrawEvent = { event_type: "clear" };
    this.eventStack.push(clearEvent);
    this.redoStack = [];
    canvasEffect(this.ctx, clear, this.constraint);
    this.pushEvent("draw_event", clearEvent);
  },

  setupToolbar(this: DrawingCanvasHook) {
    const selectGroup = (attr: string, ringClasses: string[], onSelect: (value: string) => void) => {
      this.el.querySelectorAll(`[${attr}]`).forEach((btn: HTMLElement) => {
        btn.addEventListener("click", () => {
          onSelect(btn.dataset[attr.replace("data-", "")]!);
          this.el.querySelectorAll(`[${attr}]`).forEach((b: HTMLElement) => {
            b.classList.remove(...ringClasses);
          });
          btn.classList.add(...ringClasses);
        });
      });
    };

    selectGroup("data-color", ["ring-2", "ring-offset-1"], (v) => { this.selectedColor = v; });
    selectGroup("data-size", ["bg-pink-300"], (v) => { this.selectedThickness = parseInt(v, 10); });
    selectGroup("data-tool", ["bg-pink-300"], (v) => { this.activeTool = v; });

    this.el.querySelector("[data-action='undo']")?.addEventListener("click", () => {
      this.performUndo();
    });

    this.el.querySelector("[data-action='redo']")?.addEventListener("click", () => {
      this.performRedo();
    });

    this.el.querySelector("[data-action='clear']")?.addEventListener("click", () => {
      this.performClear();
    });

    this.el.querySelector(`[data-color="#000000"]`)?.classList.add("ring-2", "ring-offset-1");
    this.el.querySelector(`[data-size="9"]`)?.classList.add("bg-pink-300");
    this.el.querySelector(`[data-tool="pen"]`)?.classList.add("bg-pink-300");

    if (this.constraint === "single_stroke") {
      this.el.querySelectorAll("[data-tool='fill'], [data-action]").forEach((button) => {
        (button as HTMLButtonElement).disabled = true;
        button.classList.add("cursor-not-allowed", "opacity-30");
      });
    }

    if (["straight_lines", "big_brush", "fading_ink"].includes(this.constraint)) {
      const fillButton = this.el.querySelector("[data-tool='fill']") as HTMLButtonElement | null;
      if (fillButton) {
        fillButton.disabled = true;
        fillButton.classList.add("cursor-not-allowed", "opacity-30");
      }
    }

    const disabledControls = this.constraint === "big_brush" ? "[data-size]"
      : this.constraint === "rainbow_strokes" ? "[data-color]"
      : this.constraint === "fading_ink" ? "[data-action='redo']" : null;
    if (disabledControls) {
      this.el.querySelectorAll<HTMLButtonElement>(disabledControls).forEach((button) => {
        button.disabled = true;
        button.classList.remove("bg-pink-300", "ring-2", "ring-offset-1");
        button.classList.add("cursor-not-allowed", "opacity-30");
      });
    }
  },

  destroyed(this: DrawingCanvasHook) {
    this.finalReplayToken += 1;
    window.clearInterval(this.fadeTimer);
    window.cancelAnimationFrame(this.spinFrame ?? 0);
    window.clearInterval(this.wrapTimer);
    this.voteFlash?.cancel();

    if (this.replayFinalDrawingListener) {
      window.removeEventListener("flamingo:replay-final-drawings", this.replayFinalDrawingListener);
    }
  },
};

export default DrawingCanvas;
