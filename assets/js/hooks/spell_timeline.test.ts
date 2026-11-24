import { expect, test } from "bun:test";
import { lastStep, msAt, pointAt, stepAt, type Timeline } from "./spell_timeline";

// One step as played: the server's @dt (0.04 s) at its @playback_speed (2.2).
const STEP_MS = 40 / 2.2;

const timeline = (attrs: Partial<Timeline>): Timeline => ({
  id: 1,
  caster_id: null,
  spell: null,
  segments: [],
  moves: [],
  events: [],
  shake: false,
  auras: [],
  flight_steps: 0,
  slow_at: null,
  beat: null,
  lead_ms: 0,
  duration_ms: 0,
  ...attrs,
});

// Each row is a timeline and [step, ms] pairs printed by the server's `Timeline.ms/2`,
// so the two clocks cannot drift apart unnoticed.
const SERVER: [Partial<Timeline>, [number, number][]][] = [
  [{}, [[0, 0], [1, 18], [10, 182], [37.5, 682]]],
  [{ lead_ms: 1300 }, [[0, 1300], [20, 1664]]],
  // A knockout slows the knockbacks: slow, easing, then full speed again.
  [{ slow_at: 12 }, [[12, 218], [13, 270], [15, 374], [20, 584], [26, 716], [27, 735], [40, 971], [90, 1880]]],
  [{ lead_ms: 1300, beat: { at: 30, ms: 140 } }, [[30, 1845], [31, 2004], [50, 2349]]],
  [{ lead_ms: 1300, beat: { at: 30, ms: 140 }, slow_at: 44 }, [[30, 1845], [44, 2240], [45, 2292], [60, 2775], [100, 3502]]],
];

test("a step plays at the millisecond the server says it does", () => {
  for (const [attrs, pairs] of SERVER) {
    for (const [at, ms] of pairs) expect(Math.round(msAt(timeline(attrs), at, STEP_MS))).toBe(ms);
  }
});

test("the step playing at a moment is the one the server timed for it", () => {
  for (const [attrs] of SERVER) {
    const t = timeline({ ...attrs, flight_steps: 100 });
    for (const at of [0.5, 7, 12, 12.5, 14, 29, 31, 44.25, 47, 80, 100, 120]) {
      expect(stepAt(t, msAt(t, at, STEP_MS), STEP_MS)).toBeCloseTo(at, 3);
    }
  }
});

test("a grand spell's title card counts down to step 0, and its impact holds for the beat", () => {
  const t = timeline({ lead_ms: 1300, beat: { at: 30, ms: 140 }, flight_steps: 60 });
  expect(stepAt(t, 1300 - 2 * STEP_MS, STEP_MS)).toBeCloseTo(-2, 6);
  const impact = msAt(t, 30, STEP_MS);
  expect(stepAt(t, impact + 1, STEP_MS)).toBe(30);
  expect(stepAt(t, impact + 139, STEP_MS)).toBe(30);
  expect(stepAt(t, impact + 140 + STEP_MS, STEP_MS)).toBeCloseTo(31, 3);
});

test("a timeline lasts until its last flight, move or event", () => {
  const path = (n: number) => Array.from({ length: n }, (_, i): [number, number] => [i, 0]);
  const segment = { path: path(5), start: 3, spell: "firebolt", radius: 0, hit: false };
  const move = { id: "a", kind: "knock" as const, start: 7, path: path(4) };
  expect(lastStep(timeline({ segments: [segment] }))).toBe(7);
  expect(lastStep(timeline({ segments: [segment], moves: [move] }))).toBe(10);
  expect(lastStep(timeline({ moves: [move], events: [{ kind: "land", at: 14, ms: 0 }] }))).toBe(14);
  expect(lastStep(timeline({ flight_steps: 20, moves: [move] }))).toBe(20);
});

test("a path is followed between its points and held at its ends", () => {
  const path: [number, number][] = [[0, 0], [10, 4], [10, 20]];
  expect(pointAt(path, 0.25)).toEqual([2.5, 1]);
  expect(pointAt(path, 1.5)).toEqual([10, 12]);
  expect(pointAt(path, -3)).toEqual([0, 0]);
  expect(pointAt(path, 9)).toEqual([10, 20]);
});
