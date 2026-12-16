import { modelPalette, type prepareModels } from "../../../assets/js/arena/blender";
import { drawCharacter } from "../../../assets/js/arena/characters";
import { linkProgram } from "../../../assets/js/arena/film";
import { layer } from "../../../assets/js/arena/office";
import type { Player, World } from "../../../assets/js/arena/protocol";
import type { Scene } from "../../../assets/js/arena/scene";
import { animals } from "../../../assets/js/arena/stride";

const vertex = `
uniform vec4 pose;
uniform vec2 view;
out vec2 local, screen;
void main(){
  local=(vec2(gl_VertexID&1,gl_VertexID>>1)-.5)*96.;
  screen=(pose.xy+mat2(pose.z,pose.w,-pose.w,pose.z)*local)/view;
  gl_Position=vec4(screen*2.-1.,0.,1.);
}`;

const fragment = `precision highp float;
precision highp int;
uniform sampler2D sheet, palette, limbs, sight, held, spill;
uniform vec4 light;
uniform vec3 paint;
uniform vec2 position;
uniform int stepIndex, frame, species, count, heads;
uniform bool clipped;
in vec2 local,screen;
out vec4 result;

int code(ivec2 p){
  if(any(lessThan(p,ivec2(0)))||any(greaterThanEqual(p,ivec2(288))))return 0;
  return int(round(texelFetch(sheet,p+288*ivec2(frame%6,frame/6),0).b*255.));
}
vec4 shade(ivec2 p){
  int id=code(p);
  if(id==0)return vec4(0.);
  vec2 n=texelFetch(sheet,p+288*ivec2(frame%6,frame/6),0).rg*2.-1.;
  float z=sqrt(max(0.,1.-dot(n,n)));
  float side=dot(n,light.xy), d=side+z*light.z, len=length(light.xyz);
  float cut=(paint.x+(.5-light.w)*.18)*len, glint=paint.y*len;
  int m=id%count, brim=count-4;
  int caster=code(p+ivec2(round(light.xy*6.*paint.z/light.z)))%count;
  bool receiver=species==0?m<5:(heads&(1<<m))==0;
  int band=d<cut?0:1;
  if(m>=brim)band=d<.29*len?0:d>.935*len?2:1;
  else if(caster>=brim)band=0;
  else if(m>=brim-2){if(d>.96*len)band=2;}
  else if(receiver&&(heads&(1<<caster))!=0)band=0;
  else if(species==0){
    int adjacent=code(p+ivec2(round(light.xy*6.)))%count;
    bool rim=(adjacent==0||(m==5&&adjacent!=5&&adjacent!=11))&&side>0.;
    if(rim||(m==5&&d>cut&&d<cut+6./127.5&&z>108./127.5)||(m!=1&&d>glint))band=2;
  }else if(species==2&&(m<=9||m==14)&&side>.82&&z<.4)band=3;
  else if(species==5&&(m<=6||(m>=8&&m<=10)||m==12||m==15)&&side>.73)band=2;
  else if(species==8){if(((m<=8||m==10)&&side>.764&&z<.625)||(m==4&&side>.53))band=2;}
  else if(d>glint)band=2;
  vec4 col=texelFetch(palette,ivec2(band,id),0);
  return vec4(col.rgb*col.a,col.a);
}
vec4 sprite(vec2 p){
  vec4 base=texture(limbs,(vec2(stepIndex,species)+p/96.+.5)/vec2(8.,10.));
  vec2 uv=(p-vec2(0.,29.5))/vec2(9.5,23.)+.5;
  vec4 item=texture(held,clamp(uv,0.,1.));
  if(any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.))))item=vec4(0.);
  vec2 q=(p+24.)*6.;
  vec4 body=.25*(shade(ivec2(floor(q+vec2(-1.,-1.))))+shade(ivec2(floor(q+vec2(1.,-1.))))
                +shade(ivec2(floor(q+vec2(-1.,1.))))+shade(ivec2(floor(q+vec2(1.,1.)))));
  return item+(1.-item.a)*(body+(1.-body.a)*base);
}
void main(){
  if(clipped&&texture(sight,screen).a<.5)discard;
  vec4 col=sprite(local);
  vec4 wash=texture(spill,position+screen*vec2(1056.,594.)/vec2(textureSize(spill,0)));
  col.rgb=mix(col.rgb,col.a*vec3(.094,.11,.306),.11*(1.-light.w));
  col.rgb=col.rgb*(1.-.74*wash.a)+.74*col.a*wash.rgb;
  float shadow=sprite(local+light.xy*2.7/light.z).a*(.48+.35*light.w);
  result=col+(1.-col.a)*shadow*vec4(.067,.047,.153,1.);
}`;

