import { buildings } from "./cityBuildings";
import { streets } from "./cityStreets";

export const city = `
const vec2 block=vec2(80.,94.);

${buildings}
${streets}

vec3 city(vec2 point){
  vec2 offset=mat2(.978,-.208,.208,.978)*(point-vec2(1320.,780.));
  vec2 start=offset+vec2(36.,12.);
  vec2 ray=-offset*.095;
  vec2 direction=step(vec2(0.),ray);
  vec2 inv=(direction*2.-1.)/max(abs(ray),vec2(.001));
  vec2 id=floor(start/block);
  vec2 next=((id+direction)*block-start)*inv;

  for(int i=0;i<3;i++){
    float seed=hash(id);
    vec2 size=vec2(hash(id+23.),hash(id-7.));
    vec2 radius=block*.5-vec2(7.,6.)-size*vec2(14.,21.);
    vec2 local=start-(id+.5)*block-(seed-.5)*size*16.;
    vec2 centre=-local*inv, span=radius*abs(inv);
    vec2 near=centre-span, far=centre+span;
    float roof=.04+.91*seed;
    float depth=max(roof,max(near.x,near.y));
    if(depth<min(1.,min(far.x,far.y))){
      vec2 hit=local+ray*depth;
      vec3 ink=depth==roof?rooftop(hit,radius,seed):facade(hit,near.x>near.y,depth-roof,seed);
      return mix(ink,vec3(.105,.225,.46),.58*depth*depth);
    }
    if(min(next.x,next.y)>=1.)break;
    vec2 axis=next.x<next.y?vec2(1.,0.):vec2(0.,1.);
    id+=axis*sign(ray);
    next+=axis*abs(inv)*block;
  }
  return streets(start+ray);
}`;
