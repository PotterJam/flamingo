import { expect, test } from "bun:test";
import { createFog } from "./fog";
import type { World } from "./protocol";

const world: World = {
  width: 300,
  height: 240,
  view: { width: 300, height: 240 },
  cell: 30,
  walls: [
    "##########",
    "#........#",
    "#........#",
    "#...##...#",
    "#...##...#",
    "#...##...#",
    "#........#",
    "##########",
  ],
  vision: { eyes: 8, reach: 0.85, sense: 90 },
  radius: 14,
  you: "observer",
  max_health: 100,
  speed: 240,
  tick_rate: 30,
  pistol: { magazine: 8, cooldown: 4, reload: 36, damage: 34, knockback: 10 },
};

const cat = {
  id: "other",
  animal: "cat",
  x: 200,
  y: 108,
  aim: Math.PI / 2,
  seq: 0,
  alive: true,
  health: 100,
  ammo: 8,
  cooldown: 0,
  reloading: 0,
};

test("a tail beyond cover does not reveal a hidden body, but a partially exposed body does", () => {
  const fog = createFog(world);
  const observer = { x: 60, y: 108 };
  expect(fog.view(observer, [cat])).toMatchObject({ visible: [], sensed: [] });
  const exposed = { ...cat, y: 76 };
  expect(fog.view(observer, [exposed])).toMatchObject({ visible: [exposed], sensed: [] });
  expect(fog.view({ x: 60, y: 98 }, [{ ...cat, y: 98 }]).visible).toHaveLength(1);
});

test("nearby opponents are sensed through cover up to and including the sense radius", () => {
  const fog = createFog(world);
  const nearby = { ...cat, x: 195 };
  expect(fog.view({ x: 105, y: 108 }, [nearby])).toMatchObject({ visible: [], sensed: [nearby] });
  expect(fog.view({ x: 104, y: 108 }, [nearby])).toMatchObject({ visible: [], sensed: [] });
});
