import { clip } from "../webgl";

export const vertex = `
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec2 finish;
uniform vec4 placement, camera;
uniform vec2 projection;
out vec3 p, n, paint;
flat out float material;
void main(){
  vec2 r=placement.zw;
  mat2 turn=mat2(r.x,r.y,-r.y,r.x);
  p=vec3(placement.xy+turn*position.xy,position.z);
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
uniform int flashes;
in vec3 p,n,paint;
flat in float material;
uniform sampler2D spill, heights;
uniform vec2 slope;
uniform vec4 lamps[24];
uniform int count;
out vec4 result;

float hash(vec2 p){
  vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}

vec3 city(vec2 point){
  vec2 q=mat2(.988,.154,-.154,.988)*point*1.45;
  vec2 block=vec2(107.,148.);
  vec2 id=floor(q/block), street=mod(q,block);
  float h=hash(id);
  vec2 edge=min(street,block-street);
  float d=min(edge.x,edge.y);
  vec3 haze=vec3(.05,.105,.24)+vec3(.04,.06,.12)*h;
  if(d<7.+h*6.){
    float lane=edge.x<edge.y?q.y:q.x;
    float car=step(.6,hash(vec2(floor(lane/4.),floor(d/2.))))*step(2.,d)*step(d,4.);
    return haze+vec3(.08,.24,.38)*exp(-.047*d*d)+car*vec3(.42,.52,.49);
  }
  vec2 pane=vec2(4.+2.*h,5.);
  vec2 f=abs(fract(q/pane)-.5);
  float lit=step(.66,hash(floor(q/pane)));
  vec3 gold=mix(vec3(.38,.76,1.),vec3(1.,.76,.34),step(.26,h));
  float lights=lit*smoothstep(.01,.23,.39-max(f.x,f.y));
  vec2 beacon=street-vec2(16.,18.);
  float roof=step(35.,street.y)*step(street.y,66.+h*50.);
  float rim=step(abs(d-14.),1.);
  return haze*(.64+.35*roof+rim)+gold*lights*(1.-roof*.83)+vec3(1.,.04,.12)*exp(-dot(beacon,beacon)*.04);
}

vec3 surface(){
  vec2 q=p.xy;
  float grain=hash(floor(q*1.7))-.5;
  if(material==-1.){
    q/=vec2(17.,148.);
    q.y+=hash(vec2(floor(q.x),0.));
    float wood=hash(floor(q));
    float seam=step(.045,fract(q.x))*step(.007,fract(q.y));
    float streak=hash(floor(q*vec2(22.,6.)));
    return paint*(.54+.25*seam+.25*wood+.08*streak+.11*grain);
  }
  if(material==-2.){
    vec2 tile=q/38.;
    return paint*(.75+.09*hash(floor(tile))+.17*step(.022,min(fract(tile.x),fract(tile.y)))+.06*grain);
  }
  return paint*(1.+grain*(material<0.?.19:.055));
}

void main(){
  if(material==-4.){result=vec4(city(p.xy),1.);return;}
  vec2 size=vec2(textureSize(spill,0));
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
  float phase=dot(p.xy,vec2(.041,.031))+.4;
  float stripe=sin(phase);
  vec3 neon=mix(vec3(.03,.68,1.),vec3(.98,.19,.51),smoothstep(.72,1.,sin(phase*.32)));
  col+=neon*sky*(.12+1.15*smoothstep(.76,1.,abs(stripe)))*(.86+.14*hash(floor(p.xy)));
  col+=vec3(.16,.21,.28)*step(.84,facing);
  col*=mix(vec3(1.),vec3(.37,.39,.55),shade);
  col*=1.-contact*.38;
  for(int i=0;i<count;i++){
    vec4 lamp=lamps[i];
    vec3 to=vec3(lamp.xy,52.)-p;
    float power=max(0.,1.-length(to.xy)/abs(lamp.z));
    if(power<=0.)continue;
    if(i<flashes)power*=visibility(lamp.xy-camera.xy)*visibility(p.xy-camera.xy);
    vec3 light=lamp.z<0.?vec3(.19,1.,.68):vec3(1.,.55,.21);
    float diffuse=max(.12,dot(n,normalize(to)));
    float reach=1.;
    for(int j=1;j<=6;j++){
      float t=float(j)/7.;
      float z=texture(heights,uv+t*to.xy/size).g*64.;
      float blocker=smoothstep(30.,43.,length(to.xy)*(1.-t));
      reach=min(reach,1.-.84*blocker*smoothstep(0.,6.,z-p.z-to.z*t));
    }
    col+=light*lamp.w*power*power*(base*.52+.28)*(.45+.55*diffuse)*reach;
  }
  col-=.65*max(vec3(0.),col-.73);
  result=vec4(mix(col,paint,max(0.,material)),1.);
}`;
