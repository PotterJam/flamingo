import { createFog } from "../../../assets/js/arena/fog";
import { createRenderer } from "../../../assets/js/arena/render";
import { startScene } from "../../../assets/js/arena/scene";
import { animals } from "../../../assets/js/arena/stride";
import type { Player, World } from "../../../assets/js/arena/protocol";
import type { Effects } from "../../../assets/js/arena/effects";

const label = document.querySelector("output")!;
const hud = document.querySelector<HTMLCanvasElement>("#hud")!;
const host = document.getElementById("world")!;
const next = () => new Promise<number>(resolve => requestAnimationFrame(resolve));
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const baseline = new URL(import.meta.url).pathname === "/baseline.js";

export const trial = async (world: World) => {
  const name = baseline ? "Canvas 34ab4ee" : "WebGL 2";
  label.textContent = `Loading ${name}…`;
  const scene = startScene(world);
  const players: Player[] = Array.from({ length: 16 }, (_, i) => ({
    id: String(i), animal: animals[i % animals.length], x: 1245, y: 945, aim: 0, alive: true,
    health: 100, grenades: 1, stun: 0, weapon: "pistol", ammo: 6, cooldown: 0, reloading: 0, seq: 0, death: null,
  }));
  const ctx = hud.getContext("2d")!;
  ctx.reset();
  const renderer = createRenderer(ctx, world, scene, host);
  renderer.reset(players);
  const start = performance.now();
  while (!players.every(p => renderer.ready(p.animal)) || !scene.held.pistol() || !scene.blast.naturalWidth) {
    if (performance.now() - start > 60000) throw Error("Assets timed out. Reload to retry.");
    await next();
  }
  const [me, ...others] = players;
  const id = world.pieces.findIndex(p => p.material === "wood" && p.blocks_view && p.x === 1623 && Math.round(p.y) === 1391);
  if (id < 0) throw Error("Benchmark wall missing from Grotto");
  const wall = world.pieces[id];
  let fog = createFog(world);
  const splats = Array.from({ length: 800 }, (_, i) => ({
    x: 1245 + i * 37 % 700 - 350, y: 945 + i * 53 % 400 - 200, angle: i, size: 1 + i % 4, at: 0,
  }));
  const specks = Array.from({ length: 16 }, (_, i) => ({ x: 1200 + i * 6, y: 960 + i, angle: i, size: 2, tail: i * 3 }));
  let blasts: Effects["blasts"] = [];
  const frame = (t: number, combat: boolean, breach = false) => {
    players.forEach((p, i) => {
      p.x = (breach ? wall.x : 1245) + Math.sin(t + i * 2.4) * (24 + i * 19);
      p.y = (breach ? wall.y : 945) + Math.cos(t * 1.6 + i * 2.4) * (16 + i * 12);
      p.aim = t + i;
      renderer.advance(p, t);
    });
    const seen = fog.view(me, others);
    const camera = { ...world.view, x: me.x - 528 + 90 * Math.sin(t), y: me.y - 297 };
    const shots = Array.from({ length: combat ? 9 : 1 }, (_, i) => ({
      x1: me.x, y1: me.y, x2: me.x + 240 * Math.cos(t + i), y2: me.y + 240 * Math.sin(t + i), age: t * 30 % 7, hit: null,
    }));
    const born = Math.floor(t) * 1000;
    if (combat && blasts[0]?.born !== born) blasts = [{ x: 1380, y: 915, born, light: fog.polygon({ x: 1380, y: 915 }) }];
    const impact: Effects["impact"] = combat && !reduced && t % 1 < .15
      ? { ...others[0], cel: t % 1 < .067 ? "silhouette" : "strike", angle: t, born, strength: 1 }
      : null;
    renderer.draw(t, [...seen.visible, me], me.animal, t, { x: 600, y: 300 }, camera, world.view, shots, me,
      { specks: combat ? specks : [], splats: combat ? splats : [], blasts: combat ? blasts : [], impact, grayscale: 0, reduced },
      combat ? [{ x: 1320, y: 940, vx: 41, vy: 0, fuse: 30, bounced: false, shooter: me.id, seq: 1 }] : [],
      combat ? [{ x: 1150, y: 920, kind: "medkit" }] : [], { ...seen, strength: 1 });
  };
  const samples = { Normal: [] as number[], Combat: [] as number[], Break: [] as number[], Repair: [] as number[] };
  for (const phase of ["Normal", "Combat"] as const) {
    label.textContent = `${name} · ${phase} · 1080p · Keep this tab visible`;
    const start = await next();
    let last = start;
    do {
      frame((last - start) / 1000, phase === "Combat");
      const now = await next();
      if (last - start >= 1500) samples[phase].push(now - last);
      last = now;
    } while (last - start < 6500 || !samples[phase].length);
  }
  label.textContent = `${name} · Wall damage · 1080p`;
  frame(0, false, true);
  for (let i = 0; i < 24; i++) {
    const broken = i % 2 === 0;
    const before = await next();
    renderer.cover(new Map(broken ? [[id, 90]] : []), {}, true);
    fog = createFog({ ...world, pieces: world.pieces.filter((_, index) => !broken || index !== id) });
    frame(i / 10, false, true);
    samples[broken ? "Break" : "Repair"].push((await next()) - before);
  }
  const gl = host.querySelector("canvas")?.getContext("webgl2");
  if (!baseline && (!gl || gl.isContextLost() || gl.getError())) throw Error("WebGL unavailable. Results discarded.");
  renderer.stop();
  return Object.entries(samples).map(([phase, times]) => {
    times.sort((a, b) => a - b);
    const q = (p: number) => Number(times[Math.ceil(p * times.length) - 1].toFixed(1));
    const fps = Number((1000 * times.length / times.reduce((sum, t) => sum + t)).toFixed(1));
    return { name, phase, fps, median: q(.5), p95: q(.95), max: q(1), n: times.length, over50: times.filter(t => t > 50).length };
  });
};

const run = async () => {
  let interrupted = document.hidden;
  document.addEventListener("visibilitychange", () => interrupted = true);
  const world: World = await (await fetch("/world")).json();
  world.you = "0";
  const results = [];
  if (!new URLSearchParams(location.search).has("live")) {
    const url = "/baseline.js";
    const original: typeof import("./run") = await import(url);
    results.push(...await original.trial(world));
  }
  results.push(...await trial(world));
  if (interrupted) throw Error("Tab switched. Reload for a clean run.");
  const browser = navigator.userAgent.match(/(Firefox|Chrome|Version)\/[\d.]+/)?.[0];
  label.textContent = `${browser} · Grotto at 1080p\n` + results.map(r => `${r.name} · ${r.phase}: ${r.fps} fps · ${r.p95} ms p95 · ${r.over50}/${r.n} over 50 ms`).join("\n");
  const response = await fetch("/results", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ browser, reduced, results }) });
  label.textContent += response.ok ? "\nResults sent. You can close this tab." : "\nCould not send results.";
};

if (!baseline) run().catch(error => label.textContent = error.message);
