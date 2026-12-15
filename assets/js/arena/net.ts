import { Socket } from "phoenix";
import type { Frame, Input, World } from "./protocol";

type Handlers = { onJoin: (world: World) => void; onFrame: (frame: Frame) => void };

export const connect = (room: string, token: string, on: Handlers) => {
  const socket = new Socket("/arena");
  socket.connect();
  const channel = socket.channel(`arena:${room}`, { token });

  channel.join().receive("ok", on.onJoin);
  channel.on("frame", on.onFrame);

  return {
    ready: () => channel.push("ready", {}),
    send: (input: Input) => channel.push("input", input),
    stop: () => socket.disconnect(),
  };
};
