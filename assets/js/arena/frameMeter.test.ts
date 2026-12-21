import { expect, test } from "bun:test";
import { frameStats } from "./frameMeter";

const frame = (start: number) => ({ start, draw: start + 2, end: start + 5, actors: 1, revision: 0 });

test("a hitch stays in the slowest 1% and chart after current FPS recovers", () => {
  const times = [0, 70, 100];
  for (let i = 1; i <= 198; i++) times.push(100 + i * 10);
  const { fps, ms, low, worst, peaks } = frameStats(times.map(frame));

  expect({ fps, ms, low, worst }).toEqual({ fps: 100, ms: 10, low: 20, worst: 70 });
  expect(peaks[79]).toBe(70);
  expect(peaks[99]).toBe(10);

  for (let t = 2090; t <= 10070; t += 10) times.push(t);
  expect(frameStats(times.map(frame)).worst).toBe(30);
});

test("each peak uses the work preceding the gap, with cover changes taking priority", () => {
  const { rows } = frameStats([
    frame(0),
    { ...frame(9), actors: 2, end: 20 },
    { ...frame(25), actors: 2, revision: 1, draw: 36, end: 50 },
    { ...frame(56), actors: 2, revision: 1 },
    { ...frame(63), revision: 1 },
  ]);
  expect(rows).toEqual({ Solo: [9, 2, 3, 4], Players: [16, 2, 9, 5], Cover: [31, 11, 14, 6] });
});
