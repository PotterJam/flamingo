import { filmProgram, linkProgram } from "./film";
import type { Models } from "./tower/parts";
import { createTower } from "./tower/render";
import { createCels } from "./gpuCels";
import { clip, createDevice, createVisibility, type Camera, type Sight } from "./webgl";
import { layer } from "./office";
import type { World } from "./protocol";
import type { Scene } from "./scene";
import type { Effects } from "./effects";
import type { createGroundLights } from "./groundLights";
import { drawTracer, marks, type Tracer } from "./tracer";
import { blastFrame, blastLight, drawScorch } from "./grenades";
import { drawImpact, drawRays, drawSpray, drawStains, washes } from "./ink";

const quad = `
uniform vec4 camera, rect, crop;
uniform float angle;
uniform bool batched;
layout(location=0) in vec4 placement;
layout(location=1) in vec4 region;
layout(location=2) in vec2 rotation;
out vec2 uv, point;
void main(){
  vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1);
  vec4 box=batched?placement:rect, source=batched?region:crop;
  vec2 r=batched?rotation:vec2(cos(angle),sin(angle));
  point=box.xy-camera.xy+mat2(r.x,r.y,-r.y,r.x)*((p-.5)*box.zw);
  gl_Position=vec4(point/camera.zw*2.-1.,0.,1.);
  uv=source.xy+p*source.zw;
}`;

