export const createTextures = () => {
  const controller = new AbortController();
  const { signal } = controller;
  let activate: () => void;
  const playing = new Promise<void>((resolve) => { activate = resolve; });

  const read = async (name: string) => {
    const priority = name === "fragments" ? "low" : "high";
    const timeout = AbortSignal.timeout(6000);
    const response = await fetch(`/assets/arena/${name}.webp`, { signal: AbortSignal.any([signal, timeout]), priority });
    if (!response.ok) throw new Error(`${response.status} loading ${name}`);
    return createImageBitmap(await response.blob());
  };

  const prepare = async <T>(name: string, request: () => Promise<T>) => {
    try {
      return await request();
    } catch {
      await playing;
      if (signal.aborted) return;
    }

    try {
      return await request();
    } catch (error) {
      if (!signal.aborted) console.error(`Arena asset unavailable: ${name}`, error);
    }
  };

  const image = (file: string) => {
    const sprite = new Image();
    signal.addEventListener("abort", () => sprite.removeAttribute("src"));
    prepare(file, () => {
      sprite.src = `/images/arena/${file}`;
      return sprite.decode();
    });
    return sprite;
  };

  return {
    load: (name: string) => prepare(name, () => read(name)),
    image,
    prepare,
    signal,
    activate: activate!,
    stop() {
      controller.abort();
      activate();
    },
  };
};

export type Textures = ReturnType<typeof createTextures>;
