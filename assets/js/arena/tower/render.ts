import type { Effects } from "../effects";
import { linkProgram } from "../film";
import type { World } from "../protocol";
import type { Scene } from "../scene";
import type { Tracer } from "../tracer";
import type { Device, Camera, Sight } from "../webgl";
import { createBlasts } from "./blast";
import { geometry } from "./geometry";
import { vertex, fragment, shadow, maxLights, batchSize } from "./light";
import type { Lamp } from "./mesh";
import type { Models } from "./parts";
import { characterLight, createBlastShadows, createPools } from "./pools";

const fire: Lamp["color"] = [1, .55, .21];

export const createTower = (device: Device, world: World, cover: Scene["cover"], room: Scene["room"], models: Models) => {
  const { gl, target, bind } = device;
  const scenery = geometry(gl, world, cover, models);
  const walls = { pieces: [] as World["pieces"] };
  const lighting = characterLight(room.lighting, scenery.lamps, walls);
  const pools = createPools(device, world);
  const blasts = createBlasts(device);
  const blastShadows = createBlastShadows(device, world);
  const heights = target(world.width, world.height, gl.RG8);
  const depth = gl.createRenderbuffer();
  let width = 0, height = 0, revision = -1;
  const slope = [-1.05, 1.38];

  const pass = (source: string) => {
    const program = linkProgram(gl, vertex, source);
    const uniform = (name: string) => gl.getUniformLocation(program, name);
    return {
      program, placements: uniform("placements"), camera: uniform("camera"), projection: uniform("projection"), uniform,
    };
  };
  const cast = pass(shadow), shade = pass(fragment);
  gl.useProgram(shade.program);
  gl.uniform1i(shade.uniform("spill"), 6);
  gl.uniform1i(shade.uniform("heights"), 7);
  gl.uniform1i(shade.uniform("pools"), 8);
  gl.uniform1i(shade.uniform("shadows"), 10);
  gl.uniform1i(shade.uniform("sight"), 3);
  gl.uniform2fv(shade.uniform("slope"), slope);
  const cityTime = shade.uniform("cityTime"), clipped = shade.uniform("clipped");
  const debris = shade.uniform("debris");
  const lamps = shade.uniform("lamps"), colors = shade.uniform("colors"), count = shade.uniform("count"), traced = shade.uniform("blasts");
  const points = new Float32Array(maxLights * 4), radiance = new Float32Array(maxLights * 4);

  let camera: Camera;
  const visible = (x: number, y: number, r: number) => x >= camera.x - r && x <= camera.x + camera.width + r &&
    y >= camera.y - r && y <= camera.y + camera.height + r;

  const placements = new Float32Array(batchSize * 4);
  const draw = (items: typeof scenery.ground, mode: typeof shade) => {
    let current, used = 0;
    const flush = (shape: typeof items[number]["shape"]) => {
      gl.bindVertexArray(shape.vao);
      gl.uniform4fv(mode.placements, placements, 0, used);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, shape.count, used / 4);
      used = 0;
    };

    for (const { x, y, radius, c, s, shape } of items) {
      if (mode === shade && !visible(x, y, radius)) continue;
      if (current && (shape !== current || used === placements.length)) flush(current);
      current = shape;
      placements[used++] = x;
      placements[used++] = y;
      placements[used++] = c;
      placements[used++] = s;
    }
    if (current) flush(current);
    gl.bindVertexArray(null);
  };

  const shadows = () => {
    if (revision === cover.revision) return;
    revision = cover.revision;
    const recast = scenery.update();
    for (const items of [scenery.casters, scenery.furniture, scenery.partitions]) {
      const batches = new Map<WebGLVertexArrayObject, typeof items>();
      for (const item of items) {
        const batch = batches.get(item.shape.vao);
        if (batch) batch.push(item);
        else batches.set(item.shape.vao, [item]);
      }
      items.length = 0;
      for (const batch of batches.values()) items.push(...batch);
    }
    walls.pieces = cover.pieces.filter((p, id) => !p.sprite && !cover.broken.has(id));
    if (!recast) return;

    heights.use();
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendEquation(gl.MAX);
    gl.useProgram(cast.program);
    gl.uniform4f(cast.camera, 0, 0, world.width, world.height);
    gl.uniform2fv(cast.projection, slope);
    gl.colorMask(true, false, false, false);
    draw(scenery.casters, cast);
    gl.uniform2f(cast.projection, 0, 0);
    gl.colorMask(false, true, false, false);
    draw(scenery.casters, cast);
    gl.colorMask(true, true, true, true);
    gl.blendEquation(gl.FUNC_ADD);
    gl.disable(gl.BLEND);
    bind(7, heights.image);
    pools(scenery.lamps);
  };

  const begin = (next: Camera, time: number, effects: Effects, tracers: Tracer[], seen: Sight | null) => {
    shadows();
    scenery.advance(time, effects.blasts);
    camera = next;
    if (width !== gl.canvas.width || height !== gl.canvas.height) {
      width = gl.canvas.width;
      height = gl.canvas.height;
      gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, width, height);
    }

    let used = 0;
    const add = (x: number, y: number, z: number, radius: number, power: number, color: Lamp["color"]) => {
      if (power <= 0 || used === points.length || !visible(x, y, radius)) return;
      const visibility = !seen || seen.sees({ x, y }) ? 1 : 1 - seen.strength;
      if (!visibility) return;
      points.set([x, y, z, radius], used);
      radiance.set(color, used);
      radiance[used + 3] = power * visibility;
      used += 4;
    };
    for (const blast of effects.blasts.slice(-4)) add(blast.x, blast.y, 52, 400, 6 * Math.exp(-(time * 1000 - blast.born) / 100) - .1, fire);
    const exploding = used / 4;
    blastShadows(points.subarray(0, used));
    for (const shot of tracers) {
      if (shot.flash) add(shot.x1, shot.y1, 52, 115, 1.6 - shot.age * 15 / world.tick_rate, fire);
    }
    gl.useProgram(shade.program);
    gl.uniform1f(cityTime, time);
    gl.uniform1i(clipped, Number(!!seen));

    gl.uniform4f(shade.camera, camera.x, camera.y, camera.width, camera.height);
    gl.uniform1i(count, used / 4);
    gl.uniform1i(traced, exploding);
    if (used) {
      gl.uniform4fv(lamps, points, 0, used);
      gl.uniform4fv(colors, radiance, 0, used);
    }
  };

  const layer = (name: "ground" | "partitions" | "furniture" | "wreckage") => {
    if (!scenery[name].length) return;
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.useProgram(shade.program);
    gl.uniform1i(debris, Number(name === "wreckage"));
    if (name === "wreckage") {
      gl.depthFunc(gl.LESS);
      gl.depthRange(.99, .99);
      gl.uniform2f(shade.projection, slope[0] * .32, slope[1] * .32);
      draw(scenery.wreckage, shade);
      gl.uniform2f(shade.projection, 0, 0);
      gl.depthRange(0, 1);
    }
    gl.depthFunc(gl.LEQUAL);
    draw(scenery[name], shade);
    gl.disable(gl.DEPTH_TEST);
  };
  return {
    begin, layer, lighting,
    blasts: (time: number, effects: Effects, masked: boolean) => blasts.draw(camera, time * 1000, effects, masked),
    glow: (time: number, effects: Effects, masked: boolean, stage: { use: () => void }) =>
      blasts.glow(camera, time * 1000, effects, masked, stage),
  };
};
