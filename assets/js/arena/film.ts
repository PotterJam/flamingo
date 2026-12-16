import type { Position } from "./rules";
import type { World } from "./protocol";
import { FOG_BRIGHTNESS, FOG_CONTRAST } from "./fogMask";

export function createFilm(width: number, height: number) {
  const canvas = Object.assign(document.createElement("canvas"), { width, height });
  const gl = canvas.getContext("webgl2", { antialias: false, alpha: false });
  if (!gl) return null;
  const stop = () => gl.getExtension("WEBGL_lose_context")?.loseContext();
  try {
    const apply = prepareFilm(gl, canvas);
    return { apply, stop };
  } catch (error) {
    stop();
    console.warn("Arena film unavailable", error);
    return null;
  }
}

export function linkProgram(gl: WebGL2RenderingContext, vertex: string, fragment: string) {
  const program = gl.createProgram();
  if (!program) throw Error("Cannot create film program");
  const shader = (type: number, src: string) => {
    const s = gl.createShader(type);
    if (!s) throw Error("Cannot create film shader");
    gl.shaderSource(s, "#version 300 es\n" + src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s)!);
    gl.attachShader(program, s);
    gl.deleteShader(s);
  };
  shader(gl.VERTEX_SHADER, vertex);
  shader(gl.FRAGMENT_SHADER, fragment);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program)!);
  return program;
}

export function filmProgram(gl: WebGL2RenderingContext) {
  return linkProgram(
    gl,
    `out vec2 uv; void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);uv=vec2(p.x,1.-p.y);gl_Position=vec4(p*2.-1.,0.,1.);}`,
    `precision highp float;
 precision highp int;
 in vec2 uv;out vec4 result;uniform sampler2D scene,lights,visibility;
 uniform bool fogged,impact;
 uniform float release, grayscale;
 const vec3 weights=vec3(.2126,.7152,.0722);
 uniform uint tick;
 uniform vec4 camera;
 const vec2 grain=vec2(1.2,.85);
 float noise(uvec2 cell){
   uint n=cell.x+cell.y*1024u+tick*0x9e3779b9u;
   n=(n^(n>>16u))*0x7feb352du;
   n=(n^(n>>15u))*0x846ca68bu;
   return float(n^(n>>16u))/4294967296.-.5;
 }
 float emulsion(vec2 p){
   uvec2 cell=uvec2(p);
   vec2 f=fract(p);
   float a=mix(noise(cell),noise(cell+uvec2(1,0)),f.x);
   float b=mix(noise(cell+uvec2(0,1)),noise(cell+uvec2(1,1)),f.x);
   vec2 variance=f*f+(1.-f)*(1.-f);
   return mix(a,b,f.y)*inversesqrt(variance.x*variance.y);
 }
 vec3 sampleScene(vec2 pos){
   return texture(scene,pos).rgb;
 }
 void main(){
 vec2 px=1./vec2(textureSize(scene,0));
 vec2 d=uv-.5;
 vec3 centre=sampleScene(uv);
 if(impact){
   result=vec4(mix(centre,vec3(dot(centre,weights)),grayscale),1.);
   return;
 }
 vec3 neighbours=(sampleScene(uv+px)+sampleScene(uv-px)
                 +sampleScene(uv+vec2(px.x,-px.y))+sampleScene(uv+vec2(-px.x,px.y)))*.25;
 vec3 col=centre+clamp((centre-neighbours)*.40,-.045,.045);

 vec2 drift=px*d*.18;
 col.r+=(sampleScene(uv+drift).r-centre.r)*.8;
 col.b+=(sampleScene(uv-drift).b-centre.b)*.8;

 vec2 lightUV=(camera.xy+uv*camera.zw)/(2.*vec2(textureSize(lights,0)));
 float seen=fogged?texture(visibility,uv).a:1.;
 vec3 m=texture(lights,lightUV).rgb*seen;
 bool cold=m.b>m.r;
 vec3 tint=cold?vec3(.17,.67,1.):vec3(1.,.56,.17);
 vec3 fringe=cold?vec3(.055,.45,1.):vec3(1.,.17,.055);
 float bloom=mix(.25,1.,smoothstep(.08,.48,dot(col,weights)))*.19;
 col+=(1.-col)*(tint*max(m.r,m.b)*bloom*1.9+fringe*m.g*.32*2.)*(1.-min(m.r,m.b));
 col*=1.-.29*dot(d,d)*1.6;

 float luma=clamp(dot(col,weights),0.,1.);
 float grey=mix(.5,luma*${FOG_BRIGHTNESS},${FOG_CONTRAST});
 col=mix(vec3(grey),col,seen);
 luma=mix(grey,luma,seen);
 float response=mix(1.,4.*luma*(1.-luma),grain.y);
 col+=.08*.29*response*emulsion((gl_FragCoord.xy-.5)/grain.x);
 col=clamp(col,0.,1.);
 vec3 flash=clamp(1.55*mix(vec3(dot(col,weights)),col,.8),0.,1.);
 col=mix(col,flash,release);
 result=vec4(mix(col,vec3(dot(col,weights)),grayscale),1.);}`,
  );
}

function prepareFilm(gl: WebGL2RenderingContext, canvas: HTMLCanvasElement) {
  const program = filmProgram(gl);
  gl.useProgram(program);
  for (const [i, key] of ["scene", "lights", "visibility"].entries()) {
    gl.activeTexture(gl.TEXTURE0 + i);
    const texture = gl.createTexture();
    if (!texture) throw Error("Cannot create film texture");
    gl.bindTexture(gl.TEXTURE_2D, texture);
    for (let k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
    for (let k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    gl.uniform1i(gl.getUniformLocation(program, key), i);
  }
  const tick = gl.getUniformLocation(program, "tick");
  const offset = gl.getUniformLocation(program, "camera");
  const fogged = gl.getUniformLocation(program, "fogged");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let uploaded = false;
  return (
    c: CanvasRenderingContext2D,
    glow: HTMLCanvasElement,
    camera: Position & World["view"],
    time: number,
    fade: HTMLCanvasElement | null,
  ) => {
    if (gl.isContextLost()) return;
    if (canvas.width !== c.canvas.width || canvas.height !== c.canvas.height) {
      canvas.width = c.canvas.width;
      canvas.height = c.canvas.height;
      gl.viewport(0, 0, canvas.width, canvas.height);
    }
    if (!uploaded) {
      gl.activeTexture(gl.TEXTURE1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, glow);
      uploaded = true;
    }
    gl.uniform1i(fogged, fade ? 1 : 0);
    if (fade) {
      gl.activeTexture(gl.TEXTURE2);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, fade);
    }
    gl.activeTexture(gl.TEXTURE0);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c.canvas);
    gl.uniform4f(offset, camera.x, camera.y, camera.width, camera.height);
    gl.uniform1ui(tick, reducedMotion.matches ? 0 : Math.floor(time * 24));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    c.drawImage(canvas, 0, 0);
    return true;
  };
}
