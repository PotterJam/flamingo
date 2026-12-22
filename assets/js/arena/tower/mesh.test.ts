import { expect, test } from "bun:test";
import { model, stride } from "./mesh";
import { office } from "./office";

test("the table loses its lamp with the shade, while each hit on a workstation costs it a lit screen and a corner", () => {
  const table = model(), damaged = model();
  office(table, "bistro", 60, 60, 0);
  office(damaged, "bistro", 60, 60, .5);

  expect(table.parts.find(part => part.name === "shade")?.lamp).toBeDefined();
  expect(damaged.parts.find(part => part.name === "shade")).toBeUndefined();

  for (const [stage, remaining] of [["monitor-l", "monitor-r"], ["monitor-l"], []].entries()) {
    const desk = model();
    office(desk, "workstation", 68, 35, stage / 3);
    const lit = desk.parts.filter(({ first, count }) => {
      const finishes = desk.data.slice(first * stride, (first + count) * stride).filter((_, i) => i % stride === 7);
      return finishes.includes(1);
    });
    expect(lit.map(({ name }) => name)).toEqual(remaining);
    expect(desk.parts.filter(({ lamp }) => lamp).map(({ name }) => name)).toEqual(remaining);
    const corners = desk.parts.filter(({ name }) => name.startsWith("corner"));
    expect(corners.map(({ name }) => name)).toEqual(["corner-r", "corner-l"].slice(stage));
  }
});
