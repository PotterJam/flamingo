import { expect, test } from "bun:test";
import models from "../../../../priv/static/images/arena/tower.json";
import type { Piece } from "../protocol";
import { destruction } from "./destruction";
import { fracture } from "./fracture";
import { lounge } from "./lounge";
import { model, stride } from "./mesh";
import { partition } from "./structure";
import { pack, tumble } from "./tumble";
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

test("a rotated pane tumbles in the shot direction and settles where a finished flight would", () => {
  const m = model();
  partition(m, "glass", pane.w, pane.h);
  const chunks = fracture(pane, m);
  expect(chunks.length).toBeGreaterThan(1);

  const flight = tumble(pack(chunks), pane, 7, 0);
  expect(flight.pose(.14)).toBe(true);
  const heights = () => flight.data.filter((_, i) => i % stride === 2);
  expect(Math.min(...heights())).toBeGreaterThan(0);
  expect(flight.pose(1)).toBe(false);

  const still = tumble(pack(chunks), pane, 7, 0);
  expect(still.pose(Infinity)).toBe(false);
  expect(still.data).toEqual(flight.data);
  const reverse = tumble(pack(chunks), pane, 7, 180);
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

  const flight = tumble(pack(fracture(piece, opened)), piece, 7, 90);
  expect(Math.max(...levels(flight.data))).toBeGreaterThan(40);
  flight.pose(Infinity);
  expect(Math.max(...levels(flight.data))).toBeLessThan(piece.h);
});

const demolish = (piece: Piece, ...standing: Piece[]) => {
  const uploads: number[][] = [];
  const gl = {
    bindBuffer() {}, deleteBuffer() {}, deleteVertexArray() {},
    bufferData: (_: number, data: Float32Array) => uploads.push(Array.from(data)),
  };
  const cover = { props: { tiles: [{ id: 0, piece, stage: 0 }] }, pieces: [piece, ...standing], broken: new Map<number, number>(), revision: 0 };
  const build = (name: string, w: number, h: number, damage: number) => {
    const m = model();
    if (name === "glass") partition(m, name, w, h);
    else lounge(m, models, name, damage);
    return m;
  };
  const { advance, wreckage } = destruction(gl as never, cover as never, build, () => ({}) as never);
  advance(0);

  return {
    wreckage,
    show(time: number, stage: number, direction?: number, blasts?: Parameters<typeof advance>[1]) {
      cover.props.tiles[0].stage = stage;
      cover.broken = new Map(direction === undefined ? [] : [[0, direction]]);
      cover.revision++;
      uploads.length = 0;
      advance(time, blasts);
      return uploads;
    },
  };
};

test("a corrected shot direction moves the debris without launching it again", () => {
  for (const age of [.1, 5]) {
    const predicted = demolish(pane), confirmed = demolish(pane);
    predicted.show(1, 0, 0);
    confirmed.show(1, 0, 180);

    expect(predicted.show(1 + age, 0, 180)).toEqual(confirmed.show(1 + age, 0, 180));
    expect(predicted.wreckage.length).toBe(1);
  }
});

test("a blast hurls debris away from it, further than a shot but never through a wall", () => {
  const blast = { x: -20, y: 30, pieces: [0], born: 1000, light: [] };
  const wall: Piece = { ...pane, x: 70, w: 400, material: "concrete", hits: null };
  const landed = (prop: ReturnType<typeof demolish>, blasts: typeof blast[]) => {
    prop.show(1, 0, 0, blasts);
    const [data] = prop.show(5, 0, 0, blasts);
    return data.filter((_, i) => i % stride === 1).map(y => pane.x - y);
  };
  const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;

  const shot = landed(demolish(pane), []);
  const blown = landed(demolish(pane), [blast]);
  const walled = landed(demolish(pane, wall), [blast]);
  expect(mean(blown)).toBeGreaterThan(mean(shot) * 1.5);
  expect(Math.max(...blown)).toBeGreaterThan(wall.x);
  expect(Math.max(...walled)).toBeLessThan(wall.x + wall.h / 2);

  const later = demolish(pane);
  later.show(2, 0, undefined, [blast]);
  expect(landed(later, [blast])).toEqual(shot);
});

test("a prop that skips a stage drops both parts at once, and a new round clears them", () => {
  const seat: Piece = { ...pane, material: "terrace-seat", hits: 3, w: 84, h: 38 };
  const intact = model();
  lounge(intact, models, seat.material, 0);
  const lost = intact.parts.filter(({ name }) => name === "pillow" || name === "wing-l");

  const prop = demolish(seat);
  const [dropped] = prop.show(1, 2);
  expect(dropped.length / stride).toBe(lost.reduce((sum, { count }) => sum + count, 0));

  prop.show(2, 0);
  expect(prop.wreckage).toEqual([]);
});
