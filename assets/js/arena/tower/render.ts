import type { Effects } from "../effects";
import { linkProgram } from "../film";
import type { World } from "../protocol";
import type { Scene } from "../scene";
import type { Tracer } from "../tracer";
import type { Device, Camera } from "../webgl";
import { geometry } from "./geometry";
import { vertex, fragment, shadow } from "./light";

export const createTower = ({ gl, target, bind }: Device, world: World, cover: Scene["cover"]) => {
  const models = geometry(gl, world, cover);
  const heights = target(world.width, world.height, gl.RG8);
  const depth = gl.createRenderbuffer();
  let width = 0, height = 0, revision = -1;
  const slope = [-1.05, 1.38];

  const pass = (source: string) => {
    const program = linkProgram(gl, vertex, source);
    const uniform = (name: string) => gl.getUniformLocation(program, name);
    return {
      program, placement: uniform("placement"), camera: uniform("camera"), projection: uniform("projection"), uniform,
    };
  };
  const cast = pass(shadow), shade = pass(fragment);
  gl.useProgram(shade.program);
  gl.uniform1i(shade.uniform("spill"), 6);
  gl.uniform1i(shade.uniform("heights"), 7);
  gl.uniform1i(shade.uniform("sight"), 3);
  gl.uniform2fv(shade.uniform("slope"), slope);
  const flashes = shade.uniform("flashes"), clipped = shade.uniform("clipped");
  const lamps = shade.uniform("lamps"), count = shade.uniform("count");
  const points = new Float32Array(24 * 4);

  let camera: Camera;
  const visible = (x: number, y: number, r: number) => x >= camera.x - r && x <= camera.x + camera.width + r &&
    y >= camera.y - r && y <= camera.y + camera.height + r;

  const draw = (items: typeof models.ground, mode: typeof shade) => {
    for (const { x, y, radius, c, s, shape } of items) {
      if (mode === shade && !visible(x, y, radius)) continue;
      gl.bindVertexArray(shape.vao);
      gl.uniform4f(mode.placement, x, y, c, s);
      gl.drawArrays(gl.TRIANGLES, 0, shape.count);
    }
    gl.bindVertexArray(null);
  };

  const shadows = () => {
    if (revision === cover.revision) return;
    revision = cover.revision;
    models.update();
    heights.use();
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendEquation(gl.MAX);
    gl.useProgram(cast.program);
    gl.uniform4f(cast.camera, 0, 0, world.width, world.height);
    gl.uniform2fv(cast.projection, slope);
    gl.colorMask(true, false, false, false);
    draw(models.casters, cast);
    gl.uniform2f(cast.projection, 0, 0);
    gl.colorMask(false, true, false, false);
    draw(models.casters, cast);
    gl.colorMask(true, true, true, true);
    gl.blendEquation(gl.FUNC_ADD);
    gl.disable(gl.BLEND);
    bind(7, heights.image);
  };

  const begin = (next: Camera, time: number, effects: Effects, tracers: Tracer[], fog: boolean) => {
    shadows();
    camera = next;
    if (width !== gl.canvas.width || height !== gl.canvas.height) {
      width = gl.canvas.width;
      height = gl.canvas.height;
      gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, width, height);
    }

    let used = 0;
    const add = (x: number, y: number, radius: number, power: number) => {
      if (power <= 0 || used === points.length || !visible(x, y, Math.abs(radius))) return;
      points.set([x, y, radius, power], used);
      used += 4;
    };
    if (!effects.reduced) {
      for (const shot of tracers) {
        if (shot.flash) add(shot.x1, shot.y1, 115, 1.6 - shot.age * 15 / world.tick_rate);
      }
      for (const blast of effects.blasts) add(blast.x, blast.y, 210, 2 - (time * 1000 - blast.born) / 150);
    }
    gl.useProgram(shade.program);
    gl.uniform1i(flashes, used / 4);
    gl.uniform1i(clipped, Number(fog));

    for (const { name, x, y, damage } of models.furniture) {
      if ((name === "bistro" || name === "coffee-table") && !damage) add(x, y, 132, 1.28);
      if ((name === "workstation" || name === "desk" || name === "studio") && damage <= .5) add(x, y, -91, .91);
      if (name === "aquarium") add(x, y, -110, .67);
    }
    gl.uniform4f(shade.camera, camera.x, camera.y, camera.width, camera.height);
    gl.uniform1i(count, used / 4);
    if (used) gl.uniform4fv(lamps, points, 0, used);
  };

  const layer = (name: "ground" | "partitions" | "furniture") => {
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.useProgram(shade.program);
    draw(models[name], shade);
    gl.disable(gl.DEPTH_TEST);
  };
  return { begin, layer };
};