export const createCels = (
  gl: WebGL2RenderingContext,
  texture: (w: number, h: number) => WebGLTexture,
  upload: (source: HTMLCanvasElement) => WebGLTexture,
  bind: (unit: number, image: WebGLTexture) => void,
  scene: Scene, world: World, players: Player[], models: ReturnType<typeof prepareModels>,
) => {
  const program = linkProgram(gl, vertex, fragment);
  gl.useProgram(program);
  const uniform = (name: string) => gl.getUniformLocation(program, name);
  ["sheet", "palette", "limbs", "sight", "held", "spill"].forEach((name, i) => gl.uniform1i(uniform(name), i));
  gl.uniform2f(uniform("view"), world.view.width, world.view.height);
  const pose = uniform("pose"), position = uniform("position"), light = uniform("light");
  const stepIndex = uniform("stepIndex"), frame = uniform("frame"), species = uniform("species");
  const paint = uniform("paint"), count = uniform("count"), heads = uniform("heads"), clipped = uniform("clipped");
  const limbs = layer(8 * 192, animals.length * 192);
  const scratch = layer(192, 192);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const sheets = animals.map((animal, index) => {
    const { sheet } = models(animal)!;
    const data = texture(sheet.width, 576);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, sheet.width, 576, gl.RGBA, gl.UNSIGNED_BYTE, sheet.data);
    const { palette, colours, head, paint } = modelPalette(animal, true);
    const lut = texture(4, palette.length);
    const bytes = new Uint8Array(new Uint32Array(palette.flat()).buffer);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 4, palette.length, gl.RGBA, gl.UNSIGNED_BYTE, bytes);
    const player = { ...players[index], aim: Math.PI / 2 };
    const motion = { x: player.x, y: player.y, time: 0, angle: player.aim };
    for (let step = 0; step < 8; step++) {
      player.y += 12;
      drawCharacter(scratch, player, player.aim, step / 12, world, scene.room.lighting, motion, step, ctx => {
        limbs.drawImage(ctx.canvas, step * 192, index * 192, 192, 192);
      });
      motion.time = step / 12;
    }
    return { data, lut, paint, count: colours.length, heads: head.reduce((bits, flag, i) => bits | (Number(flag) << i), 0) };
  });
  const feet = upload(limbs.canvas);
  const held = upload(scene.held.pistol()!.lit(scratch, scene.room.lighting.at(players[0].x, players[0].y)));
  const spill = upload(scene.room.lighting.spill);
  bind(4, held);
  bind(5, spill);
  return (p: Player, x: number, y: number, step: number, clip: boolean) => {
    const i = animals.indexOf(p.animal);
    const model = sheets[i];
    const c = Math.cos(p.aim - Math.PI / 2), s = Math.sin(p.aim - Math.PI / 2);
    const l = scene.room.lighting.at(p.x, p.y);
    gl.useProgram(program);
    bind(0, model.data);
    bind(1, model.lut);
    bind(2, feet);
    gl.uniform4f(pose, x, y, c, s);
    gl.uniform2f(position, (p.x - x) / world.width, (p.y - y) / world.height);
    gl.uniform4f(light, l.x * c + l.y * s, l.y * c - l.x * s, l.elevation, l.level);
    gl.uniform3f(paint, model.paint.cut, model.paint.glint, model.paint.reach);
    gl.uniform1i(heads, model.heads);
    gl.uniform1i(count, model.count);
    gl.uniform1i(species, i);
    gl.uniform1i(stepIndex, step);
    gl.uniform1i(frame, reduced ? 0 : step + 1);
    gl.uniform1i(clipped, Number(clip));
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
};
