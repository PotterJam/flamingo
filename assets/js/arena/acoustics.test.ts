import { expect, test } from "bun:test";
import { environment, footstep, spatial } from "./acoustics";
import { createCamera } from "./camera";
import type { Piece } from "./protocol";

const listener = { x: 60, y: 80 };
const wall: Piece = { x: 115, y: 80, c: 0.8, s: 0.6, w: 30, h: 12, material: "wood", hits: 2 };

test("footsteps pan through walls, recede with distance and soften with pace", () => {
  const runner = { x: 220, y: 80 };
  const room = { floors: [], pieces: [wall] };
  const run = { foot: 0, pace: 1 } as const;
  const muffled = footstep(room, listener, runner, run)!;
  const clear = footstep({ ...room, pieces: [] }, listener, runner, run)!;

  expect(muffled.pan).toBeGreaterThan(0);
  expect(footstep(room, runner, listener, run)?.pan).toBe(-muffled.pan);
  expect(muffled.cutoff).toBeGreaterThan(0);
  expect(muffled.gain).toBeGreaterThan(0);
  expect(muffled.gain).toBeLessThan(clear.gain);
  expect(footstep(room, listener, runner, { ...run, pace: 0.5 })!.gain).toBeLessThan(muffled.gain);
  expect(footstep(room, listener, { ...runner, x: 400 }, run)!.gain).toBeLessThan(muffled.gain);
  expect(footstep(room, listener, { ...runner, x: 620 }, run)).toBeUndefined();
});

test("spectating near an edge keeps steps aligned with glass and softens the watched runner", () => {
  const camera = createCamera();
  const view = { width: 1056, height: 594 };
  const room = { width: 2100, height: 2190, view, pieces: [], floors: [] };
  const watched = { id: "a", alive: true, x: 100, y: 500 };
  const runner = { x: 300, y: 500 };
  const run = { foot: 0, pace: 1 } as const;
  camera.spectate(room, view, listener, [watched], { move: null, wheel: 0 }, 0);

  const centre = camera.listener()!;
  const other = footstep(room, centre, runner, run, watched)!;
  const self = footstep(room, centre, watched, run, watched)!;
  expect(other.pan).toBeLessThan(0);
  expect(other.pan).toBe(spatial(room, centre, runner, "glass")!.pan);
  expect(self.gain).toBe(spatial(room, centre, watched, "step-hard0")!.gain / 2);
});

test("glass carries across a room, shots across multiple rooms and blasts across the tower", () => {
  const room = { pieces: [{ ...wall, material: "concrete" as const }] };
  const across = { x: listener.x + 528, y: listener.y };
  const pane = { ...wall, ...across, material: "glass" as const };
  const [glass] = environment(room, listener, [], [pane]);

  expect(glass.gain).toBeGreaterThan(0.2);
  expect(glass.cutoff).toBeGreaterThan(0);
  expect(spatial(room, listener, across, "step-hard0")!.gain).toBeLessThan(glass.gain);

  const far = { x: 1420, y: 80 };
  expect(spatial(room, listener, far, "glass")).toBeUndefined();
  expect(spatial(room, listener, far, "pistol")!.gain).toBeGreaterThan(0);

  const corner = { x: 2050, y: 2140 };
  expect(spatial(room, listener, corner, "pistol")).toBeUndefined();
  expect(spatial(room, listener, corner, "blast")!.gain).toBeGreaterThan(0.05);
});

test("an opening clears the strongest obstruction for both shots and breaking sounds", () => {
  const pane: Piece = { ...wall, x: 150, material: "glass", hits: 1 };
  const room = { pieces: [pane, wall, { ...wall, x: 185, material: "desk" as const }] };
  const source = { x: 220, y: 80 };

  for (const clip of ["pistol", "shotgun", "glass"] as const) {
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
  const desk: Piece = { ...wall, x: 5, material: "hotdesk" };
  const distant = { ...desk, y: 850, material: "plant" as const };
  const sounds = environment({ pieces: [wall] }, listener, [wall], [desk, distant, { ...desk, x: 280 }]);

  expect([...sounds]).toMatchObject([
    { clip: "chip", cutoff: 0, pan: 33 / 90 },
    { clip: "wood", cutoff: 0, pan: -33 / 90 },
  ]);
});

test("office break sounds follow the contents and surface of each prop", () => {
  const clips = (material: Piece["material"]) => {
    const piece = { ...wall, material };
    return [...environment({ pieces: [] }, listener, [piece], [piece])].map(s => s.clip);
  };

  expect(clips("basin")).toEqual(["knock", "porcelain"]);
  expect(clips("toilet")).toEqual(["knock", "porcelain"]);
  expect(clips("desk")).toEqual(["chip", "wood", "snap"]);
  expect(clips("bookcase")).toEqual(["chip", "wood", "paper"]);
  expect(clips("chess-table")).toEqual(["chip", "wood", "clack"]);
  expect(clips("lunch-table")).toEqual(["chip", "wood", "dishes"]);
});

test("printer contents scatter only on break and fade out before the casing", () => {
  const copier: Piece = { ...wall, material: "copier", hits: 3 };
  const room = { pieces: [] };
  const distant = { ...copier, x: listener.x + 450 };

  expect([...environment(room, listener, [copier], [])].map(s => s.clip)).toEqual(["plastic"]);
  expect([...environment(room, listener, [], [copier])].map(s => s.clip)).toEqual(["snap", "rattle", "paper"]);
  expect([...environment(room, listener, [], [distant])].map(s => s.clip)).toEqual(["snap"]);
});
