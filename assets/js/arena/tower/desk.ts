import type { Lamp, Model } from "./mesh";
import desktop from "./models/desk";
import hotdesk from "./models/hotdesk";
import hub from "./models/hub";
import studio from "./models/studio";
import workstation from "./models/workstation";
import { parts } from "./parts";

const screen = (x: number, y: number, power: number): Lamp => ({ at: [x, y, 34], color: [.27, .74, 1], radius: 104, power });

const setups = {
  desk: {
    shapes: desktop,
    lost: [["monitor", "corner-r"], ["keyboard", "mouse", "corner-l"]],
    lamps: { monitor: screen(0, 3, .6) },
  },
  workstation: {
    shapes: workstation,
    lost: [["monitor-r", "corner-r"], ["monitor-l", "mug", "corner-l"]],
    lamps: { "monitor-l": screen(-15, 1, .22), "monitor-r": screen(15, 1, .22) },
  },
  studio: {
    shapes: studio,
    lost: [["laptop", "corner-r"], ["mug", "sketchbook", "corner-l"]],
    lamps: { laptop: screen(1, 3, .5) },
  },
  hotdesk: { shapes: hotdesk, lost: [["corner-r"], ["corner-l", "socket"]], lamps: {} },
  "conference-hub": { shapes: hub, lost: [["phone", "corner-r"], ["speaker", "corner-l"]], lamps: {} },
};

export const desk = (m: Model, name: keyof typeof setups, damage: number) => {
  const { shapes, lost, lamps } = setups[name];
  const missing = lost.slice(0, Math.round(damage * 3)).flat();
  parts(m, shapes, Object.fromEntries(missing.map(part => [part, null])), lamps);
};
