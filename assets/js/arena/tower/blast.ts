import type { Effects } from "../effects";
import { linkProgram } from "../film";
import { layer } from "../office";
import { clip, type Camera, type Device } from "../webgl";

type Blast = Effects["blasts"][number];

const END = 440;
const REACH = 190;
const RADIUS = 145;
const CEL_MS = 1000 / 24;
const FIRE = 13;
const SMOKE = 15;
const TILES = 16;

const vertex = `
uniform vec4 camera;
uniform vec2 centre;
uniform vec4 balls[${FIRE + SMOKE}];
out vec2 p, point;
flat out uvec4 nearby, others;
flat out int count;
void main(){
  vec2 cell=vec2(gl_InstanceID%${TILES},gl_InstanceID/${TILES});
  p=((cell+vec2(gl_VertexID&1,gl_VertexID>>1))/${TILES}.*2.-1.)*${REACH}.;
  vec2 middle=((cell+.5)/${TILES}.*2.-1.)*${REACH}.;
  nearby=others=uvec4(0u);
  count=0;
  for(int i=0;i<${FIRE + SMOKE};i++){
    vec4 ball=balls[i];
    vec2 gap=max(abs(ball.xy-middle)-${REACH}./${TILES}.,0.);
    if(ball.w<=0.||length(gap)>ball.w*1.1+1.)continue;
    uint entry=uint(i)<<(count%4*8);
    if(count<16)nearby[count/4]|=entry;
    else others[count/4-4]|=entry;
    count++;
  }
  point=centre+p-camera.xy;
  gl_Position=vec4(point/camera.zw*2.-1.,0.,1.);
}`;

const fragment = `precision highp float;
precision highp int;
${clip}
uniform sampler2D walls;
uniform vec4 balls[${FIRE + SMOKE}];
uniform vec2 states[${FIRE + SMOKE}];
uniform float age, seed;
uniform bool glowing;
in vec2 p, point;
flat in uvec4 nearby, others;
flat in int count;
out vec4 result;

float hash(float n){return fract(sin(n*12.9898+seed)*43758.5453);}

vec4 fire(vec2 d, vec2 away, float cool, float rim, float phase){
  float r=length(d);
  float heat=1.-length(d+away*.17)-cool*.42;
  vec2 side=vec2(cos(phase),sin(phase));
  float curl=step(length(d-side*.03),.68)*step(.68,length(d+side*.09))*step(.11,heat);
  heat=max(heat,.34-rim*1.5);
  vec3 col=mix(vec3(.3,.03,.12),vec3(.88,.2,.07),step(-.2,heat));
  col=mix(col,vec3(1.,.68,.22),step(.02,heat));
  vec3 core=mix(vec3(1.,.72,.42),vec3(1.,.97,.86),smoothstep(.1,.36,heat));
  col=mix(col,core,step(.11,heat));
  col=mix(col,vec3(1.,.68,.22),curl);
  col=mix(col,vec3(.88,.2,.07),step(.955,r)*step(.02,heat));
  return vec4(col,1.);
}

vec4 smoke(vec3 n, vec2 away){
  float lit=dot(n,normalize(vec3(-.5,-.7,.75)));
  vec3 col=vec3(.17,.12,.26);
  col=mix(col,vec3(.3,.21,.35),step(.3,lit));
  col=mix(col,vec3(.55,.4,.47),step(.8,lit));
  float glow=step(.55,dot(n.xy,-away))*step(age,200.);
  return vec4(mix(col,vec3(.95,.4,.16),glow),1.);
}

vec4 paint(vec2 q){
  float emission=0.;
  float top=-1e3;
  vec4 col=vec4(0.);
  for(int k=0;k<count;k++){
    uint entry=k<16?nearby[k/4]:others[k/4-4];
    int i=int(entry>>(k%4*8)&255u);
    vec4 ball=balls[i];
    if(ball.z+ball.w<=top)continue;
    vec2 d=(q-ball.xy)/ball.w;
    if(dot(d,d)>1.2)continue;
    float turn=atan(d.y,d.x), phase=float(i)*2.4+seed;
    float rho=length(d)*(1.+.045*sin(turn*3.+phase)+.03*sin(turn*7.-phase));
    if(rho>=1.)continue;
    vec2 away=length(ball.xy)>1.?normalize(ball.xy):vec2(0.);
    float hollow=states[i].y;
    vec2 bite=d+away*(1.-hollow)*.8;
    float ragged=1.+.12*sin(atan(bite.y,bite.x)*5.+phase);
    float rim=hollow>0.?length(bite)*ragged-hollow*1.35:1.;
    if(rim<0.)continue;
    float height=sqrt(1.-rho*rho);
    float z=ball.z+height*ball.w;
    if(z<=top)continue;
    top=z;
    vec3 n=vec3(d,height);
    emission=float(i<${FIRE});
    col=i<${FIRE}?fire(d,away,states[i].x,rim,phase):smoke(n,away);
  }

  float r=length(q), angle=atan(q.y,q.x);
  float grow=1.-exp(-age/24.);
  float ring=${RADIUS}.*grow;
  float width=7.*max(0.,1.-age/130.)*(.55+.45*sin(angle*3.+seed*7.));
  if(col.a==0.&&abs(r-ring)<width){col=vec4(1.,.95,.79,1.);emission=.7;}

  bool burning=emission==1.;
  for(int layer=0;layer<2&&age>50.;layer++){
    float k=float(layer), spokes=34.+13.*k;
    float sector=(angle/6.2831853+.5)*spokes, id=floor(sector)+k*57.;
    float far=(45.+140.*hash(id))*(1.-exp(-age/(40.+35.*hash(id+40.))));
    float life=150.+150.*hash(id+80.);
    float across=(fract(sector)-.5)*r*6.2831853/spokes;
    float tail=5.+20.*exp(-age/40.)*hash(id+20.);
    float along=(far-r)/tail;
    float wide=(1.6+3.2*hash(id+120.))*(1.-age/life);
    if(along<0.||along>1.||abs(across+(along-.5)*wide)>=wide*(1.-along))continue;
    col=burning?vec4(.29,.07,.15,1.):vec4(mix(vec3(1.,.95,.79),vec3(1.,.55,.16),step(.4,age/life)),1.);
    emission=burning?0.:.8;
  }
  if(glowing)col.rgb*=emission*smoothstep(.2,.75,dot(col.rgb,vec3(.4,.4,.2)));
  return col;
}

void main(){
  if(texture(walls,p/${REACH * 2}.+.5).a<.5)discard;
  vec2 px=vec2(dFdx(p.x),dFdy(p.y))*.25;
  vec4 one=paint(p+px*vec2(1.,.4)), two=paint(p-px*vec2(1.,.4));
  vec4 col=one+two, change=abs(one-two);
  if(max(max(change.r,change.g),max(change.b,change.a))>.03)col+=paint(p+px*vec2(-.4,1.))+paint(p+px*vec2(.4,-1.));
  else col*=2.;
  result=col*.25*visibility(point);
}`;

