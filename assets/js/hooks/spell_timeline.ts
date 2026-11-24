// A Spellslingers timeline as the server records it (`Timeline` in
// lib/flamingo/game_modes/spellslingers/timeline.ex), and its clock: which step plays at
// which millisecond. The arena draws from these; nothing here touches the canvas.

export type Point = [number, number];

// A spell's flight (in cells) from step `start`; it blasts `radius` wide where it ends
// when it `hit` something.
export type Segment = { path: Point[]; start: number; spell: string; radius: number; hit: boolean };

// One thing a timeline does at a moment: `at` is its step, `ms` when it plays after the
// timeline starts. Each that changes a unit carries the health it leaves.
export type TimelineEvent = {
  kind: "hit" | "land" | "ko" | "crate" | "tide" | "sudden";
  at: number;
  ms: number;
  id?: string | null;
  hp?: number;
  sea?: boolean;
  crate?: string;
  level?: number;
};

// A unit moving along a path (unit cells) from step `start`.
export type Move = { id: string; kind: "knock" | "fall" | "jump" | "blink"; start: number; path: Point[] };

// Everything one action does, in order, as the server worked it out: a cast, a step or
// jump that drops, the end of a turn. Clients play it as given; the server waits
// `duration_ms` before anything follows.
export type Timeline = {
  id: number;
  caster_id: string | null;
  spell: string | null;
  segments: Segment[];
  moves: Move[];
  events: TimelineEvent[];
  shake: boolean;
  grand?: boolean;
  auras: { id: string; kind: string }[];
  flight_steps: number;
  // A knockout slows the timeline from `slow_at`; the Hallowed Orb holds still for a beat.
  slow_at: number | null;
  beat: { at: number; ms: number } | null;
  lead_ms: number;
  duration_ms: number;
};

// A knockout's knockbacks open at 0.35 speed for KO_SLOW_MS, then ease back to full
// speed over the next KO_SLOW_MS (the server's `@ko_slow_ms`).
const KO_SLOW_MS = 250;

// How long the slowed-down stretch takes to play `played` ms of the simulation.
function unwarp(played: number) {
  const k = KO_SLOW_MS;
  if (played <= 0.35 * k) return played / 0.35;
  if (played <= 1.025 * k) {
    const a = 0.65 / (2 * k);
    const c = 0.35 * k - played;
    return k + (-0.35 + Math.sqrt(0.35 * 0.35 - 4 * a * c)) / (2 * a);
  }
  return played + 0.975 * k;
}

// When step `at` plays, in ms after the timeline starts, as the server works it out
// (`Timeline.ms`). `stepMs` is how long one step takes on screen.
export function msAt(timeline: Timeline, at: number, stepMs: number) {
  const beat = timeline.beat && at > timeline.beat.at ? timeline.beat.ms : 0;
  if (timeline.slow_at !== null && at > timeline.slow_at) {
    return timeline.lead_ms + timeline.slow_at * stepMs + beat + unwarp((at - timeline.slow_at) * stepMs);
  }
  return timeline.lead_ms + at * stepMs + beat;
}

// The last step anything in the timeline happens at.
export function lastStep(timeline: Timeline) {
  return Math.max(
    timeline.flight_steps,
    ...timeline.segments.map((g) => g.start + g.path.length - 1),
    ...timeline.moves.map((m) => m.start + m.path.length - 1),
    ...timeline.events.map((e) => e.at),
  );
}

// The step playing `elapsed` ms after the timeline started: `msAt` the other way round.
// It is negative while a grand spell's title card plays, and carries on at full speed
// past the timeline's end.
export function stepAt(timeline: Timeline, elapsed: number, stepMs: number) {
  if (elapsed < timeline.lead_ms) return (elapsed - timeline.lead_ms) / stepMs;
  // The Hallowed Orb's beat holds still on its impact step.
  const { beat } = timeline;
  if (beat && elapsed >= msAt(timeline, beat.at, stepMs) && elapsed < msAt(timeline, beat.at, stepMs) + beat.ms) return beat.at;
  let lo = 0;
  let hi = lastStep(timeline) + 1;
  if (msAt(timeline, hi, stepMs) <= elapsed) return hi + (elapsed - msAt(timeline, hi, stepMs)) / stepMs;
  for (let i = 0; i < 32; i++) {
    const mid = (lo + hi) / 2;
    if (msAt(timeline, mid, stepMs) <= elapsed) lo = mid;
    else hi = mid;
  }
  return lo;
}

// Where a path is at a (fractional) step along it, holding at either end.
export function pointAt(path: Point[], index: number): Point {
  const last = path.length - 1;
  const i = Math.max(0, Math.min(Math.floor(index), last));
  const f = Math.min(1, Math.max(0, index - i));
  const [x0, y0] = path[i];
  const [x1, y1] = path[Math.min(i + 1, last)];
  return [x0 + (x1 - x0) * f, y0 + (y1 - y0) * f];
}
