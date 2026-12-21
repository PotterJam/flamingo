export const streets = `
vec3 streets(vec2 q){
  vec2 street=mod(q+block*.5,block)-block*.5;
  bool north=abs(street.x)<abs(street.y);
  float lane=north?street.x:street.y;
  float along=north?q.y:q.x;
  float d=abs(lane);
  float road=north?round(q.x/block.x):round(q.y/block.y);
  float avenue=north&&mod(road,3.)==0.?1.:.36;
  vec3 haze=vec3(.075,.153,.325);
  haze+=vec3(.085,.29,.46)*avenue*exp(-d*d*.018);
  if(d>8.){
    float shop=hash(floor(q/4.));
    vec2 bulb=mod(q,4.)-2.;
    return haze+vec3(.58,.43,.22)*smoothstep(.84,1.,shop)*exp(-dot(bulb,bulb)*.62);
  }

  float lamp=mod(along,15.)-7.5;
  haze+=vec3(.39,.71,.95)*avenue*exp(-.46*((d-5.)*(d-5.)+lamp*lamp));
  float travel=along*sign(lane)-cityTime*(9.+avenue*6.);
  float car=mod(travel,14.)-7.;
  float traffic=hash(vec2(floor(travel/14.),road+sign(lane)*avenue));
  vec3 beam=lane>0.?vec3(.78,1.,1.):vec3(1.,.22,.14);
  return haze+beam*step(.28,traffic)*exp(-.32*car*car-1.3*(d-2.4)*(d-2.4));
}`;
