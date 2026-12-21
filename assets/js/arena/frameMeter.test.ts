import { expect, test } from "bun:test";
import { frameStats } from "./frameMeter";

test("a hitch stays in the slowest 1% and chart after current FPS recovers", () => {
  const times = [0, 70, 100];
  for (let i = 1; i <= 198; i++) times.push(100 + i * 10);
  const { fps, ms, low, worst, peaks } = frameStats(times);

  expect({ fps, ms, low, worst }).toEqual({ fps: 100, ms: 10, low: 20, worst: 70 });
  expect(peaks[79]).toBe(70);
  expect(peaks[99]).toBe(10);

  for (let t = 2090; t <= 10070; t += 10) times.push(t);
  expect(frameStats(times).worst).toBe(30);
});
