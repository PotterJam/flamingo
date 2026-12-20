import { linkProgram } from "./film";
import type { Position } from "./rules";
import type { World } from "./protocol";
import type { createFog } from "./fog";

export type Camera = Position & World["view"];
export type Sight = ReturnType<ReturnType<typeof createFog>["view"]> & { strength: number };

export const createDevice = (gl: WebGL2RenderingContext) => {
  const bind = (unit: number, image: WebGLTexture) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, image);
  };
  const limit = gl.getParameter(gl.MAX_TEXTURE_SIZE);
  let allocated = false;
  const checkTextures = () => {
    if (!allocated) return;
    allocated = false;
    if (gl.getError() !== gl.NO_ERROR) throw Error("Unable to load Arena textures");
  };
  const texture = (width: number, height: number, format: number = gl.RGBA8) => {
    if (width > limit || height > limit) throw Error(`Arena texture exceeds ${limit}px`);
    const image = gl.createTexture()!;
    bind(0, image);
    gl.texStorage2D(gl.TEXTURE_2D, 1, format, width, height);
    allocated = true;
    for (const key of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, key, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    return image;
  };
  const target = (width: number, height: number, format: number = gl.RGBA8) => {
    const image = texture(width, height, format);
    const buffer = gl.createFramebuffer();
    const use = () => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
      gl.viewport(0, 0, width, height);
    };
    use();
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, image, 0);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw Error("Incomplete Arena framebuffer");
    const dispose = () => {
      gl.deleteFramebuffer(buffer);
      gl.deleteTexture(image);
    };
    return { image, width, height, use, dispose };
  };
  const images = new WeakMap<HTMLCanvasElement, { image: WebGLTexture; revision: number }>();
  const patch = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
  const upload = (canvas: HTMLCanvasElement, revision = 0, regions?: DOMRect[]) => {
    const cached = images.get(canvas);
    if (cached?.revision === revision) return cached.image;
    const image = cached?.image ?? texture(canvas.width, canvas.height);
    bind(0, image);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    if (regions && cached) {
      for (const { x, y, width, height } of regions) {
        patch.canvas.width = width;
        patch.canvas.height = height;
        patch.drawImage(canvas, x, y, width, height, 0, 0, width, height);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, gl.RGBA, gl.UNSIGNED_BYTE, patch.canvas);
      }
    } else {
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    }
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    images.set(canvas, { image, revision });
    return image;
  };
  return { gl, bind, texture, target, upload, checkTextures };
};

export type Device = ReturnType<typeof createDevice>;

const pad = 72;
export const clip = `
uniform sampler2D sight;
uniform bool clipped;
float visibility(vec2 point){
  if(!clipped)return 1.;
  return texture(sight,(point+${pad}.)*2./vec2(textureSize(sight,0))).r;
}`;

export const createVisibility = ({ gl, bind, target }: Device) => {
  const sight = linkProgram(gl, `layout(location=0) in vec2 point;
    uniform vec4 camera;
    void main(){gl_Position=vec4((point-camera.xy)/camera.zw*2.-1.,0.,1.);}`, `precision highp float;
    out vec4 result;void main(){result=vec4(1.);}`);
  const camera = gl.getUniformLocation(sight, "camera");
  const mesh = gl.createVertexArray();
  gl.bindVertexArray(mesh);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(null);
  const blur = linkProgram(gl, `out vec2 uv;
    void main(){uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(uv*2.-1.,0.,1.);}`,
    `precision highp float;
    uniform sampler2D image;uniform vec2 axis;in vec2 uv;out vec4 result;
    void main(){
      vec2 p=uv+(1.-2.*uv)*abs(axis)*18.;
      float sum=0., weight=0.;
      for(int i=-18;i<=18;i++){
        float f=float(i),w=exp(-f*f/72.);
        sum+=texture(image,p+axis*f).r*w;
        weight+=w;
      }
      result=vec4(sum/weight);
    }`);
  const axis = gl.getUniformLocation(blur, "axis");
  let points = new Float32Array(0);
  let mask = target(1, 1), horizontal = target(1, 1), fade = target(1, 1);
  let last: { polygons: Position[][]; x: number; y: number; strength: number } | undefined;
  return ({ x, y, width, height }: Camera, seen: Sight | null) => {
    if (!seen) return { mask: mask.image, fade: fade.image };
    const { strength, origins, polygons } = seen;
    const w = width + pad * 2, h = height + pad * 2;
    if (mask.width !== w * 2 || mask.height !== h * 2) {
      mask.dispose();
      horizontal.dispose();
      fade.dispose();
      mask = target(w * 2, h * 2, gl.R8);
      horizontal = target(Math.ceil(width / 4), Math.ceil(h / 4), gl.R8);
      fade = target(horizontal.width, Math.ceil(height / 4));
      last = undefined;
    }
    if (last?.polygons === polygons && last.x === x && last.y === y && last.strength === strength)
      return { mask: mask.image, fade: fade.image };
    mask.use();
    gl.clearColor(1 - strength, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(sight);
    gl.uniform4f(camera, x - pad, y - pad, w, h);
    gl.bindVertexArray(mesh);
    if (last?.polygons !== polygons) {
      const size = polygons.reduce((n, p) => n + (p.length + 2) * 2, 0);
      if (points.length < size) points = new Float32Array(size * 2);
      let n = 0;
      const vertex = (p: Position) => {
        points[n++] = p.x;
        points[n++] = p.y;
      };
      polygons.forEach((polygon, i) => {
        if (!polygon.length) return;
        vertex(origins[i] ?? polygon[0]);
        polygon.forEach(vertex);
        vertex(polygon[0]);
      });
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, points, gl.STREAM_DRAW, 0, n);
    }
    let start = 0;
    for (const polygon of polygons) {
      if (!polygon.length) continue;
      gl.drawArrays(gl.TRIANGLE_FAN, start, polygon.length + 2);
      start += polygon.length + 2;
    }
    gl.bindVertexArray(null);
    gl.useProgram(blur);
    horizontal.use();
    bind(0, mask.image);
    gl.uniform2f(axis, 4 / w, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    fade.use();
    bind(0, horizontal.image);
    gl.uniform2f(axis, 0, 4 / h);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    last = { polygons, x, y, strength };
    return { mask: mask.image, fade: fade.image };
  };
};
