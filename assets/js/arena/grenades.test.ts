import { expect, test } from "bun:test";
import shared from "../../../test/support/fixtures/arena_throw.json";
import { predictThrow } from "./grenades";
import type { Piece, Player } from "./protocol";

const grenade = { speed: 1200, momentum: 1, flight: 3, air: 1, bounce: 0.5, body: 0.25, slide: 1, fuse: 6, rest: 10 };
const world = { pieces: [] as Piece[], hit_radius: 15, tick_rate: 30 };
const at = (id: string, x: number) => ({ id, x, y: 0, alive: true }) as Player;
const wall: Piece = { x: 110, y: 0, w: 20, h: 100, c: 1, s: 0, material: "concrete", hits: null };

const land = (pieces: Piece[], players: Player[], fuse: number, stride = 0) =>
  predictThrow({ ...world, pieces, grenade: { ...grenade, fuse } }, { x: 0, y: 0 }, { x: stride, y: 0 }, 0, players).at(-1)!.x;

test("the predicted throw lands, rebounds from walls and players, and ends when the fuse does", () => {
  const me = at("me", 0);
  expect(land([], [me], 6)).toBeCloseTo(3 * 40 + 3 * 20);
  expect(land([], [me], 2)).toBeCloseTo(2 * 40);
  expect(land([], [me], 2, 8)).toBeCloseTo(2 * 48);
  expect(land([wall], [me], 5)).toBeCloseTo(95 - 2 * 20, 0);
  expect(land([], [me, at("bot", 110)], 5)).toBeCloseTo(90 - 2 * 10, 0);
});

test("the predicted throw follows the shared path off a rotated wall", () => {
  const { grenade, wall, aim, stride, path } = shared;
  const pieces: Piece[] = [{ ...wall, material: "concrete", hits: null }];
  const predicted = predictThrow({ ...world, pieces, grenade }, { x: 0, y: 0 }, stride, aim, []).slice(1);

  expect(predicted.length).toBe(path.length);
  predicted.forEach(({ x, y }, i) => {
    expect(x).toBeCloseTo(path[i][0], 3);
    expect(y).toBeCloseTo(path[i][1], 3);
  });
});
