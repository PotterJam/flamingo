import { modelPalette } from "./blender";
import { celWidth } from "./choreography";
import { localLight } from "./cel";
import { drawCharacter, type Motion } from "./characters";
import { equipmentPalette, type Equipment } from "./equipment";
import { linkProgram } from "./film";
import type { Lighting } from "./office";
import type { Player, World } from "./protocol";
import { reliefShader } from "./relief";
import { animals } from "./stride";
import { clip, type Camera, type Device } from "./webgl";

const vertex = `
uniform vec4 camera;
uniform vec2 centre;
out vec2 local, point;
void main(){
  local=(vec2(gl_VertexID&1,gl_VertexID>>1)-.5)*112.;
  point=centre+local-camera.xy;
  gl_Position=vec4(point/camera.zw*2.-1.,0.,1.);
}`;

const fragment = `precision highp float;
precision highp int;
${clip}
uniform sampler2D sheet, palette, limbs, held, metal, spill, stride;
uniform mat3 bodyPose, grip, stridePose;
uniform vec4 light, itemRect;
uniform vec3 paint;
uniform vec2 centre, itemLight, shadow, strideLight;
uniform float scale;
uniform int species, count, heads, brim;
uniform bool striding, relief;
in vec2 local, point;
out vec4 result;

vec3 surface(sampler2D cel, ivec2 p){
  if(any(lessThan(p,ivec2(0)))||any(greaterThanEqual(p,ivec2(288))))return vec3(0.);
  return texelFetch(cel,p,0).rgb;
}
int material(sampler2D cel, ivec2 p){return int(round(surface(cel,p).b*255.))%count;}
${reliefShader}
float depth(vec2 n){return round(127.5*sqrt(max(0.,1.-dot(n,n))))/127.5;}
vec4 colour(sampler2D lut,int id,int band){
  vec4 c=texelFetch(lut,ivec2(band,id),0);
  return vec4(c.rgb*c.a,c.a);
}
vec4 shade(sampler2D cel, ivec2 p, vec4 light, float scale, bool lit){
  vec3 data=surface(cel,p);
  int id=int(round(data.b*255.));
  if(id==0||id>=count*10)return vec4(0.);
  if(!lit)return colour(palette,id,1);
  vec2 n=data.rg*2.-1.;
  if(relief)return colour(palette,id,reliefBand(cel,p,id%count,vec3(n,depth(n)),light,scale));
  float z=depth(n), side=dot(n,light.xy), d=side+z*light.z, len=length(light.xyz);
  float cut=(paint.x+(.5-light.w)*.18)*len, glint=paint.y*len;
  int m=id%count;
  int caster=material(cel,p+ivec2(round(light.xy*scale*paint.z/light.z)));
  bool receiver=(heads&(1<<m))==0;
  int band=d<cut?0:1;
  if(m>=brim)band=d<.29*len?0:d>.935*len?2:1;
  else if(caster>=brim)band=0;
  else if(m>=brim-2){if(d>.96*len)band=2;}
  else if(receiver&&(heads&(1<<caster))!=0)band=0;
  else if(species==${animals.indexOf("axolotl")}&&(m<=9||m==14)&&side>.82&&z<.4)band=3;
  else if(species==${animals.indexOf("bunny")}&&(m<=6||(m>=8&&m<=10)||m==12||m==15)&&side>.73)band=2;
  else if(species==${animals.indexOf("bear")}){
    if(((m<=8||m==10)&&side>.764&&z<.625)||(m==4&&side>.53))band=2;
  }else if(d>glint)band=2;
  return colour(palette,id,band);
}
vec4 equipment(vec2 uv){
  if(any(lessThan(uv,vec2(0.)))||any(greaterThanEqual(uv,vec2(1.))))return vec4(0.);
  vec3 data=texelFetch(held,ivec2(uv*vec2(textureSize(held,0))),0).rgb;
  vec2 n=data.rg*2.-1.;
  float d=dot(vec3(n,depth(n)),normalize(vec3(itemLight,light.z)));
  return colour(metal,int(round(data.b*255.)),d<.28+(.5-light.w)*.18?0:d>.93?2:1);
}
vec4 sprite(vec2 p, float spread, bool lit){
  vec2 footUV=p*2./vec2(textureSize(limbs,0))+.5;
  vec4 base=texture(limbs,footUV);
  if(any(greaterThan(abs(footUV-.5),vec2(.5))))base=vec4(0.);
  vec2 uv=((grip*vec3(p,1.)).xy-itemRect.xy)/itemRect.zw;
  vec2 q=(bodyPose*vec3(p,1.)).xy*scale+144.;
  vec2 r=(stridePose*vec3(p,1.)).xy*4.5+144.;
  vec4 body=vec4(0.), item=vec4(0.), legs=vec4(0.);
  for(int i=0;i<4;i++){
    vec2 offset=vec2(i&1,i>>1)*2.-1.;
    body+=.25*shade(sheet,ivec2(floor(q+spread*offset*scale/6.)),light,scale,lit);
    if(striding)legs+=.25*shade(stride,ivec2(floor(r+spread*offset*.75)),vec4(strideLight,light.zw),4.5,lit);
    item+=.25*equipment(uv+spread*offset*.16/itemRect.zw);
  }
  base+=(1.-base.a)*legs;
  return item+(1.-item.a)*(body+(1.-body.a)*base);
}
void main(){
  vec4 col=sprite(local,1.,true);
  vec4 wash=texture(spill,(centre+local)/vec2(textureSize(spill,0)));
  col.rgb=mix(col.rgb,col.a*vec3(.094,.11,.306),.11*(1.-light.w));
  col.rgb=col.rgb*(1.-.74*wash.a)+.74*col.a*wash.rgb;
  float a=sprite(local+shadow,2.,false).a*(.48+.35*light.w);
  result=(col+(1.-col.a)*a*vec4(.067,.047,.153,1.))*visibility(point);
}`;

