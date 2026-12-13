import { expect, spyOn, test } from "bun:test";
import { createEffects } from "./effects";

const kill = { shooter: "me", hit: "them", lethal: true, damage: 34, x1: 30, y1: 30, x2: 90, y2: 30 };
const death = { ...kill, shooter: "them", hit: "me", x2: 30, y2: 90 };

test("only the confirmed finisher gets the kill cue and all three cels at the recorded hit", () => {
  const effects = createEffects({ matches: false });
  const shots = [{ ...kill, shooter: "other", lethal: false }, kill, { ...kill, shooter: "late", lethal: false }];
  for (const id of ["other", "late", "spectator"]) {
    expect(effects.confirm(shots, id)).toBeUndefined();
    expect(effects.frame(performance.now(), id).impact).toBeNull();
  }
  expect(effects.confirm(shots, "me")).toBe("kill");
  const { born } = effects.frame(performance.now(), "me").impact!;
  const at = (ms: number) => effects.frame(born + ms, "me").impact;
  expect(at(0)).toMatchObject({ cel: "silhouette", x: 90, y: 30 });
  expect(at(67)).toMatchObject({ cel: "strike", x: 90, y: 30 });
  expect(at(150)).toMatchObject({ cel: "release", x: 90, y: 30 });
  expect(at(200)).toBeNull();
});

test("death takes priority in either trade order and during the kill flash cooldown", () => {
  for (const frames of [[[kill, death]], [[death, kill]], [[kill], [death]]]) {
    const effects = createEffects({ matches: false });
    expect(frames.map((shots) => effects.confirm(shots, "me")).at(-1)).toBe("death");
    const { born } = effects.frame(performance.now(), "me").impact!;
    expect(effects.frame(born + 300, "me").impact).toMatchObject({ id: "me", cel: "strike", angle: Math.PI / 2 });
    expect(effects.frame(born + 500, "me").impact).toBeNull();
  }
});

test("a posthumous kill plays its cue without cutting the death fade short", () => {
  const clock = spyOn(performance, "now").mockReturnValue(0);
  try {
    const effects = createEffects({ matches: false });
    effects.confirm([death], "me");
    clock.mockReturnValue(600);
    expect(effects.confirm([kill], "me")).toBe("kill");
    expect(effects.frame(600, "me").impact).toBeNull();
    expect(effects.frame(1150, "me").grayscale).toBeCloseTo(0.5);
  } finally {
    clock.mockRestore();
  }
});

test("colour returns gradually after the death animation without extending the freeze", () => {
  const effects = createEffects({ matches: false });
  effects.confirm([death], "me");
  const { born } = effects.frame(performance.now(), "me").impact!;
  const at = (ms: number) => effects.frame(born + ms, "me");

  expect(at(500)).toMatchObject({ impact: null, grayscale: 1 });
  expect(at(1150).grayscale).toBeCloseTo(0.5);
  expect(at(1800).grayscale).toBe(0);
});

test("reduced motion keeps the death cue without the full-screen flash or freeze", () => {
  const effects = createEffects({ matches: true });
  expect(effects.confirm([death], "me")).toBe("death");
  const impact = effects.frame(performance.now(), "me").impact!;
  expect(impact.cel).toBe("ink");
  expect(effects.frame(impact.born, "me").grayscale).toBe(0);
  expect(effects.frame(impact.born + 67, "me").impact).toBeNull();
});
