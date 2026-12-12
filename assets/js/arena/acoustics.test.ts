import { expect, test } from "bun:test";
import { environment, spatial } from "./acoustics";
import type { Piece } from "./protocol";

const listener = { x: 60, y: 80 };
const wall: Piece = { x: 115, y: 80, c: 0.8, s: 0.6, w: 30, h: 12, material: "wood", hits: 2 };

test("an opening clears the strongest obstruction for both shots and breaking sounds", () => {
  const pane: Piece = { ...wall, x: 150, material: "glass", hits: 1 };
  const room = { pieces: [pane, wall, { ...wall, x: 185, material: "desk" as const }] };
  const source = { x: 220, y: 80 };

  for (const clip of ["pistol", "glass"] as const) {
    const throughWood = spatial(room, listener, source, clip)!;
    const throughGlass = spatial({ pieces: [pane] }, listener, source, clip)!;
    const clear = spatial({ pieces: room.pieces.slice(2) }, listener, source, clip)!;

    expect(throughWood.gain).toBeLessThan(throughGlass.gain);
    expect(throughWood.cutoff).toBeLessThan(throughGlass.cutoff);
    expect(throughGlass.gain).toBeLessThan(clear.gain);
    expect(clear.cutoff).toBe(0);
  }
});

test("a struck wall does not muffle itself, repeated breaks play once and distant ones stay silent", () => {
  const desk: Piece = { ...wall, x: 5, material: "desk" };
  const distant = { ...desk, y: 450, material: "plant" as const };
  const sounds = environment({ pieces: [wall] }, listener, [wall], [desk, distant, { ...desk, x: 280 }]);

  expect([...sounds]).toMatchObject([
    { clip: "chip", cutoff: 0, pan: 33 / 90 },
    { clip: "wood", cutoff: 0, pan: -33 / 90 },
  ]);
});

test("printer contents scatter only on break and fade out before the casing", () => {
  const copier: Piece = { ...wall, material: "copier", hits: 3 };
  const room = { pieces: [] };
  const distant = { ...copier, x: listener.x + 225 };

  expect([...environment(room, listener, [copier], [])].map(s => s.clip)).toEqual(["plastic"]);
  expect([...environment(room, listener, [], [copier])].map(s => s.clip)).toEqual(["snap", "rattle", "paper"]);
  expect([...environment(room, listener, [], [distant])].map(s => s.clip)).toEqual(["snap"]);
});
