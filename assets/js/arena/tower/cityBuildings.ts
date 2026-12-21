export const buildings = `
vec3 rooftop(vec2 hit,vec2 radius,float seed){
  vec2 inset=radius-abs(hit);
  float edge=min(inset.x,inset.y);
  vec3 roof=vec3(.052,.073,.16)+seed*vec3(.045,.09,.15);
  roof+=vec3(.055,.115,.18)*max(0.,1.-edge*.12);
  if(edge<2.)roof*=edge<.9?1.52:.38;

  vec2 q=fract(seed*7.)<.5?hit:hit.yx;
  if(seed<.14&&radius.x>30.){
    float ring=length(hit);
    vec2 h=abs(hit);
    if(ring<15.)roof*=1.5;
    if(abs(ring-14.)<.8||(h.x<6.&&h.y<8.&&(h.x>3.5||h.y<1.2)))roof+=vec3(.36,.38,.37);
  }else if(fract(seed*5.)<.5){
    vec2 plant=q+vec2(6.,4.);
    vec2 box=abs(plant)-vec2(6.,9.);
    float rim=max(box.x,box.y);
    if(rim<0.){
      roof*=rim> -1.?2.:1.3;
      float fan=length(vec2(plant.x,mod(plant.y,9.)-4.5));
      if(fan<4.)roof*=fan>3.?1.4:.36;
    }else if(abs(plant.x-3.)<6.&&abs(plant.y-4.)<9.)roof*=.42;
    if(abs(q.x-7.)<3.&&abs(q.y-3.)<9.)roof*=mod(q.y,3.)<1.?1.8:.6;
  }else{
    vec2 core=abs(q-vec2(1.,7.))-vec2(12.,6.);
    if(max(core.x,core.y)<0.)roof*=core.y> -1.5?2.1:1.32;
    else if(abs(q.x-4.)<12.&&abs(q.y-11.)<6.)roof*=.42;
    if(seed<.67){
      float tank=length(q+vec2(7.,8.));
      if(tank<6.)roof*=tank>4.8?2.:.64;
    }else if(abs(q.x)<10.&&abs(q.y+6.)<4.)roof*=mod(q.x,4.)<1.?1.6:.55;
  }

  if(seed<.58){
    vec2 light=inset-3.;
    float d=dot(light,light);
    float pulse=smoothstep(.48,.94,cos(cityTime*3.7+seed*19.));
    roof+=vec3(1.,.028,.095)*(.54+.82*pulse)*(.64*exp(-d*.029)+2.3*exp(-d*.54));
  }
  return roof;
}

vec3 facade(vec2 hit,bool side,float drop,float seed){
  vec2 pane=vec2((side?hit.y:hit.x)/(3.+seed*1.8),drop*18.);
  vec2 cell=floor(pane);
  vec2 f=abs(fract(pane)-.5);
  float floorLight=hash(vec2(cell.y,seed));
  float lit=hash(cell+seed*59.)+.43*floorLight;
  vec3 glass=side?vec3(.036,.059,.134):vec3(.06,.117,.24);
  glass*=.72+.4*step(.26,f.y)+.32*floorLight;
  if(lit<.71)return glass;
  vec3 light=mix(vec3(.48,.81,1.),vec3(1.,.76,.3),step(.29,fract(seed*3.+floorLight*.21)));
  float paneLight=1.-smoothstep(.13,.39,max(f.x,f.y*1.24));
  return glass+light*(paneLight+.09)*(.33+.64*floorLight);
}`;