const cover = `out vec2 uv;
void main(){uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(uv*2.-1.,0.,1.);}`;

const spread = `precision highp float;
uniform sampler2D image;
uniform vec2 axis;
in vec2 uv;
out vec4 result;
void main(){
  vec4 sum=vec4(0.);
  float weight=0.;
  for(int i=-8;i<=8;i++){
    float f=float(i), w=exp(-f*f/20.);
    sum+=texture(image,uv+axis*f)*w;
    weight+=w;
  }
  result=sum/weight;
}`;

const expose = `precision highp float;
uniform sampler2D near, far;
in vec2 uv;
out vec4 result;
void main(){
  vec3 halo=texture(near,uv).rgb*vec3(.62,.32,.13)+texture(far,uv).rgb*vec3(1.6,.4,.17);
  result=vec4(min(halo,1.),0.);
}`;

const clamp = (n: number) => Math.min(1, Math.max(0, n));

const shape = ({ x, y }: Blast, age: number, balls: Float32Array, states: Float32Array) => {
  let seed = (Math.abs(Math.round(x * 31 + y * 17)) % 2147483646) + 1;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const start = random() * Math.PI * 2;

  const set = (i: number, angle: number, distance: number, z: number, radius: number, cool: number, hollow: number) => {
    balls.set([Math.cos(angle) * distance, Math.sin(angle) * distance, z, radius], i * 4);
    states.set([cool, hollow], i * 2);
  };

  for (let i = 0; i < FIRE; i++) {
    const core = i === 0, large = i <= 7;
    const [far, size, open, close] = core ? [0, 68, 100, 180]
      : large ? [62 + random() * 22, 40 + random() * 14, 115 + random() * 30, 230 + random() * 50]
      : [96 + random() * 22, 20 + random() * 10, 120 + random() * 40, 230 + random() * 70];
    const angle = start + (large ? i / 7 : (i + .5) / 5) * Math.PI * 2 + (random() - .5) * .45;
    const out = 1 - Math.exp(-age / 22);
    const hollow = clamp((age - open) / (close - open));
    const radius = hollow === 1 ? 0 : size * (.35 + .65 * out);
    set(i, angle, far * out + age * .02, core ? 24 : 10 + random() * 14, radius, clamp((age - 45) / 180), hollow);
  }

  for (let i = 0; i < SMOKE; i += 3) {
    const middle = start + (i / SMOKE + random() * .09) * Math.PI * 2;
    const distance = 104 + random() * 26, open = 110 + random() * 40;
    for (let puff = 0; puff < 3; puff++) {
      const angle = middle + (puff - 1) * .19 + (random() - .5) * .08;
      const far = distance + (puff === 1 ? 8 : -4), size = puff === 1 ? 24 + random() * 7 : 14 + random() * 7;
      const close = open + 150 + random() * 130;
      const out = 1 - Math.exp(-age / 45);
      const hollow = clamp((age - open) / (close - open));
      set(FIRE + i + puff, angle, far * out + age * .012, -20, hollow === 1 ? 0 : size * (.3 + .7 * out), 0, hollow);
    }
  }
};

