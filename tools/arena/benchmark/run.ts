import { createFog } from "../../../assets/js/arena/fog";
import { createRenderer } from "../../../assets/js/arena/render";
import { startScene } from "../../../assets/js/arena/scene";
import { animals } from "../../../assets/js/arena/stride";
import type { Player, World } from "../../../assets/js/arena/protocol";
import { createGpu } from "./gpu";

const label = document.querySelector("output")!;
const original = document.querySelector<HTMLCanvasElement>("#original")!;
const canvas = document.querySelector<HTMLCanvasElement>("#gpu")!;
const hud = document.querySelector<HTMLCanvasElement>("#hud")!;
const next = () => new Promise<number>(resolve => requestAnimationFrame(resolve));
const live = new URLSearchParams(location.search).has("live");
const names = live ? ["Live WebGL renderer"] : ["Original", "WebGL + live 2D cels", "WebGL + GPU cels"];

const run = async () => {
  const world: World = await (await fetch("/world")).json();
  world.you = "0";
  const scene = startScene(world);
  const players: Player[] = Array.from({ length: 16 }, (_, i) => ({
    id: String(i), animal: animals[i % animals.length], x: 1245, y: 945, aim: 0, alive: true,
    health: 100, grenades: 1, stun: 0, weapon: "pistol", ammo: 6, cooldown: 0, reloading: 0, seq: 0, death: null,
  }));
  const host = document.createElement("div");
  original.before(host);
  const renderer = createRenderer(original.getContext("2d")!, world, scene, live ? host : undefined);
  renderer.reset(players);
  const start = performance.now();
  while (!players.every(p => renderer.ready(p.animal)) || !scene.held.pistol()) {
    if (performance.now() - start > 60000) throw Error("Assets timed out. Reload to retry.");
    await next();
  }
  const gpu = live ? null : createGpu(canvas, hud.getContext("2d")!, world, scene, players, renderer.models);
  const fog = createFog(world);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const [me, ...others] = players;
  const frame = (mode: number, t: number) => {
    players.forEach((p, i) => {
      p.x = 1245 + Math.sin(t + i * 2.4) * (24 + i * 19);
      p.y = 945 + Math.cos(t * 1.6 + i * 2.4) * (16 + i * 12);
      p.aim = t + i;
    });
    const seen = fog.view(me, others);
    const camera = { ...world.view, x: me.x - 528 + 90 * Math.sin(t), y: me.y - 297 };
    if (mode !== 0) return gpu!.draw(t, camera, seen, mode === 2);
    for (const p of players) renderer.advance(p, t);
    const shots = [{ x1: me.x, y1: me.y, x2: me.x + 200 * Math.cos(t), y2: me.y + 200 * Math.sin(t), age: t * 30 % 7, hit: null }];
    renderer.draw(t, [...seen.visible, me], me.animal, t, { x: 600, y: 300 }, camera, world.view, shots, me,
      { specks: [], splats: [], blasts: [], impact: null, grayscale: 0, reduced }, [], [], { ...seen, strength: 1 });
  };
  const trials = live ? [0, 0] : [0, 1, 2, 2, 1, 0];
  const samples = names.map(() => [] as number[]);
  let interrupted = document.hidden;
  document.addEventListener("visibilitychange", () => interrupted = true);
  for (const [index, mode] of trials.entries()) {
    original.hidden = mode !== 0;
    canvas.hidden = hud.hidden = mode === 0;
    label.textContent = `${index + 1} / ${trials.length}   ·   ${names[mode]}   ·   1080p   ·   Keep this tab visible`;
    renderer.reset(players);
    gpu?.reset();
    const begin = await next();
    let last = begin;
    while (last - begin < 6500) {
      frame(mode, (last - begin) / 1000);
      const now = await next();
      if (interrupted) throw Error("Tab switched. Reload for a clean run.");
      if (last - begin >= 1500) samples[mode].push(now - last);
      last = now;
    }
    const gl = gpu?.gl ?? host.querySelector("canvas")?.getContext("webgl2");
    if (!gl || gl.isContextLost() || gl.getError()) throw Error("WebGL error. Results discarded.");
  }
  const results = samples.map((times, mode) => {
    times.sort((a, b) => a - b);
    const q = (p: number) => Number(times[Math.ceil(p * times.length) - 1].toFixed(1));
    const fps = Math.round(1000 * times.length / times.reduce((a, b) => a + b));
    return { name: names[mode], fps, median: q(.5), p95: q(.95), p99: q(.99), n: times.length, over50: times.filter(t => t > 50).length };
  });
  const browser = navigator.userAgent.match(/(Firefox|Chrome|Version)\/[\d.]+/)?.[0].replace("Version", "Safari");
  label.textContent = `${browser}   ·   Grotto at 1080p\n` + results.map(r => `${r.name}: ${r.fps} fps · ${r.p95} ms p95`).join("\n");
  const response = await fetch("/results", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ browser, reduced, results }) });
  label.textContent += response.ok ? "\nResults sent. You can close this tab." : "\nCould not send results.";
  renderer.stop();
};

run().catch(error => label.textContent = error.message);
