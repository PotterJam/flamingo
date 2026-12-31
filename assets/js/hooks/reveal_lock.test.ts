import { expect, test } from "bun:test";
import RevealLock from "./reveal_lock";

test("the button opens only after the newest drawing finishes, whatever patches arrive meanwhile", async () => {
  let replaying = true;
  Object.assign(globalThis, {
    document: { querySelector: () => (replaying ? {} : null), activeElement: null, body: {} },
    matchMedia: () => ({ matches: false }),
  });
  const el = { dataset: { entry: "drawing", lockMs: "40" }, disabled: false, addEventListener: () => {} };
  const hook = { ...RevealLock, el } as unknown as ThisParameterType<typeof RevealLock.mounted>;

  RevealLock.mounted.call(hook);
  await Bun.sleep(120);
  expect(el.disabled).toBe(true);

  el.disabled = false;
  RevealLock.updated.call(hook);
  expect(el.disabled).toBe(true);

  replaying = false;
  await Bun.sleep(150);
  expect(el.disabled).toBe(false);

  RevealLock.updated.call(hook);
  expect(el.disabled).toBe(false);

  el.dataset.entry = "guess";
  RevealLock.updated.call(hook);
  expect(el.disabled).toBe(true);

  RevealLock.destroyed.call(hook);
});