const prepare = (gl: WebGL2RenderingContext, world: World, { room, cover, blast }: Scene, models?: Models) => {
  const device = createDevice(gl);
  const { bind, target, upload } = device;
  const visibility = createVisibility(device);
  const film = filmProgram(gl);
  gl.useProgram(film);
  gl.uniform1i(gl.getUniformLocation(film, "lights"), 1);
  gl.uniform1i(gl.getUniformLocation(film, "visibility"), 2);
  const fogged = gl.getUniformLocation(film, "fogged"), tick = gl.getUniformLocation(film, "tick");
  const offset = gl.getUniformLocation(film, "camera"), release = gl.getUniformLocation(film, "release");
  const grayscale = gl.getUniformLocation(film, "grayscale");
  const impactMode = gl.getUniformLocation(film, "impact");
  const sprite = linkProgram(gl, quad, `precision highp float;
    ${clip}
    uniform sampler2D image, flash, spill;
    uniform vec4 camera;
    uniform vec2 origin;
    uniform bool lit, prop;
    uniform float alpha;
    in vec2 uv, point;out vec4 result;
    void main(){
      if(lit && texture(flash,(point-origin)/850.+.5).a==0.)discard;
      result=texture(image,uv)*alpha*visibility(point);
      if(prop){
        vec4 wash=texture(spill,(point+camera.xy)/vec2(textureSize(spill,0)))*.63;
        result.rgb=result.rgb*(1.-wash.a)+wash.rgb*result.a;
      }
    }`);
  gl.useProgram(sprite);
  gl.uniform1i(gl.getUniformLocation(sprite, "sight"), 3);
  gl.uniform1i(gl.getUniformLocation(sprite, "flash"), 1);
  gl.uniform1i(gl.getUniformLocation(sprite, "spill"), 6);
  const prop = gl.getUniformLocation(sprite, "prop");
  const lit = gl.getUniformLocation(sprite, "lit"), origin = gl.getUniformLocation(sprite, "origin");
  const rect = gl.getUniformLocation(sprite, "rect"), crop = gl.getUniformLocation(sprite, "crop");
  const clipped = gl.getUniformLocation(sprite, "clipped"), angle = gl.getUniformLocation(sprite, "angle");
  const view = gl.getUniformLocation(sprite, "camera"), opacity = gl.getUniformLocation(sprite, "alpha");
  let stage = target(1, 1);
  let camera: Camera;
  let masked = false;
  const visible = (x: number, y: number, radius: number) => x >= camera.x - radius && y >= camera.y - radius &&
    x <= camera.x + camera.width + radius && y <= camera.y + camera.height + radius;
  const stamp = (image: WebGLTexture, x: number, y: number, w: number, h: number, rotation = 0, alpha = 1, u = 0, v = 0, du = 1, dv = 1) => {
    gl.useProgram(sprite);
    bind(0, image);
    gl.uniform1i(clipped, Number(masked));
    gl.uniform4f(rect, x, y, w, h);
    gl.uniform4f(crop, u, v, du, dv);
    gl.uniform1f(angle, rotation);
    gl.uniform1f(opacity, alpha);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
  const over = () => gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const batched = gl.getUniformLocation(sprite, "batched");
  const instances = gl.createVertexArray();
  const buffer = gl.createBuffer();
  gl.bindVertexArray(instances);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  for (const [i, size] of [4, 4, 2].entries()) {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, size, gl.FLOAT, false, 40, i * 16);
    gl.vertexAttribDivisor(i, 1);
  }
  gl.bindVertexArray(null);
  let batch = new Float32Array(0), used = 0;
  const flush = (image: WebGLTexture) => {
    if (!used) return;
    gl.bindVertexArray(instances);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, batch, gl.STREAM_DRAW, 0, used);
    bind(0, image);
    gl.uniform1i(batched, 1);
    gl.uniform1i(clipped, Number(masked));
    gl.uniform1f(opacity, 1);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, used / 10);
    gl.uniform1i(batched, 0);
    gl.bindVertexArray(null);
    used = 0;
  };
  const silhouette = (black: boolean) => {
    if (black) gl.blendFuncSeparate(gl.ZERO, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
    else over();
  };
  const wash = linkProgram(gl, quad, `precision highp float;
    ${clip}
    uniform sampler2D floorImage, rays;
    uniform vec3 core, edge;
    uniform vec2 centre;
    uniform vec4 camera;
    uniform bool strike;
    in vec2 uv, point;out vec4 result;
    void main(){
      vec2 delta=point-centre;
      float t=clamp((length(delta)-40.)/(camera.z*.7-40.),0.,1.);
      vec3 colour=mix(core,edge,t);
      if(strike){
        float luma=dot(texture(floorImage,uv).rgb,vec3(.2126,.7152,.0722));
        colour*=clamp((luma*2.9-.5)*1.65+.5,0.,1.);
      }
      float lines=texture(rays,delta/(strike?1800.:972.)+.5).r;
      result=vec4(mix(vec3(18.,9.,25.)/255.,colour,(1.-lines)*visibility(point)),1.);
    }`);
  gl.useProgram(wash);
  const locations = new Map<string, WebGLUniformLocation>();
  const param = (name: string) => {
    if (!locations.has(name)) locations.set(name, gl.getUniformLocation(wash, name)!);
    return locations.get(name)!;
  };
  gl.uniform1i(param("sight"), 3);
  gl.uniform1i(param("rays"), 1);
  gl.uniform4f(param("crop"), 0, 0, 1, 1);
  const rays = layer(3600, 3600);
  rays.fillStyle = "black";
  rays.fillRect(0, 0, 3600, 3600);
  rays.translate(1800, 1800);
  rays.scale(2, 2);
  drawRays(rays, "white");
  const lines = device.texture(3600, 3600, gl.R8);
  gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RED, gl.UNSIGNED_BYTE, rays.canvas);
  rays.canvas.width = 0;
  type Impact = NonNullable<Effects["impact"]>;
  const strokes = new Map<Impact["cel"], WebGLTexture>();
  for (const cel of ["strike", "silhouette", "release", "ink"] as const) {
    const brush = layer(1200, 672);
    brush.translate(600, 336);
    brush.scale(2, 2);
    drawImpact(brush, { angle: 0, cel });
    strokes.set(cel, upload(brush.canvas));
    brush.canvas.width = 0;
  }
  let backdrop = target(1, 1);
  const impactFrame = ({ x, y, cel }: Impact, palette: string) => {
    const { width, height } = camera;
    stage.use();
    gl.useProgram(wash);
    bind(0, backdrop.image);
    bind(1, lines);
    gl.uniform4f(param("camera"), camera.x, camera.y, width, height);
    gl.uniform4f(param("rect"), camera.x + width / 2, camera.y + height / 2, width, height);
    gl.uniform2f(param("centre"), x - camera.x, y - camera.y);
    gl.uniform1i(param("strike"), Number(cel === "strike"));
    gl.uniform1i(param("clipped"), Number(masked));
    const [core, edge] = washes[palette];
    for (const [name, hex] of [["core", core], ["edge", edge]]) {
      const rgb = parseInt(hex.slice(1), 16);
      gl.uniform3f(param(name), (rgb >> 16) / 255, ((rgb >> 8) & 255) / 255, (rgb & 255) / 255);
    }
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
  const { width, height } = world;
  const tower = models ? createTower(device, world, cover, room, models) : null;
  const cels = createCels(device, world, tower?.lighting ?? room.lighting, !!tower);
  const { sheets, scale, tiles } = cover.props;
  if (!tower) cover.takeDamage();
  cover.takeLight();
  let painted = cover.revision;
  const atlas = tower ? [] : sheets.map(sheet => upload(sheet, painted));
  const casts = !tower && upload(cover.casts, painted);
  const contact = !tower && upload(cover.contact, painted);
  const ground = !tower && upload(room.floor, room.lighting.revision);
  bind(6, upload(room.lighting.spill, room.lighting.revision));
  const refresh = () => {
    const light = cover.takeLight();
    if (light) upload(room.lighting.spill, room.lighting.revision, [light]);
    if (tower) return;

    const area = cover.takeDamage();
    if (!area) return;
    const damage = sheets.map(() => [] as DOMRect[]);
    for (const { wide, high, left, top, revision, page } of tiles) {
      if (revision > painted) damage[page].push(new DOMRect(left, top, wide, high));
    }
    painted = cover.revision;
    damage.forEach((regions, page) => {
      if (regions.length) upload(sheets[page], painted, regions);
    });
    if (area.casts) upload(cover.casts, painted, [area.casts]);
    upload(cover.contact, painted, [area.contact]);
    if (light) upload(room.floor, room.lighting.revision, [light]);
  };
  const props = (pass: "furniture" | "partitions") => {
    if (tower) return tower.layer(pass);
    gl.useProgram(sprite);
    gl.uniform1i(prop, 1);
    let current = 0;
    for (const { piece, id, pass: order, wide, high, left, top, page } of tiles) {
      if (order !== pass || cover.broken.has(id)) continue;
      const { x, y, c, s } = piece;
      if (!visible(x, y, (wide + high) / (2 * scale))) continue;
      if (current !== page) flush(atlas[current]);
      current = page;
      const sheet = sheets[page];
      batch.set([x, y, wide / scale, high / scale, left / sheet.width, top / sheet.height,
        wide / sheet.width, high / sheet.height, c, s], used);
      used += 10;
    }
    flush(atlas[current]);
    gl.uniform1i(prop, 0);
  };
  let wall: WebGLTexture | undefined;
  if (!tower) {
    const walls = layer(width, height);
    room.walls(walls);
    wall = upload(walls.canvas);
    walls.canvas.width = 0;
  }
  const glow = upload(room.glow!);
  bind(1, glow);
  const marker = layer(192, 192);
  marker.scale(4, 4);
  marker.strokeStyle = "#f472b6bb";
  marker.lineWidth = 2;
  marker.arc(24, 24, world.radius + 5, 0, Math.PI * 2);
  marker.stroke();
  const scorch = layer(256, 256);
  scorch.scale(2, 2);
  drawScorch(scorch, { x: 64, y: 64 });
  const stain = layer(66, 40);
  drawStains(stain, [{ x: 33, y: 20, size: 20, angle: 0, at: 0 }]);
  const stains = upload(stain.canvas);
  const sparkle = layer(1, 1);
  sparkle.fillStyle = "#b7f5ff";
  sparkle.fillRect(0, 0, 1, 1);
  let fragments: WebGLTexture | undefined;
  const debris: Exclude<Parameters<typeof cover.drawDebris>[0], CanvasRenderingContext2D> = {
    fragment(image, sprite, x, y, size, angle, tilt, bright, glint) {
      if (!visible(x, y, size)) return;
      const row = image.width * 0.75 / 4 / image.height;
      if (bright) gl.blendFunc(gl.ONE, gl.ONE);
      stamp(fragments!, x, y, size, size * 0.75 * tilt, angle, 1, sprite % 4 / 4, Math.floor(sprite / 4) * row, 0.25, row);
      if (glint) {
        gl.blendFunc(gl.ONE, gl.ONE);
        stamp(upload(sparkle.canvas), x, y, size * 0.38, tilt, angle);
      }
      if (bright || glint) over();
    },
    settled(canvas, left, top, scale, remaining) {
      const w = canvas.width / scale, h = canvas.height / scale;
      const x = left + w / 2, y = top + h / 2;
      if (visible(x, y, Math.max(w, h) / 2)) stamp(upload(canvas, remaining), x, y, w, h);
    },
  };
  const flashes = new Map<Effects["blasts"][number], WebGLTexture>();
  let explosion: WebGLTexture | undefined;
  const blasts = (time: number, { blasts, reduced }: Effects) => {
    for (const [at, image] of flashes) {
      if (at.light.length && blasts.includes(at)) continue;
      gl.deleteTexture(image);
      flashes.delete(at);
    }
    for (const at of blasts) {
      const { x, y } = at;
      const frame = blastFrame(time * 1000 - at.born, reduced, blast);
      if (!frame || !visible(x, y, 425)) continue;
      const { naturalWidth: w, naturalHeight: h } = blast;
      if (!explosion) continue;
      const { size, reach, radius } = frame;
      if (!reduced && at.light.length) {
        let light = flashes.get(at);
        if (!light) {
          const halo = layer(850, 850);
          halo.translate(425 - x, 425 - y);
          blastLight(halo, at);
          light = upload(halo.canvas);
          flashes.set(at, light);
        }
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR);
        stamp(light, x, y, 850, 850, 0, frame.light);
        over();
        if (frame.flash > 0) {
          bind(1, light);
          gl.uniform1i(lit, 1);
          gl.uniform2f(origin, x - camera.x, y - camera.y);
          stamp(explosion, x, y, reach * 2, reach * 2, x + y, frame.flash, size / w, 0, size / w, size / h);
          gl.uniform1i(lit, 0);
        }
      }
      stamp(explosion, x, y, radius * 2, radius * 2, x + y, frame.alpha, frame.x / w, frame.y / h, size / w, size / h);
    }
  };
  const brushes = new Map<number, CanvasRenderingContext2D>();
  let serial = 0;
  const paint = (x: number, y: number, radius: number, draw: (ctx: CanvasRenderingContext2D) => void) => {
    if (!visible(x, y, radius)) return;
    const size = radius * 4;
    let ctx = brushes.get(size);
    if (!ctx) {
      ctx = Object.assign(document.createElement("canvas"), { width: size, height: size }).getContext("2d", { willReadFrequently: true })!;
      brushes.set(size, ctx);
    }
    ctx.save();
    ctx.clearRect(0, 0, size, size);
    ctx.translate(size / 2, size / 2);
    ctx.scale(2, 2);
    ctx.translate(-x, -y);
    draw(ctx);
    ctx.restore();
    stamp(upload(ctx.canvas, ++serial), x, y, radius * 2, radius * 2);
  };
  const trails = new Map<keyof typeof marks, { image: WebGLTexture; width: number; height: number; centre: number }>();
  for (const name of Object.keys(marks) as (keyof typeof marks)[]) {
    const slim = name === "line" || name === "pellet" || name === "fragments" || name === "streak";
    const spark = name === "spark" || name === "hit";
    const [width, height, centre] = slim ? [104, 20, 50] : spark ? [36, 16, 16] : [168, 144, 24];
    const brush = layer(width * 3, height * 3);
    brush.scale(3, 3);
    brush.translate(width / 2 - centre, height / 2);
    marks[name](brush);
    trails.set(name, { image: upload(brush.canvas), width, height, centre });
    brush.canvas.width = 0;
  }
  const tracer = (shot: Tracer, ms: number, reduced: boolean) => {
    if (ms >= 130) return;
    const dx = shot.x2 - shot.x1, dy = shot.y2 - shot.y1;
    const length = Math.hypot(dx, dy);
    const x = shot.x1 + dx / 2, y = shot.y1 + dy / 2;
    if (!visible(x, y, length / 2 + 72)) return;
    drawTracer((mark, x, y, rotation, sx, sy, alpha) => {
      if (mark === "light") gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR);
      const { image, width, height, centre } = trails.get(mark)!;
      const cx = x + centre * sx * Math.cos(rotation), cy = y + centre * sx * Math.sin(rotation);
      stamp(image, cx, cy, width * sx, height * sy, rotation, alpha);
      if (mark === "light") over();
    }, shot, ms, reduced);
  };
  const drops = layer(17 * 192, 2 * 16 * 32);
  drops.scale(2, 2);
  for (let row = 0; row < 32; row++) {
    const size = (row % 16 + 1) / 4;
    for (let i = 0; i <= 16; i++) {
      drawSpray(drops, [{ x: i * 96 + 88, y: row * 16 + 8, angle: 0, size, tail: i * i / 4 }], row >= 16);
    }
  }
  const spray = upload(drops.canvas);
  drops.canvas.width = 0;
  const specks = (particles: Effects["specks"], black: boolean) => {
    for (const { x, y, angle, tail, size } of particles) {
      if (!visible(x, y, tail + 6)) continue;
      const row = Math.round(size * 4) - 1 + (black ? 16 : 0);
      const col = Math.round(Math.sqrt(tail * 4));
      stamp(spray, x - 40 * Math.cos(angle), y - 40 * Math.sin(angle), 96, 16, angle, 1, col / 17, row / 32, 1 / 17, 1 / 32);
    }
  };
  let fade: WebGLTexture;
  let fading = false;
  const begin = (size: World["view"], next: Camera, seen: Sight | null, lights: ReturnType<typeof createGroundLights>, time: number, effects: Effects, tracers: Tracer[]) => {
    camera = next;
    const capacity = Math.max(tiles.length, effects.splats.length) * 10;
    if (batch.length < capacity) batch = new Float32Array(capacity * 2);
    if (!explosion && blast.complete && blast.naturalWidth) {
      const sheet = layer(blast.naturalWidth, blast.naturalHeight);
      sheet.drawImage(blast, 0, 0);
      explosion = upload(sheet.canvas);
      sheet.canvas.width = 0;
    }
    if (!tower && !fragments && cover.fragments) {
      const { width, height } = cover.fragments;
      const sheet = layer(width, height);
      sheet.drawImage(cover.fragments, 0, 0);
      fragments = upload(sheet.canvas);
      sheet.canvas.width = 0;
    }
    if (size.width !== stage.width || size.height !== stage.height) {
      gl.canvas.width = size.width;
      gl.canvas.height = size.height;
      stage.dispose();
      stage = target(size.width, size.height);
      device.checkTextures();
    }
    const fog = visibility(camera, seen);
    fade = fog.fade;
    const cel = effects.impact?.cel;
    fading = !!seen && seen.strength < 1 && cel !== "strike" && cel !== "silhouette";
    if ((fading || cel === "strike") && (backdrop.width !== size.width || backdrop.height !== size.height)) {
      backdrop.dispose();
      backdrop = target(size.width, size.height);
    }
    tower?.begin(camera, time, effects, tracers, seen);
    if (cel === "strike") backdrop.use();
    else stage.use();
    gl.enable(gl.BLEND);
    gl.useProgram(sprite);
    gl.uniform4f(view, camera.x, camera.y, camera.width, camera.height);
    bind(3, fog.mask);
    masked = false;
    refresh();
    over();
    if (cel === "silhouette") {
      masked = !!seen;
      return;
    }
    if (tower) tower.layer("ground");
    if (ground) stamp(ground, width / 2, height / 2, width, height);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR);
    for (const { x, y, halo, brightness } of lights?.bulbs ?? []) {
      if (visible(x, y, halo.width / 2)) stamp(upload(halo), x, y, halo.width, halo.height, 0, effects.reduced ? 0.68 : brightness(time));
    }
    over();
    if (casts) stamp(casts, width / 2, height / 2, width, height, 0, 0.55);
    gl.blendFunc(gl.DST_COLOR, gl.ONE_MINUS_SRC_ALPHA);
    if (contact) stamp(contact, width / 2 + 1, height / 2 + 3, width, height, 0, 0.55);
    over();
    gl.useProgram(sprite);
    if (fading) {
      bind(0, backdrop.image);
      gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, size.width, size.height);
    }
    masked = !!seen && !fading && cel !== "strike";
    for (const { x, y } of effects.blasts) if (visible(x, y, 64)) stamp(upload(scorch.canvas), x, y, 128, 128);
    if (tower) {
      tower.layer("wreckage");
      gl.useProgram(sprite);
    }
    if (!tower) cover.drawDebris(debris);
    for (const { x, y, size, angle } of effects.splats) {
      if (!visible(x, y, 2 * size)) continue;
      batch.set([x, y, 3.3 * size, 2 * size, 0, 0, 1, 1, Math.cos(angle), Math.sin(angle)], used);
      used += 10;
    }
    flush(stains);
    masked = !!seen && !fading;
  };
  const finish = (seen: Sight | null, time: number, effects: Effects) => {
    const impact = effects.impact?.cel === "silhouette" || effects.impact?.cel === "strike";
    silhouette(impact);
    if (wall) stamp(wall, width / 2, height / 2, width, height);
    props("partitions");
    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.useProgram(film);
    bind(0, stage.image);
    bind(1, glow);
    bind(2, fade);
    gl.uniform4f(offset, camera.x, camera.y, camera.width, camera.height);
    gl.uniform1i(fogged, Number(!!seen));
    gl.uniform1i(impactMode, Number(impact));
    gl.uniform1f(release, effects.impact?.cel === "release" ? effects.impact.strength : 0);
    gl.uniform1f(grayscale, effects.grayscale);
    gl.uniform1ui(tick, effects.reduced ? 0 : Math.floor(time * 24));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  return {
    begin, finish, paint, tracer, specks, cels, blasts, impactFrame, silhouette,
    mode: tower ? "WebGL2 3D" : "WebGL2 2D",
    get masked() { return masked; },
    strike: (x: number, y: number, impact: Impact) => stamp(strokes.get(impact.cel)!, x, y, 600, 336, impact.angle),
    ring: (x: number, y: number) => stamp(upload(marker.canvas), x, y, 48, 48),
    body: (canvas: HTMLCanvasElement, x: number, y: number, alpha: number) => stamp(upload(canvas), x, y, 96, 96, 0, alpha),
    furniture(black: boolean) {
      if (fading) {
        backdrop.use();
        masked = true;
        const { x, y, width, height } = camera;
        stamp(stage.image, x + width / 2, y + height / 2, width, height);
        [stage, backdrop] = [backdrop, stage];
      }
      masked = false;
      silhouette(black);
      props("furniture");
      over();
    },
  };
};

