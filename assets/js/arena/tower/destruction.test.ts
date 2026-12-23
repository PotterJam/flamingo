import { expect, test } from "bun:test";
import models from "../../../../priv/static/images/arena/tower.json";
import type { Piece } from "../protocol";
import { fracture } from "./fracture";
import { lounge } from "./lounge";
import { model, stride } from "./mesh";
import { partition } from "./structure";
import { tumble } from "./tumble";
import { wall } from "./wall";

const pane: Piece = { x: 10, y: 30, w: 30, h: 6, c: 0, s: 1, material: "glass", hits: 1 };

test("a hit releases only the missing part, even if the surviving part changed colour", () => {
  const table = model(), damaged = model();
  table.part("cup", () => table.box(4, 3, 20, 4, 4, 5, 0xffccaa));
  const cup = table.data.slice();
  table.part("top", () => table.box(0, 0, 16, 60, 60, 3, 0xbb9966));
  damaged.part("top", () => damaged.box(0, 0, 16, 60, 60, 3, 0x885533));
  const piece: Piece = { ...pane, material: "bistro", hits: 2, w: 60, h: 60 };

  expect(fracture(piece, table, damaged)).toEqual([cup]);
  expect(fracture(piece, damaged)).toEqual([damaged.data]);
});

test("the terrace seat releases its pillow and then its arm before breaking apart", () => {
  const seat: Piece = { ...pane, material: "terrace-seat", hits: 3, w: 84, h: 38 };
  const stages = [0, 1, 2].map(stage => {
    const m = model();
    lounge(m, models, seat.material, stage / 3);
    return m;
  });

  for (const [stage, name] of ["pillow", "wing-l"].entries()) {
    const m = stages[stage];
    const { first, count } = m.parts.find(part => part.name === name)!;
    const part = m.data.slice(first * stride, (first + count) * stride);
    expect(fracture(seat, m, stages[stage + 1])).toEqual([part]);
  }
  expect(fracture(seat, stages[2]).length).toBeGreaterThan(stages[2].parts.length);
});

test("a rotated pane tumbles in the shot direction and settles identically with motion disabled", () => {
  const m = model();
  partition(m, "glass", pane.w, pane.h);
  const chunks = fracture(pane, m);
  expect(chunks.length).toBeGreaterThan(1);

  const flight = tumble(chunks, pane, 7, 0);
  expect(flight.pose(.14)).toBe(true);
  const heights = () => flight.data.filter((_, i) => i % stride === 2);
  expect(Math.min(...heights())).toBeGreaterThan(0);
  expect(flight.pose(1)).toBe(false);

  const still = tumble(chunks, pane, 7, 0);
  expect(still.pose(Infinity)).toBe(false);
  expect(still.data).toEqual(flight.data);
  const reverse = tumble(chunks, pane, 7, 180);
  reverse.pose(1);
  let offset = 0;
  for (const chunk of chunks) {
    const end = offset + chunk.length;
    expect(flight.data[offset + 1]).toBeLessThan(reverse.data[offset + 1]);
    expect(Math.min(...heights().slice(offset / stride, end / stride))).toBeCloseTo(0);
    offset = end;
  }
});

test("a wall opens at the top on the first hit and falls flat on the second", () => {
  const piece: Piece = { ...pane, material: "wood", hits: 2, w: 30, h: 12 };
  const whole = model(), opened = model();
  wall(whole, piece.w, piece.h, 0);
  wall(opened, piece.w, piece.h, .5);

  const levels = (data: ArrayLike<number>) => Array.from(data).filter((_, i) => i % stride === 2);
  const lost = fracture(piece, whole, opened);
  expect(lost.length).toBeGreaterThan(0);
  for (const chunk of lost) expect(Math.min(...levels(chunk))).toBeGreaterThan(20);

  const flight = tumble(fracture(piece, opened), piece, 7, 90);
  expect(Math.max(...levels(flight.data))).toBeGreaterThan(40);
  flight.pose(Infinity);
  expect(Math.max(...levels(flight.data))).toBeLessThan(piece.h);
});
