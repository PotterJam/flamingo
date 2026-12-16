import { filmProgram, linkProgram } from "../../../assets/js/arena/film";
import { layer } from "../../../assets/js/arena/office";
import { createGroundLights } from "../../../assets/js/arena/groundLights";
import { createHud } from "../../../assets/js/arena/hud";
import { drawTracer } from "../../../assets/js/arena/tracer";
import { drawCharacter, type Motion } from "../../../assets/js/arena/characters";
import type { prepareModels } from "../../../assets/js/arena/blender";
import { createStrides } from "../../../assets/js/arena/stride";
import type { createFog } from "../../../assets/js/arena/fog";
import type { Player, World } from "../../../assets/js/arena/protocol";
import type { Position } from "../../../assets/js/arena/rules";
import type { Scene } from "../../../assets/js/arena/scene";
import { createCels } from "./cels";

type Sight = ReturnType<ReturnType<typeof createFog>["view"]>;
type Camera = Position & World["view"];

const quad = `
uniform vec2 view;
uniform vec4 rect, crop;
uniform float angle;
out vec2 uv;
void main(){
  vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1);
  float c=cos(angle),s=sin(angle);
  vec2 point=rect.xy+mat2(c,s,-s,c)*((p-.5)*rect.zw);
  gl_Position=vec4(point/view*2.-1.,0.,1.);
  uv=crop.xy+p*crop.zw;
}`;

