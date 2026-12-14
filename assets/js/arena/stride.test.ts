import { expect, test } from "bun:test";
import { animals, createStrides } from "./stride";

const runner = { id: "a", animal: "flamingo", alive: true, x: 0, y: 0 };

test("all ten runners alternate feet on the two landing cels, three times a second", () => {
  const strides = createStrides(240);
  for (const animal of animals) {
    const contacts = [];
    for (let tick = 0; tick <= 60; tick++) {
      const contact = strides.advance({ ...runner, animal, id: animal, x: tick * 4 }, tick / 60);
      if (contact) contacts.push([tick, strides.step(animal), contact.foot]);
    }

    expect(contacts).toHaveLength(3);
    for (const [tick, step, foot] of contacts) {
      expect(step).toBe(foot * 4);
      expect(tick % 10).toBe(0);
    }
    expect(contacts[1][0] - contacts[0][0]).toBe(20);
    expect(contacts[1][2]).not.toBe(contacts[0][2]);
  }
});

test("slow travel carries across stops and skipped frames but never across death or a pause", () => {
  const strides = createStrides(240);
  const advance = (x: number, time: number, alive = true) => strides.advance({ ...runner, x, alive }, time);
  expect(advance(0, 0)).toBeUndefined();
  expect(advance(30, 0.25)).toBeUndefined();
  expect(advance(60, 0.5)).toBeUndefined();
  expect(advance(60, 0.75)).toBeUndefined();
  expect(advance(90, 1)).toEqual({ foot: 1, pace: 0.5 });
  expect(advance(140, 1.25)).toBeUndefined();
  expect(advance(180, 1.5, false)).toBeUndefined();
  expect(advance(400, 1.6)).toBeUndefined();
  expect(advance(460, 1.85)).toBeUndefined();
  expect(advance(700, 3)).toBeUndefined();
});
