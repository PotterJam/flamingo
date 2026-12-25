import { linkProgram } from "../film";
import type { Lighting } from "../office";
import type { World } from "../protocol";
import { sight } from "../rules";
import type { Device } from "../webgl";
import type { Lamp } from "./mesh";

const vertex = `
uniform vec4 lamp;
uniform vec2 size;
out vec2 point;
void main(){
  vec2 corner=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;
  point=lamp.xy+corner*lamp.w;
  gl_Position=vec4(point/size*2.-1.,0.,1.);
}`;

const fragment = `precision highp float;
uniform sampler2D heights;
uniform vec4 lamp;
uniform vec3 power;
uniform vec2 size;
in vec2 point;
out vec4 result;
void main(){
  vec2 delta=lamp.xy-point;
  float distance=length(delta);
  if(distance>=lamp.w)discard;
  float z=texture(heights,point/size).g*64.;
  float reach=1.;
  for(int i=1;i<16;i++){
    float t=float(i)/16.;
    float top=texture(heights,(point+t*delta)/size).g*64.;
    float gap=top-mix(z,lamp.z,t);
    reach=min(reach,1.-.74*smoothstep(0.,4.+t*20.,gap));
  }
  float falloff=1.-distance/lamp.w;
  float incidence=max(0.,normalize(vec3(delta,max(.01,lamp.z-z))).z);
  float bloom=exp(-.0018*distance*distance);
  result=vec4(power*reach*falloff*falloff*(.48+.52*incidence),bloom);
}`;

const shade = `precision highp float;
uniform sampler2D heights;
uniform vec4 lamp;
uniform vec2 size;
in vec2 point;
out vec4 result;
void main(){
  vec2 delta=lamp.xy-point;
  float distance=length(delta);
  float z=texture(heights,point/size).g*64.;
  float reach=1.;
  for(int i=1;i<64;i++){
    float t=float(i)/64.;
    float top=texture(heights,(point+t*delta)/size).g*64.;
    float blocker=smoothstep(2.,5.,distance*(1.-t));
    reach=min(reach,1.-.84*blocker*smoothstep(0.,6.,top-mix(z,lamp.z,t)));
  }
  result=vec4(reach);
}`;

export const createBlastShadows = ({ gl, target, bind }: Device, world: World) => {
  const map = target(Math.ceil(world.width / 2), Math.ceil(world.height / 2));
  const program = linkProgram(gl, vertex, shade);
  const lamp = gl.getUniformLocation(program, "lamp");
  gl.useProgram(program);
  gl.uniform2f(gl.getUniformLocation(program, "size"), world.width, world.height);
  gl.uniform1i(gl.getUniformLocation(program, "heights"), 7);
  bind(10, map.image);

  return (lamps: Float32Array) => {
    if (!lamps.length) return;
    map.use();
    gl.useProgram(program);
    for (let i = 0; i < lamps.length; i += 4) {
      gl.colorMask(i === 0, i === 4, i === 8, i === 12);
      gl.uniform4fv(lamp, lamps, i, 4);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    gl.colorMask(true, true, true, true);
  };
};

export const createPools = ({ gl, target, bind }: Device, world: World) => {
  const map = target(Math.ceil(world.width / 2), Math.ceil(world.height / 2));
  const program = linkProgram(gl, vertex, fragment);
  const uniform = (name: string) => gl.getUniformLocation(program, name);
  const lamp = uniform("lamp"), power = uniform("power");
  gl.useProgram(program);
  gl.uniform2f(uniform("size"), world.width, world.height);
  gl.uniform1i(uniform("heights"), 7);

  return (lamps: Lamp[]) => {
    map.use();
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(program);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    for (const { at, radius, color: [r, g, b], power: intensity } of lamps) {
      gl.uniform4f(lamp, ...at, radius);
      gl.uniform3f(power, r * intensity / 2, g * intensity / 2, b * intensity / 2);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    gl.disable(gl.BLEND);
    bind(8, map.image);
  };
};

export const characterLight = (room: Lighting, lamps: Lamp[], walls: Pick<World, "pieces">) => ({
  ...room,
  at(x: number, y: number) {
    const light = room.at(x, y);
    for (const { at, radius, power } of lamps) {
      const dx = at[0] - x, dy = at[1] - y;
      const distance = Math.hypot(dx, dy);
      const strength = power * (1 - distance / radius);
      if (strength <= light.strength || sight({ x, y }, dx, dy, walls) < 1) continue;

      const length = Math.max(24, distance);
      light.x = dx / length;
      light.y = dy / length;
      light.elevation = at[2] / length;
      light.strength = strength;
      light.level = Math.min(1, .312 + strength);
    }
    return light;
  },
});
