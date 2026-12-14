import { expect, test } from "bun:test";
import { decodeSurface } from "./cel";

test("a cel preserves adjacent material IDs across sheet rows and clears invalid IDs", () => {
  const data = new Uint8ClampedArray(4 * 4 * 4);
  data.set([128, 128, 17, 255, 128, 128, 18, 255], 40);
  data.set([128, 128, 179, 255, 128, 128, 180, 255], 56);
  const sheet = { width: 4, height: 4, colorSpace: "srgb", data } as ImageData;

  const frame = decodeSurface(sheet, 180, 3, 2, 2);
  expect([frame[2], frame[6], frame[10], frame[14]]).toEqual([17, 18, 179, 0]);
  expect(sheet.data[58]).toBe(179);
  expect(sheet.data[62]).toBe(180);
});
