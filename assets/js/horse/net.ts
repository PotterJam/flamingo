import { Socket } from "phoenix";
import type { Frame, Input, World } from "./protocol";

type Handlers = { onJoin: (world: World) => void; onFrame: (frame: Frame) => void };

export const connect = (room: string, token: string, on: Handlers) => {
  const socket = new Socket("/horse");
  socket.connect();
  const channel = socket.channel(`horse:${room}`, { token });

  channel.join().receive("ok", on.onJoin);
  channel.on("frame", on.onFrame);

  return {
    pick: (round: number, slot: number) => channel.push("pick", { round, slot }),
    place: (round: number, x: number, y: number, vertical: boolean) => channel.push("place", { round, x, y, vertical }),
    send: (input: Input) => channel.push("input", input),
    stop: () => socket.disconnect(),
  };
};
