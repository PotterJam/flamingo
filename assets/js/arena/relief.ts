import type { Light } from "./cel";

const REACH = 7;
const STEPS = 14;
const KICK = { cos: -0.375, sin: 0.927 };
const OUTSIDE = -99;
const HEIGHT = 1 / 3;

const RED = 2;
const SILK = 3;
const CREST = 6;
const BILL = 7;
const METAL = 10;
const GOLD = 11;
const TWILL = 14;
const BLOOD = 16;

export const reliefShader = `
float level(sampler2D cel, ivec2 p){
  if(any(lessThan(p,ivec2(0)))||any(greaterThanEqual(p,ivec2(288))))return ${OUTSIDE}.;
  float height=texelFetch(cel,p,0).a;
  return height==0.?${OUTSIDE}.:height*255.*${HEIGHT};
}
int reliefBand(sampler2D cel, ivec2 p, int m, vec3 normal, vec4 light, float scale){
  float across=length(light.xy), height=level(cel,p);
  vec2 way=light.xy/across;
  vec3 beam=normalize(light.xyz);

  bool soft=m==${CREST}||m==${SILK};
  float clearance=height+(soft?.5:1.);
  bool lit=dot(normal,beam)>=(soft?.46:.34)+(.5-light.w)*.18;
  for(int i=1;lit&&i<=${STEPS};i++){
    float far=${REACH}.*pow(float(i)/${STEPS}.,1.4);
    lit=level(cel,p+ivec2(round(way*far*scale)))-far*light.z/across<=clearance;
  }

  vec2 kick=vec2(way.x*${KICK.cos}-way.y*${KICK.sin},way.x*${KICK.sin}+way.y*${KICK.cos});
  float edge=clamp((dot(normal.xy,kick)-.28)*1.8,0.,1.)*(m==${CREST}?1.1:.5);
  bool rim=edge>.08&&(m<=${CREST}||m==${TWILL})&&level(cel,p+ivec2(round(kick*edge*scale)))<height-2.5;

  float shine=dot(normal,normalize(beam+vec3(0.,0.,1.)));
  float gleam=m==${METAL}||m==${GOLD}?.975:m==${RED}?.9965:m==${BILL}?.994:m>=${BLOOD}?.985:2.;
  return rim||(lit&&shine>gleam)?2:lit?1:0;
}`;

const gleamOf = (material: number) => {
  if (material === METAL || material === GOLD) return 0.975;
  if (material === RED) return 0.9965;
  if (material === BILL) return 0.994;
  return material >= BLOOD ? 0.985 : 2;
};

export const shadeRelief = (
  cel: Uint8ClampedArray,
  pixels: Uint32Array,
  palette: number[][],
  materials: number,
  scale: number,
  { x, y, elevation, level }: Pick<Light, "x" | "y" | "elevation" | "level">,
) => {
  const size = Math.sqrt(pixels.length);
  const across = Math.hypot(x, y);
  const length = Math.hypot(across, elevation);
  const [wayX, wayY] = [x / across, y / across];
  const [beamX, beamY, beamZ] = [x / length, y / length, elevation / length];
  const [kickX, kickY] = [wayX * KICK.cos - wayY * KICK.sin, wayX * KICK.sin + wayY * KICK.cos];
  const half = Math.hypot(beamX, beamY, beamZ + 1);

  const march = Array.from({ length: STEPS }, (_, i) => {
    const far = REACH * ((i + 1) / STEPS) ** 1.4;
    return { dx: Math.round(wayX * far * scale), dy: Math.round(wayY * far * scale), drop: (far * elevation) / across };
  });

  const heightAt = (column: number, row: number) => {
    if (column < 0 || row < 0 || column >= size || row >= size) return OUTSIDE;
    return cel[(row * size + column) * 4 + 3] * HEIGHT || OUTSIDE;
  };

  for (let i = 0; i < pixels.length; i++) {
    const index = cel[i * 4 + 2];
    if (!index) {
      pixels[i] = 0;
      continue;
    }

    const material = index % materials;
    const column = i % size;
    const row = (i - column) / size;
    const height = heightAt(column, row);
    const nx = cel[i * 4] / 127.5 - 1;
    const ny = cel[i * 4 + 1] / 127.5 - 1;
    const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));

    const soft = material === CREST || material === SILK;
    const cut = (soft ? 0.46 : 0.34) + (0.5 - level) * 0.18;
    const clearance = height + (soft ? 0.5 : 1);
    let lit = nx * beamX + ny * beamY + nz * beamZ >= cut;
    for (let step = 0; lit && step < STEPS; step++) {
      const { dx, dy, drop } = march[step];
      lit = heightAt(column + dx, row + dy) - drop <= clearance;
    }

    const back = Math.min(1, (nx * kickX + ny * kickY - 0.28) * 1.8);
    const edge = back * (material === CREST ? 1.1 : 0.5);
    const rim =
      edge > 0.08 &&
      (material <= CREST || material === TWILL) &&
      heightAt(column + Math.round(kickX * edge * scale), row + Math.round(kickY * edge * scale)) < height - 2.5;

    const shine = (nx * beamX + ny * beamY + nz * (beamZ + 1)) / half;
    const band = rim || (lit && shine > gleamOf(material)) ? 2 : lit ? 1 : 0;
    pixels[i] = palette[index][band];
  }
};
