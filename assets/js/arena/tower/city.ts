export const city = `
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
}`;
