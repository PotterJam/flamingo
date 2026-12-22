import type { Model } from "./mesh";
import sofa from "./models/sofa";
import terrace from "./models/terrace";
import { parts } from "./parts";

type Point = [number, number, number];

function tear(m: Model, x: number, y: number, z: number) {
  const a: Point = [x - 5, y + 3, z + 0.3];
  const b: Point = [x + 4, y - 4, z + 0.4];
  m.tri(a, b, [x - 3, y - 2, z + 0.3], 0x442d40);
  m.tri(a, b, [x + 3, y + 2, z + 0.3], 0x744243);
  m.tri(a, [x + 3, y + 2, z + 0.3], [x + 1, y + 4, z + 3], 0xcd895d);
  m.oval(x, y, z + 1, 5, 3, 3, 0xffdf9a, 0.8, -0.6);
}

export function lounge(m: Model, name: string, damage: number) {
  const split = damage > 0.5;
  if (name === "terrace-seat") {
    parts(m, terrace, { pillow: damage ? null : 0, "wing-l": split ? null : 0, "back-1": split ? -8 : 0 });
    if (damage > 0) tear(m, -11, 8, 19.3);
    if (split) tear(m, -10, -8, 21);
    return;
  }

  parts(m, sofa, { pillow: damage ? null : 0, "arm-r": damage ? null : 0, "seat-l": split ? null : 0 });
  if (damage > 0) tear(m, 26, 9, 19.8);
  if (split) tear(m, -18, -13, 30.2);
}