export const createGpu = (canvas: HTMLCanvasElement, hud: CanvasRenderingContext2D, world: World, scene: Scene, players: Player[], models: ReturnType<typeof prepareModels>) => {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false });
  if (!gl || !scene.room.glow) throw Error("WebGL 2 or lighting unavailable");
  const { width, height } = world.view;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const bind = (unit: number, texture: WebGLTexture) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, texture);
  };
  const texture = (w: number, h: number) => {
    const image = gl.createTexture()!;
    bind(0, image);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h);
    for (const key of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, key, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    return image;
  };
  const upload = (source: HTMLCanvasElement, image = texture(source.width, source.height)) => {
    bind(0, image);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    return image;
  };
  const target = (w: number, h: number) => {
    const image = texture(w, h);
    const buffer = gl.createFramebuffer();
    const use = () => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
      gl.viewport(0, 0, w, h);
    };
    use();
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, image, 0);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw Error("Incomplete framebuffer");
    return { image, use };
  };
  const film = filmProgram(gl);
  const stage = target(canvas.width, canvas.height);
  const mask = target(width, height);
  const horizontal = target(width / 4, Math.ceil(height / 4));
  const fade = target(width / 4, Math.ceil(height / 4));
  const glow = upload(scene.room.glow);
  gl.useProgram(film);
  gl.uniform1i(gl.getUniformLocation(film, "lights"), 1);
  gl.uniform1i(gl.getUniformLocation(film, "visibility"), 2);
  gl.uniform1i(gl.getUniformLocation(film, "fogged"), 1);
  const tick = gl.getUniformLocation(film, "tick");
  const offset = gl.getUniformLocation(film, "camera");

  const sight = linkProgram(gl, `layout(location=0) in vec2 point;
    void main(){gl_Position=vec4(point*2.-1.,0.,1.);}`, `precision highp float;
    out vec4 result;void main(){result=vec4(1.);}`);
  const mesh = gl.createVertexArray();
  gl.bindVertexArray(mesh);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(null);
  let points = new Float32Array(0);
  const blur = linkProgram(gl, `out vec2 uv;
    void main(){uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(uv*2.-1.,0.,1.);}`,
    `precision highp float;
    uniform sampler2D image;uniform vec2 axis;in vec2 uv;out vec4 result;
    void main(){
      float sum=0., weight=0.;
      for(int i=-18;i<=18;i++){
        float f=float(i),w=exp(-f*f/72.);
        sum+=texture(image,uv+axis*f).a*w;
        weight+=w;
      }
      result=vec4(sum/weight);
    }`);
  const axis = gl.getUniformLocation(blur, "axis");
  const visibility = (camera: Camera, { origins, polygons }: Sight) => {
    mask.use();
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(sight);
    gl.bindVertexArray(mesh);
    const size = polygons.reduce((n, p) => n + p.length * 6, 0);
    if (points.length < size) points = new Float32Array(size * 2);
    let n = 0;
    const vertex = (p: Position) => {
      points[n++] = (p.x - camera.x) / width;
      points[n++] = (p.y - camera.y) / height;
    };
    polygons.forEach((polygon, i) => {
      const centre = origins[i] ?? polygon[0];
      let previous = polygon[polygon.length - 1];
      for (const point of polygon) {
        vertex(centre);
        vertex(previous);
        vertex(point);
        previous = point;
      }
    });
    gl.bufferData(gl.ARRAY_BUFFER, points, gl.STREAM_DRAW, 0, n);
    gl.drawArrays(gl.TRIANGLES, 0, n / 2);
    gl.bindVertexArray(null);
    gl.useProgram(blur);
    horizontal.use();
    bind(0, mask.image);
    gl.uniform2f(axis, 4 / width, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    fade.use();
    bind(0, horizontal.image);
    gl.uniform2f(axis, 0, 4 / height);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  const sprite = linkProgram(gl, quad, `precision highp float;
    uniform sampler2D image, sight;uniform bool clipped;in vec2 uv;out vec4 result;
    void main(){
      result=texture(image,uv);
      if(clipped)result*=texture(sight,gl_FragCoord.xy/vec2(${canvas.width}.,${canvas.height}.)).a;
    }`);
  gl.useProgram(sprite);
  gl.uniform2f(gl.getUniformLocation(sprite, "view"), width, height);
  gl.uniform1i(gl.getUniformLocation(sprite, "sight"), 3);
  const rect = gl.getUniformLocation(sprite, "rect");
  const crop = gl.getUniformLocation(sprite, "crop");
  const clipped = gl.getUniformLocation(sprite, "clipped");
  const angle = gl.getUniformLocation(sprite, "angle");
  const stamp = (image: WebGLTexture, x: number, y: number, w: number, h: number, u = 0, v = 0, du = 1, dv = 1, rotation = 0) => {
    bind(0, image);
    gl.uniform4f(rect, x, y, w, h);
    gl.uniform4f(crop, u, v, du, dv);
    gl.uniform1f(angle, rotation);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
  const { room, cover } = scene;
  const left = 560, top = 560, wide = 1370, high = 770;
  const bake = (draw: (ctx: CanvasRenderingContext2D) => void) => {
    const ctx = layer(wide * 2, high * 2);
    ctx.scale(2, 2);
    ctx.translate(-left, -top);
    draw(ctx);
    const image = upload(ctx.canvas);
    ctx.canvas.width = 0;
    return image;
  };
  const floor = bake(ctx => {
    room.floor(ctx);
    createGroundLights(world.decals)?.(ctx, { x: left, y: top, width: wide, height: high }, null);
    cover.drawShadows(ctx);
  });
  const furniture = bake(cover.furniture);
  const walls = bake(ctx => { room.walls(ctx); cover.partitions(ctx); });
  const ring = layer(96, 96);
  ring.scale(2, 2);
  ring.strokeStyle = "#f472b6bb";
  ring.lineWidth = 2;
  ring.arc(24, 24, world.radius + 5, 0, Math.PI * 2);
  ring.stroke();
  const marker = upload(ring.canvas);
  const flash = layer(560, 14 * 280);
  flash.scale(2, 2);
  for (let i = 0; i < 13; i++) {
    const y = i * 140 + 70;
    drawTracer(flash, { x1: 36, y1: y, x2: 236, y2: y, age: 0, hit: null }, i * 10, reduced);
  }
  const trail = upload(flash.canvas);
  const drawHud = createHud(hud, world, scene);
  const strides = createStrides(world.speed);
  const motions = new Map<string, Motion>();
  const cels = createCels(gl, texture, upload, bind, scene, world, players, models);
  const atlas = layer(768, 768);
  const live = texture(768, 768);
  const draw = (time: number, camera: Camera, seen: Sight, resident: boolean) => {
    const me = players[0];
    for (const p of players) strides.advance(p, time);
    const order = [...seen.visible, me, ...seen.sensed];
    if (!resident) {
      atlas.clearRect(0, 0, 768, 768);
      order.forEach((p, i) => {
        let motion = motions.get(p.id);
        if (!motion || time - motion.time > 0.25) {
          motion = { x: p.x, y: p.y, angle: p.aim, time };
          motions.set(p.id, motion);
        }
        atlas.save();
        atlas.scale(2, 2);
        atlas.translate(i % 4 * 96 + 48 - p.x, Math.floor(i / 4) * 96 + 48 - p.y);
        drawCharacter(atlas, p, p.aim, time, world, room.lighting, motion, strides.step(p.id), models(p.animal)!.draw, scene.held.pistol());
        atlas.restore();
        motion.time = time;
      });
      upload(atlas.canvas, live);
    }
    visibility(camera, seen);
    stage.use();
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(sprite);
    bind(3, mask.image);
    const scenery = (image: WebGLTexture) => {
      gl.uniform1i(clipped, 0);
      stamp(image, left + wide / 2 - camera.x, top + high / 2 - camera.y, wide, high);
    };
    scenery(floor);
    gl.uniform1i(clipped, 1);
    const ms = time * 1000 % (7000 / world.tick_rate);
    if (ms < 130) stamp(trail, me.x - camera.x + 104 * Math.cos(me.aim), me.y - camera.y + 104 * Math.sin(me.aim),
      280, 140, 0, Math.floor(ms / 10) / 14, 1, 1 / 14, me.aim);
    order.forEach((p, i) => {
      const x = p.x - camera.x, y = p.y - camera.y;
      if (p === me) stamp(marker, x, y, 48, 48);
      if (resident) {
        cels(p, x, y, strides.step(p.id), i <= seen.visible.length);
        gl.useProgram(sprite);
      } else stamp(live, x, y, 96, 96, i % 4 / 4, Math.floor(i / 4) / 4, 0.25, 0.25);
      if (p === me) scenery(furniture);
    });
    scenery(walls);
    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(film);
    bind(0, stage.image);
    bind(1, glow);
    bind(2, fade.image);
    gl.uniform4f(offset, camera.x, camera.y, width, height);
    gl.uniform1ui(tick, reduced ? 0 : Math.floor(time * 24));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    hud.save();
    hud.clearRect(0, 0, canvas.width, canvas.height);
    hud.scale(canvas.width / width, canvas.height / height);
    drawHud(me, me.aim, { x: 600, y: 300 }, world.view, camera);
    hud.restore();
  };
  return { draw, gl, reset() { motions.clear(); strides.reset(); } };
};
