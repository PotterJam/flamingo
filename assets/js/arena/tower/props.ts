import type { Lamp, Model } from "./mesh";
import agave from "./models/agave";
import aquarium from "./models/aquarium";
import banquette from "./models/banquette";
import basin from "./models/basin";
import beanbag from "./models/beanbag";
import bistro from "./models/bistro";
import bookcase from "./models/bookcase";
import chair from "./models/chair";
import chess from "./models/chess_table";
import station from "./models/coffee_station";
import coffee from "./models/coffee_table";
import copier from "./models/copier";
import desktop from "./models/desk";
import drafting from "./models/drafting";
import espresso from "./models/espresso";
import hotdesk from "./models/hotdesk";
import hub from "./models/hub";
import lunch from "./models/lunch_table";
import palm from "./models/palm";
import plant from "./models/plant";
import pouf from "./models/pouf";
import rubber from "./models/rubber";
import studio from "./models/studio";
import toilet from "./models/toilet";
import workstation from "./models/workstation";
import { parts } from "./parts";

type Setup = {
  shapes: Record<string, number[][]>;
  lost?: string[][];
  lamps?: Record<string, Lamp>;
};

const screen = (x: number, y: number, power: number): Lamp => ({ at: [x, y, 34], color: [.27, .74, 1], radius: 104, power });
const books = (from: number, to: number) => Array.from({ length: to - from }, (_, i) => `book-${from + i}`);
const whites = Object.keys(chess).filter(name => name.startsWith("light"));

const setups: Record<string, Setup> = {
  chair: { shapes: chair },
  palm: { shapes: palm },
  plant: { shapes: plant },
  agave: { shapes: agave },
  "rubber-tree": { shapes: rubber },
  pouf: { shapes: pouf },
  beanbag: { shapes: beanbag },
  banquette: { shapes: banquette, lost: [["seat-2", "foam-2"], ["back-1", "seat-0", "foam-0"]] },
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
  hotdesk: { shapes: hotdesk, lost: [["corner-r"], ["corner-l", "socket"]] },
  "conference-hub": { shapes: hub, lost: [["phone", "corner-r"], ["speaker", "corner-l"]] },
  "drafting-table": { shapes: drafting, lost: [["pencils", "notes", "corner-r"], ["square", "ruler", "corner-l"]] },
  "coffee-station": { shapes: station, lost: [["cocoa", "tea-sticks", "corner-r"], ["cup-0", "cup-3", "corner-l"]] },
  bookcase: { shapes: bookcase, lost: [books(8, 13), [...books(1, 5), ...books(15, 18)]] },
  copier: { shapes: copier, lost: [["paper", "tray"], ["lid", "panel"]] },
  aquarium: {
    shapes: aquarium,
    lost: [["fish-0", "fish-3"], ["fish-1", "fish-2", "fish-5"]],
    lamps: { tank: { at: [0, 0, 52], color: [.19, 1, .68], radius: 110, power: .67 } },
  },
  bistro: { shapes: bistro },
  "coffee-table": { shapes: coffee, lost: [["latte"]] },
  "lunch-table": { shapes: lunch, lost: [["juice", "chopsticks"]] },
  "chess-table": { shapes: chess, lost: [whites] },
  espresso: { shapes: espresso, lost: [["cup", "wand", "hopper"]] },
  basin: { shapes: basin, lost: [["tap", "soap"]] },
  toilet: { shapes: toilet, lost: [["lid"]] },
};

export const prop = (m: Model, name: string, damage: number) => {
  const setup = setups[name];
  if (!setup) return false;

  const { shapes, lost = [], lamps } = setup;
  const missing = lost.slice(0, Math.round(damage * 3)).flat();
  if (!damage) missing.push("crack");
  parts(m, shapes, Object.fromEntries(missing.map(part => [part, null])), lamps);
  return true;
};
