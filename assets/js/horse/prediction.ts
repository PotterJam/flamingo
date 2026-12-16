import type { Body, Fired, Input, Platform, Player, World } from "./protocol";
import { finished, hit, knock, shove, solids } from "./course";
import { step } from "./rules";

type State = Body & Pick<Player, "status" | "cause">;

export const predict = (world: World, pieces: Platform[]) => {
  let pending: Input[] = [];
  let seq = 0;
  let fired: Fired = {};
  let last: State;
  const states = new Map<number, State>();

  const advance = (from: State, input: Input): State => {
    if (from.status === "clear" || from.y >= world.pit) return from;
    const around = solids(world, pieces, input.seq, fired);
    if (from.status === "out") {
      const at = shove(world, step(from, "body", around, world.width), input.seq, fired, around);
      return { ...at, status: finished(world, at) ? "clear" : "out", cause: from.cause };
    }
    const at = step(from, input, around, world.width);
    const by = hit(world, pieces, at, input.seq, fired);
    if (by) return { ...shove(world, knock(at, by), input.seq, fired, around), status: "out", cause: by.kind };
    const cause = at.y >= world.pit ? "fall" : null;
    return { ...at, status: cause ? "out" : finished(world, at) ? "clear" : "running", cause };
  };

  const record = (at: number, state: State) => {
    last = state;
    states.set(at, state);
    for (const old of states.keys()) if (old < at - 60) states.delete(old);
  };

  const apply = (sample: Omit<Input, "seq">) => {
    const input = { ...sample, seq: ++seq };
    record(input.seq, advance(last, input));
    pending.push(input);
    return input;
  };

  const reconcile = (server: Player, latest: Fired) => {
    fired = latest;
    seq = Math.max(seq, server.seq);
    pending = pending.filter((input) => input.seq > server.seq);
    record(server.seq, server);
    for (const input of pending) record(input.seq, advance(last, input));
  };

  const near = (k: number) => {
    for (let s = Math.min(k, seq); s > k - 8; s--) {
      const state = states.get(s);
      if (state) return state;
    }
    return last;
  };

  const drawn = (t: number) => {
    const k = Math.floor(t);
    const from = near(k);
    const to = near(k + 1);
    return { ...from, x: from.x + (to.x - from.x) * (t - k), y: from.y + (to.y - from.y) * (t - k) };
  };

  return { apply, reconcile, drawn };
};