export const createCels = ({ gl, texture, bind }: Device, world: World, lighting: Lighting, tower: boolean) => {
  const program = linkProgram(gl, vertex, fragment);
  gl.useProgram(program);
  const uniform = (name: string) => gl.getUniformLocation(program, name);
  ["sheet", "palette", "limbs", "sight", "held", "metal", "spill"].forEach((name, i) => gl.uniform1i(uniform(name), i));
  gl.uniform1i(uniform("stride"), 9);
  const camera = uniform("camera"), centre = uniform("centre"), light = uniform("light"), shadow = uniform("shadow");
  const bodyPose = uniform("bodyPose"), grip = uniform("grip"), itemRect = uniform("itemRect"), itemLight = uniform("itemLight");
  const scale = uniform("scale"), species = uniform("species"), brim = uniform("brim"), clipped = uniform("clipped");
  const striding = uniform("striding"), stridePose = uniform("stridePose"), strideLight = uniform("strideLight");
  const relief = uniform("relief"), paint = uniform("paint"), count = uniform("count"), heads = uniform("heads");
  const packed = (width: number, height: number, data: Uint8Array | Uint8ClampedArray) => {
    const image = texture(width, height);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, data);
    return image;
  };
  const lut = (colours: number[][]) => packed(4, colours.length, new Uint8Array(new Uint32Array(colours.flat()).buffer));
  const metal = lut(equipmentPalette);
  const models = new Map<string, ReturnType<typeof prepare>>();
  const prepare = (animal: string, sheet: ImageData) => {
    const { palette, colours, head, paint, brim } = modelPalette(animal, world.level);
    const frames: WebGLTexture[] = [];
    const size = 288;
    const columns = sheet.width / size;
    const surface = (index: number) => {
      if (frames[index]) return frames[index];
      const start = size * (index % columns + Math.floor(index / columns) * sheet.width);
      gl.pixelStorei(gl.UNPACK_ROW_LENGTH, sheet.width);
      frames[index] = packed(size, size, sheet.data.subarray(start * 4));
      gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0);
      return frames[index];
    };
    return {
      surface, lut: lut(palette), paint, brim,
      count: colours.length, heads: head.reduce((bits, flag, i) => bits | (Number(flag) << i), 0),
    };
  };
  const items = new Map<Equipment, WebGLTexture>();
  const limbLayer = (size: number) => {
    const limbs = Object.assign(document.createElement("canvas"), { width: size, height: size }).getContext("2d", { willReadFrequently: true })!;
    limbs.translate(size / 2 - 96, size / 2 - 96);
    limbs.scale(2, 2);
    return { limbs, feet: texture(size, size) };
  };
  const short = limbLayer(128), long = limbLayer(192), empty = packed(1, 1, new Uint8Array(4));
  const pose = (limbs: CanvasRenderingContext2D, location: WebGLUniformLocation | null) => {
    const middle = limbs.canvas.width / 2;
    const m = limbs.getTransform().inverse().translate(middle, middle).scale(2);
    gl.uniformMatrix3fv(location, false, [m.a, m.b, 0, m.c, m.d, 0, m.e, m.f, 1]);
  };
  return (view: Camera, clip: boolean, p: Player, angle: number, time: number, motion: Motion, step: number, sheet: ImageData, held: Equipment) => {
    let model = models.get(p.animal);
    if (!model) {
      model = prepare(p.animal, sheet);
      models.set(p.animal, model);
    }
    let item = items.get(held);
    if (!item) {
      item = packed(held.image.width, held.image.height, held.image.data);
      items.set(held, item);
    }
    gl.useProgram(program);
    bind(1, model.lut);
    bind(4, item);
    bind(5, metal);
    gl.uniform4f(camera, view.x, view.y, view.width, view.height);
    gl.uniform2f(centre, p.x, p.y);
    if (!model.paint.relief) gl.uniform3f(paint, model.paint.cut, model.paint.glint, model.paint.reach);
    gl.uniform1i(heads, model.heads);
    gl.uniform1i(count, model.count);
    gl.uniform1i(brim, model.brim);
    gl.uniform1i(relief, Number(!!model.paint.relief));
    gl.uniform1i(species, animals.indexOf(p.animal));
    gl.uniform1i(clipped, Number(clip));
    if (p.weapon === "shotgun") gl.uniform4f(itemRect, -7, 10, 14, 32);
    else gl.uniform4f(itemRect, -4.75, 13, 9.5, 23);
    const { limbs, feet } = ["flamingo", "axolotl", "cat", "dog"].includes(p.animal) ? long : short;
    gl.uniform1i(striding, 0);
    drawCharacter(limbs, p, angle, time, world, lighting, motion, step, (ctx, l, index) => {
      const width = celWidth(p.animal, index);
      const { x, y } = localLight(ctx, l);

      if (width === 64) {
        bind(9, model.surface(index));
        pose(ctx, stridePose);
        gl.uniform2f(strideLight, x, y);
        gl.uniform1i(striding, 1);
        return;
      }

      bind(0, model.surface(index));
      pose(ctx, bodyPose);
      gl.uniform4f(light, x, y, l.elevation, l.level);
      gl.uniform1f(scale, 288 / width);
      const reach = (p.stun ? 1 : tower ? 12 : 2.7) / l.elevation;
      gl.uniform2f(shadow, l.x * reach, l.y * reach);
    }, held, () => {
      pose(limbs, grip);
      const { x, y } = localLight(limbs, lighting.at(p.x, p.y));
      gl.uniform2f(itemLight, x, y);
      if (p.stun) bind(2, empty);
      else {
        bind(2, feet);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, limbs.canvas);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      }
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    });
  };
};
