export const createTextures = () => {
  const controller = new AbortController();
  const { signal } = controller;
  let activate: () => void;
  const playing = new Promise<void>((resolve) => { activate = resolve; });

  const read = async (name: string) => {
    const priority = name === "fragments" ? "low" : "high";
    const response = await fetch(`/assets/arena/${name}.webp`, { signal, priority });
    if (!response.ok) throw new Error(`${response.status} loading ${name}`);
    return createImageBitmap(await response.blob());
  };

  const load = async (name: string) => {
    try {
      return await read(name);
    } catch {
      await playing;
      if (signal.aborted) return;
    }

    try {
      return await read(name);
    } catch (error) {
      if (!signal.aborted) console.error(`Arena texture unavailable: ${name}`, error);
    }
  };

  return {
    load,
    signal,
    activate: activate!,
    stop() {
      controller.abort();
      activate();
    },
  };
};

export type Textures = ReturnType<typeof createTextures>;
