export type Point = [number, number];

export type Segment = { path: Point[]; start: number; spell: string; radius: number; hit: boolean };

// One thing a timeline does at a moment: `at` is its step, `ms` when it plays after the
// timeline starts. Each that changes a unit carries the health it leaves.
export type TimelineEvent = {
  kind: "hit" | "land" | "ko" | "crate" | "tide" | "sudden" | "dig";
  at: number;
  ms: number;
  id?: string | null;
  hp?: number;
  sea?: boolean;
  crate?: string;
  level?: number;
  circles?: [number, number, number][];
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
  slow_at: number | null;
  beat: { at: number; ms: number } | null;
  lead_ms: number;
  duration_ms: number;
};

const KO_SLOW_MS = 250;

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

export function msAt(timeline: Timeline, at: number, stepMs: number) {
  const beat = timeline.beat && at > timeline.beat.at ? timeline.beat.ms : 0;
  if (timeline.slow_at !== null && at > timeline.slow_at) {
    return timeline.lead_ms + timeline.slow_at * stepMs + beat + unwarp((at - timeline.slow_at) * stepMs);
  }
  return timeline.lead_ms + at * stepMs + beat;
}

export function lastStep(timeline: Timeline) {
  return Math.max(
    timeline.flight_steps,
    ...timeline.segments.map((g) => g.start + g.path.length - 1),
    ...timeline.moves.map((m) => m.start + m.path.length - 1),
    ...timeline.events.map((e) => e.at),
  );
}

export function stepAt(timeline: Timeline, elapsed: number, stepMs: number) {
  if (elapsed < timeline.lead_ms) return (elapsed - timeline.lead_ms) / stepMs;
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

export function pointAt(path: Point[], index: number): Point {
  const last = path.length - 1;
  const i = Math.max(0, Math.min(Math.floor(index), last));
  const f = Math.min(1, Math.max(0, index - i));
  const [x0, y0] = path[i];
  const [x1, y1] = path[Math.min(i + 1, last)];
  return [x0 + (x1 - x0) * f, y0 + (y1 - y0) * f];
}
