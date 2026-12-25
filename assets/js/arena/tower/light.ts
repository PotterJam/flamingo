import { clip } from "../webgl";
import { city } from "./city";
import { surface } from "./mesh";

export const maxLights = 24;
export const batchSize = 64;

export const vertex = `
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec2 finish;
uniform vec4 placements[${batchSize}], camera;
uniform vec2 projection;
out vec3 p, n, paint;
out vec2 reflection;
flat out float material;
void main(){
  vec4 placement=placements[gl_InstanceID];
  vec2 r=placement.zw;
  mat2 turn=mat2(r.x,r.y,-r.y,r.x);
  p=vec3(placement.xy+turn*position.xy,position.z);
  reflection=placement.xy+turn*vec2(position.x,75.-8.*position.y);
  n=vec3(turn*normal.xy,normal.z);
  int rgb=int(finish.x);
  paint=vec3(rgb>>16,(rgb>>8)&255,rgb&255)/255.;
  material=finish.y;
  gl_Position=vec4((p.xy+projection*p.z-camera.xy)/camera.zw*2.-1.,-p.z/100.,1.);
}`;

export const shadow = `precision highp float;
in vec3 p;
out vec4 result;
void main(){result=vec4(p.z/64.);}`;

export const fragment = `precision highp float;
${clip}
uniform vec4 camera;
uniform bool debris;
uniform vec2 projection;
uniform float cityTime;
in vec3 p,n,paint;
in vec2 reflection;
flat in float material;
uniform sampler2D spill, heights, pools, shadows;
uniform vec2 slope;
uniform vec4 lamps[${maxLights}], colors[${maxLights}];
uniform int count, blasts;
out vec4 result;

float hash(vec2 p){
  vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}

${city}

vec3 surface(){
  vec2 q=p.xy;
  float grain=hash(floor(q*1.7))-.5;
  if(material==${surface.timber}.){
    q/=vec2(17.,148.);
    q.y+=hash(vec2(floor(q.x),0.));
    float wood=hash(floor(q));
    float seam=step(.045,fract(q.x))*step(.007,fract(q.y));
    float streak=hash(floor(q*vec2(22.,6.)));
    return paint*(.54+.25*seam+.25*wood+.08*streak+.11*grain);
  }
  if(material==${surface.tile}.){
    vec2 tile=q/38.;
    return paint*(.75+.09*hash(floor(tile))+.17*step(.022,min(fract(tile.x),fract(tile.y)))+.06*grain);
  }
  return paint*(1.+grain*(material<0.?.19:.055));
}

void main(){
  if(debris){
    if(visibility(p.xy+projection*p.z-camera.xy)<.5){result=vec4(0.);return;}
    if(projection.y!=0.){result=vec4(.026,.02,.075,.48);return;}
  }
  vec2 size=vec2(textureSize(spill,0));
  if(material==${surface.city}.){
    vec3 view=city(p.xy);
    if(p.z>0.){
      vec2 mirror=reflection/size;
      vec4 source=texture(pools,mirror);
      vec3 interior=texture(spill,mirror).rgb*.35+source.rgb*(.38+source.a*.68);
      view=view*vec3(.66,.79,.93)+interior+vec3(.02,.04,.09);
    }
    result=vec4(view,1.);
    return;
  }
  vec2 uv=p.xy/size;
  vec3 room=texture(spill,uv).rgb*3.;
  vec2 ray=(p.xy+slope*p.z)/size;
  float shade=0.;
  for(int i=0;i<4;i++){
    vec2 o=vec2(i&1,i>>1)-.5;
    shade+=.25*step(p.z+2.,texture(heights,ray+o*1.6/size).r*64.);
  }
  float contact=step(p.z+3.,texture(heights,uv-vec2(1.,2.)/size).g*64.);
  float facing=dot(n,normalize(vec3(-slope,1.)));
  float cel=.42+.58*step(.22,facing)+.29*step(.78,facing);
  vec3 base=surface();
  float prop=step(4.,p.z);
  vec3 col=base*vec3(.31,.36,.59)*cel*(1.+.55*prop);
  col+=room*(base+.1)*vec3(.68,.52,.44)*cel;
  float sky=max(room.b-room.r,0.);
  col+=vec3(.04,.36,.65)*sky*cel;
  col+=vec3(.16,.21,.28)*step(.84,facing);
  col*=mix(vec3(1.),vec3(.37,.39,.55),shade*(.45+.55*min(1.,sky*2.)));
  col*=1.-contact*.38;
  vec4 pool=texture(pools,uv);
  vec3 bounce=pool.rgb*2.;
  col+=bounce*(base*.52+.28)*(.64+.36*n.z);
  if(material==${surface.timber}.){
    float gloss=smoothstep(.26,.38,base.r);
    col+=gloss*(bounce*.14+vec3(.13,.32,.62)*sky*(1.-shade));
  }
  for(int i=0;i<count;i++){
    vec4 lamp=lamps[i];
    vec3 to=lamp.xyz-p;
    float power=max(0.,1.-length(to.xy)/lamp.w);
    if(power<=0.)continue;
    power*=visibility(p.xy-camera.xy);
    vec4 light=colors[i];
    float diffuse=max(.12,dot(n,normalize(to)));
    float reach=1.;
    if(i<blasts)reach=texture(shadows,uv)[i];
    else for(int j=1;j<=6;j++){
      float t=float(j)/7.;
      float z=texture(heights,uv+t*to.xy/size).g*64.;
      float blocker=smoothstep(30.,43.,length(to.xy)*(1.-t));
      reach=min(reach,1.-.84*blocker*smoothstep(0.,6.,z-p.z-to.z*t));
    }
    col+=light.rgb*light.a*power*power*(base*.52+.28)*(.45+.55*diffuse)*reach;
  }
  col-=.65*max(vec3(0.),col-.73);
  col=mix(col,paint,max(0.,material));
  col+=(1.-col)*bounce*pool.a*.42;
  result=vec4(col,1.);
  if(debris && material>.1 && material<1.)result*=.38;
}`;