export const createWorld = (host: HTMLElement, world: World, scene: Scene) => {
  const canvas = document.createElement("canvas");
  canvas.className = "size-full";
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false });
  if (!gl) return;
  if (gl.getParameter(gl.MAX_TEXTURE_SIZE) < scene.cover.props.sheets[0].width) {
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return;
  }
  let models: Models | undefined;
  let loading = world.level === "twilight_tower" && new URLSearchParams(location.search).get("tower") === "3d";
  if (loading) {
    scene.art.json<Models>("tower.json").then((loaded) => {
      models = loaded;
      loading = false;
    });
  }

  let renderer: ReturnType<typeof prepare> | undefined;
  let stopped = false;
  const stop = () => {
    stopped = true;
    renderer = undefined;
    canvas.remove();
    gl.getExtension("WEBGL_lose_context")?.loseContext();
  };
  const start = (...args: Parameters<ReturnType<typeof prepare>["begin"]>) => {
    if (stopped || loading || !scene.room.glow || !scene.cover.ready || gl.isContextLost()) return;
    try {
      if (!renderer) {
        scene.cover.props.clearLightingCache();
        renderer = prepare(gl, world, scene, models);
        host.append(canvas);
      }
      renderer.begin(...args);
      return renderer;
    } catch (error) {
      console.warn("Arena WebGL unavailable", error);
      stop();
    }
  };
  canvas.addEventListener("webglcontextlost", event => {
    if (stopped) return;
    event.preventDefault();
    renderer = undefined;
    canvas.remove();
  });
  return {
    start, stop,
    get ready() { return stopped || !loading; },
  };
};
