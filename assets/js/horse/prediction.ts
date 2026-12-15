import type { Body, Input, Player, Platform } from "./protocol";
import { step } from "./rules";

export const predict = (solids: Platform[]) => {
  let pending: Input[] = [];
  let seq = 0;
  let body: Body | null = null;
  let previous: Body | null = null;

  const apply = (sample: Omit<Input, "seq">) => {
    const input = { ...sample, seq: ++seq };
    previous = body;
    body = step(body!, input, solids);
    pending.push(input);
    return input;
  };

  const reconcile = (server: Player) => {
    seq = Math.max(seq, server.seq);
    pending = pending.filter((input) => input.seq > server.seq);
    const corrected = pending.reduce<Body>((at, input) => step(at, input, solids), server);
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
