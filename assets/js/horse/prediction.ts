import type { Body, Fired, Input, Platform, Player } from "./protocol";
import { step } from "./rules";

export const predict = (solids: (t: number, fired: Fired) => Platform[]) => {
  let pending: Input[] = [];
  let seq = 0;
  let fired: Fired = {};
  let body: Body | null = null;
  let previous: Body | null = null;

  const advance = (at: Body, input: Input) => step(at, input, solids(input.seq, fired));

  const apply = (sample: Omit<Input, "seq">) => {
    const input = { ...sample, seq: ++seq };
    previous = body;
    body = advance(body!, input);
    pending.push(input);
    return input;
  };

  const reconcile = (server: Player, latest: Fired) => {
    fired = latest;
    seq = Math.max(seq, server.seq);
    pending = pending.filter((input) => input.seq > server.seq);
    const corrected = pending.reduce<Body>(advance, server);
    previous =
      previous && body
        ? { ...previous, x: previous.x + corrected.x - body.x, y: previous.y + corrected.y - body.y }
        : corrected;
    body = corrected;
  };

  const drawn = (t: number) => {
    if (!body || !previous) return body;
    return { ...body, x: previous.x + (body.x - previous.x) * t, y: previous.y + (body.y - previous.y) * t };
  };

  return { apply, reconcile, body: () => body, drawn };
};
