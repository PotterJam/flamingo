import { afterEach, expect, mock, spyOn, test } from "bun:test";
import { createTextures } from "./textures";

const decode = globalThis.createImageBitmap;

afterEach(() => {
  mock.restore();
  globalThis.createImageBitmap = decode;
});

test("a failed lobby texture recovers when the match starts", async () => {
  const art = createTextures();
  const bitmap = { width: 30, height: 60 } as ImageBitmap;
  globalThis.createImageBitmap = async () => bitmap;
  const request = spyOn(globalThis, "fetch")
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockImplementation(async () => new Response());

  const image = art.load("desk-stages");
  expect(await art.load("atrium")).toBe(bitmap);
  expect(request).toHaveBeenCalledTimes(2);

  art.activate();
  expect(await image).toBe(bitmap);
});

test("discarding a map cancels its requests without retrying them", async () => {
  const art = createTextures();
  const request = spyOn(globalThis, "fetch").mockImplementationOnce((_url, options) => {
    const signal = options!.signal!;
    return new Promise<Response>((_, reject) => {
      signal.addEventListener("abort", () => reject(signal.reason));
    });
  });

  const image = art.load("atrium");
  art.stop();
  expect(await image).toBeUndefined();
  expect(request).toHaveBeenCalledTimes(1);
});
