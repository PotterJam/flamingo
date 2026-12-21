import { expect, test } from "bun:test";
import { model, stride } from "./mesh";
import { office } from "./office";

test("the table loses its lamp with the shade, while a damaged CRT keeps its screen", () => {
  const table = model(), damaged = model();
  office(table, "bistro", 60, 60, 0);
  office(damaged, "bistro", 60, 60, .5);

  expect(table.parts.find(part => part.name === "shade")?.lamp).toBeDefined();
  expect(damaged.parts.find(part => part.name === "shade")).toBeUndefined();

  for (const stage of [0, 1, 2]) {
    const desk = model();
    office(desk, "workstation", 68, 35, stage / 3);
    const screen = desk.parts.find(part => part.name === "screen")!;
    expect(!!screen.lamp).toBe(stage < 2);
    const end = (screen.first + screen.count) * stride;
    const vertices = desk.data.slice(screen.first * stride, end);
    expect(vertices.length).toBeGreaterThan(0);
    for (let i = 7; i < vertices.length; i += stride) expect(vertices[i]).toBe(stage < 2 ? 1 : 0);
  }
});