export const createBlasts = ({ gl, bind, upload, target }: Device) => {
  const program = linkProgram(gl, vertex, fragment);
  const uniform = (name: string) => gl.getUniformLocation(program, name);
  gl.useProgram(program);
  gl.uniform1i(uniform("walls"), 0);
  gl.uniform1i(uniform("sight"), 3);
  const view = uniform("camera"), centre = uniform("centre"), clipped = uniform("clipped");
  const time = uniform("age"), variant = uniform("seed"), places = uniform("balls"), wear = uniform("states");
  const balls = new Float32Array((FIRE + SMOKE) * 4), states = new Float32Array((FIRE + SMOKE) * 2);
  const emissive = uniform("glowing");
  const blur = linkProgram(gl, cover, spread), axis = gl.getUniformLocation(blur, "axis");
  const lens = linkProgram(gl, cover, expose);
  gl.useProgram(lens);
  gl.uniform1i(gl.getUniformLocation(lens, "near"), 0);
  gl.uniform1i(gl.getUniformLocation(lens, "far"), 4);
  let near = target(1, 1), far = target(1, 1), scratch = target(1, 1);
  const masks = new Map<Blast, WebGLTexture>();

  const draw = (camera: Camera, now: number, { blasts }: Effects, masked: boolean, glowing = false) => {
    for (const [blast, image] of masks) {
      if (now - blast.born < END && blasts.includes(blast)) continue;
      gl.deleteTexture(image);
      masks.delete(blast);
    }

    for (const blast of blasts) {
      const { x, y, born, light } = blast;
      if (now - born >= END) continue;
      let mask = masks.get(blast);
      if (!mask) {
        if (!light.length) continue;
        const brush = layer(REACH * 2, REACH * 2);
        brush.translate(REACH - x, REACH - y);
        brush.beginPath();
        for (const point of light) brush.lineTo(point.x, point.y);
        brush.fill();
        mask = upload(brush.canvas);
        masks.set(blast, mask);
      }

      const age = Math.floor((now - born) / CEL_MS) * CEL_MS + CEL_MS / 2;
      shape(blast, age, balls, states);
      gl.useProgram(program);
      bind(0, mask);
      gl.uniform4f(view, camera.x, camera.y, camera.width, camera.height);
      gl.uniform2f(centre, x, y);
      gl.uniform1i(clipped, Number(masked));
      gl.uniform1i(emissive, Number(glowing));
      gl.uniform1f(time, age);
      gl.uniform1f(variant, (x + y) % 97);
      gl.uniform4fv(places, balls);
      gl.uniform2fv(wear, states);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, TILES * TILES);
    }
  };

  const soften = (from: typeof near, to: typeof near, step: number) => {
    gl.useProgram(blur);
    scratch.use();
    bind(0, from.image);
    gl.uniform2f(axis, step / from.width, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    to.use();
    bind(0, scratch.image);
    gl.uniform2f(axis, 0, step / from.height);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  const glow = (camera: Camera, now: number, effects: Effects, masked: boolean, stage: { use: () => void }) => {
    if (!effects.blasts.some(({ born }) => now - born < END)) return;
    const width = Math.ceil(camera.width / 4), height = Math.ceil(camera.height / 4);
    if (near.width !== width || near.height !== height) {
      for (const old of [near, far, scratch]) old.dispose();
      [near, far, scratch] = [target(width, height), target(width, height), target(width, height)];
    }

    near.use();
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    draw(camera, now, effects, masked, true);
    gl.disable(gl.BLEND);
    soften(near, near, .8);
    soften(near, far, 3.5);
    gl.enable(gl.BLEND);

    stage.use();
    gl.useProgram(lens);
    bind(0, near.image);
    bind(4, far.image);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  };

  return { draw, glow };
};
