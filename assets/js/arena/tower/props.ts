import type { Lamp, Model } from "./mesh";
import { parts, type Models } from "./parts";

type Setup = {
  model: string;
  lost?: string[][];
  lamps?: Record<string, Lamp>;
};

const screen = (x: number, y: number, power: number): Lamp => ({ at: [x, y, 34], color: [.27, .74, 1], radius: 104, power });
const run = (name: string, from: number, to: number) => Array.from({ length: to - from }, (_, i) => `${name}-${from + i}`);

const setups: Record<string, Setup> = {
  chair: { model: "chair" },
  palm: { model: "palm" },
  plant: { model: "plant" },
  agave: { model: "agave" },
  "rubber-tree": { model: "rubber" },
  pouf: { model: "pouf" },
  beanbag: { model: "beanbag" },
  banquette: { model: "banquette", lost: [["seat-2", "foam-2"], ["back-1", "seat-0", "foam-0"]] },
  desk: {
    model: "desk",
    lost: [["monitor", "corner-r"], ["keyboard", "mouse", "corner-l"]],
    lamps: { monitor: screen(0, 3, .6) },
  },
  workstation: {
    model: "workstation",
    lost: [["monitor-r", "corner-r"], ["monitor-l", "mug", "corner-l"]],
    lamps: { "monitor-l": screen(-15, 1, .22), "monitor-r": screen(15, 1, .22) },
  },
  studio: {
    model: "studio",
    lost: [["laptop", "corner-r"], ["mug", "sketchbook", "corner-l"]],
    lamps: { laptop: screen(1, 3, .5) },
  },
  hotdesk: { model: "hotdesk", lost: [["corner-r"], ["corner-l", "socket"]] },
  "conference-hub": { model: "hub", lost: [["phone", "corner-r"], ["speaker", "corner-l"]] },
  "drafting-table": { model: "drafting", lost: [["pencils", "notes", "corner-r"], ["square", "ruler", "corner-l"]] },
  "coffee-station": { model: "coffee_station", lost: [["cocoa", "tea-sticks", "corner-r"], ["cup-0", "cup-3", "corner-l"]] },
  bookcase: { model: "bookcase", lost: [run("book", 8, 13), [...run("book", 1, 5), ...run("book", 15, 18)]] },
  copier: { model: "copier", lost: [["paper", "tray"], ["lid", "panel"]] },
  aquarium: {
    model: "aquarium",
    lost: [["fish-0", "fish-3"], ["fish-1", "fish-2", "fish-5"]],
    lamps: { tank: { at: [0, 0, 52], color: [.19, 1, .68], radius: 110, power: .67 } },
  },
  bistro: { model: "bistro" },
  "coffee-table": { model: "coffee_table", lost: [["latte"]] },
  "lunch-table": { model: "lunch_table", lost: [["juice", "chopsticks"]] },
  "chess-table": { model: "chess_table", lost: [run("light", 0, 11)] },
  espresso: { model: "espresso", lost: [["cup", "wand", "hopper"]] },
  basin: { model: "basin", lost: [["tap", "soap"]] },
  toilet: { model: "toilet", lost: [["lid"]] },
};

export const prop = (m: Model, models: Models, name: string, damage: number) => {
  const setup = setups[name];
  if (!setup) return false;

  const { model, lost = [], lamps } = setup;
  const missing = lost.slice(0, Math.round(damage * 3)).flat();
  if (!damage) missing.push("crack");
  parts(m, models[model], Object.fromEntries(missing.map(part => [part, null])), lamps);
  return true;
};
