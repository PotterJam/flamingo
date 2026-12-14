import type { Player } from "./protocol";

export type Contact = { foot: 0 | 1; pace: number };

export const animals = ["flamingo", "penguin", "axolotl", "cat", "frog", "bunny", "duck", "dog", "bear", "pig"];

export const createStrides = (speed: number) => {
  const strides = new Map<string, { x: number; y: number; time: number; cycle: number }>();
  const cel = (cycle: number) => Math.floor(cycle + 0.00001) % 8;

  return {
    reset: () => strides.clear(),
    step: (id: string) => cel(strides.get(id)?.cycle ?? 0),

    advance({ id, animal, alive, x, y }: Pick<Player, "id" | "animal" | "alive" | "x" | "y">, time: number) {
      if (!alive) {
        strides.delete(id);
        return;
      }

      const stride = strides.get(id);
      if (!stride || time - stride.time > 0.25) {
        strides.set(id, { x, y, time, cycle: Math.max(0, animals.indexOf(animal)) * 2 });
        return;
      }

      const dt = time - stride.time;
      const distance = Math.hypot(x - stride.x, y - stride.y);
      const before = cel(stride.cycle);
      stride.cycle += 12 * Math.min(dt, distance / speed);
      Object.assign(stride, { x, y, time });

      const step = cel(stride.cycle);
      if ((before < 4) === (step < 4)) return;
      return { foot: step < 4 ? 0 : 1, pace: Math.min(1, distance / (dt * speed)) } satisfies Contact;
    },
  };
};
