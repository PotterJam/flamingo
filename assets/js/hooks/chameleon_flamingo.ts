import * as THREE from "three";
import { MarchingCubes } from "three/examples/jsm/objects/MarchingCubes.js";
import { mergeGeometries, mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export type Pose = "stand" | "perch" | "tuck";
export const POSES: Pose[] = ["stand", "perch", "tuck"];

export type Skin = { pattern: string[] | null; faces: Record<string, string> };

export type Kind = "pink" | "blank";

const PINK = "#f7a1c4";
const DEEP = "#f472b6";
const BEAK = "#fde7d4";
const BLANK = "#f4f4f2";

export const HIDER_SCALE = 0.42;

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

const place = (g: THREE.BufferGeometry, pos: THREE.Vector3, rot = new THREE.Euler(), scale = v(1, 1, 1)) =>
  g.applyMatrix4(new THREE.Matrix4().compose(pos, new THREE.Quaternion().setFromEuler(rot), scale));

const segment = (from: THREE.Vector3, to: THREE.Vector3, r1: number, r2: number) => {
  const dir = to.clone().sub(from);
  const g = new THREE.CylinderGeometry(r2, r1, dir.length(), 5, 1);
  const q = new THREE.Quaternion().setFromUnitVectors(v(0, 1, 0), dir.clone().normalize());
  return g.applyMatrix4(new THREE.Matrix4().compose(from.clone().add(to).multiplyScalar(0.5), q, v(1, 1, 1)));
};

const J = {
  body: v(0, 1.05, 0),
  neck0: v(0, 1.2, 0.42),
  neck1: v(0, 1.55, 0.55),
  neck2: v(0, 1.75, 0.28),
  head: v(0, 2.0, 0.32),
  wingL: v(0.3, 1.3, 0.05),
  wingR: v(-0.3, 1.3, 0.05),
  hipL: v(0.12, 0.82, 0),
  kneeL: v(0.12, 0.42, -0.06),
  footL: v(0.12, 0.03, 0.02),
  hipR: v(-0.12, 0.82, 0),
  kneeR: v(-0.12, 0.42, -0.06),
  footR: v(-0.12, 0.03, 0.02),
};
const HEAD = v(0, 2.05, 0.36);

const BONES = [
  ["root", -1, v(0, 0, 0)],
  ["body", 0, J.body],
  ["neck0", 1, J.neck0],
  ["neck1", 2, J.neck1],
  ["neck2", 3, J.neck2],
  ["head", 4, J.head],
  ["wingL", 1, J.wingL],
  ["wingR", 1, J.wingR],
  ["hipL", 1, J.hipL],
  ["kneeL", 8, J.kneeL],
  ["hipR", 1, J.hipR],
  ["kneeR", 10, J.kneeR],
] as const;

type BoneName = (typeof BONES)[number][0];
const B = Object.fromEntries(BONES.map(([name], i) => [name, i])) as Record<BoneName, number>;

const JOINTS: Record<Kind, Record<BoneName, THREE.Vector3>> = {
  pink: Object.fromEntries(BONES.map(([name, , joint]) => [name, joint])) as Record<BoneName, THREE.Vector3>,
  blank: {
    root: v(0, 0, 0),
    body: v(0, 0.84, 0),
    neck0: v(0, 1.32, 0),
    neck1: v(0, 1.38, 0),
    neck2: v(0, 1.44, 0),
    head: v(0, 1.48, 0),
    wingL: v(0.19, 1.3, 0),
    wingR: v(-0.19, 1.3, 0),
    hipL: v(0.09, 0.84, 0),
    kneeL: v(0.09, 0.46, 0),
    hipR: v(-0.09, 0.84, 0),
    kneeR: v(-0.09, 0.46, 0),
  },
};

type Part = { name: string; base: string; geometry: THREE.BufferGeometry };

const leg = (hip: THREE.Vector3, knee: THREE.Vector3, foot: THREE.Vector3) =>
  mergeGeometries([
    segment(hip, knee, 0.04, 0.035),
    segment(knee, foot, 0.035, 0.03),
    place(new THREE.ConeGeometry(0.09, 0.22, 4), foot.clone().add(v(0, 0.01, 0.08)), new THREE.Euler(Math.PI / 2, 0, 0), v(1, 1, 0.3)),
  ]);

const wing = (side: number, detail: number) =>
  place(
    new THREE.IcosahedronGeometry(1, detail),
    J.body.clone().add(v(0.34 * side, 0.08, -0.08)),
    new THREE.Euler(-0.23, 0.1 * side, -0.2 * side),
    v(0.1, 0.26, 0.46),
  );

const pinkParts = (): Part[] => [
  { name: "body", base: PINK, geometry: place(new THREE.IcosahedronGeometry(1, 3), J.body, new THREE.Euler(-0.08, 0, 0), v(0.4, 0.36, 0.6)) },
  { name: "wingL", base: DEEP, geometry: wing(1, 1) },
  { name: "wingR", base: DEEP, geometry: wing(-1, 1) },
  {
    name: "tail",
    base: DEEP,
    geometry: place(new THREE.ConeGeometry(0.2, 0.42, 6), J.body.clone().add(v(0, 0.12, -0.62)), new THREE.Euler(-1.25, 0, 0), v(1, 1, 0.5)),
  },
  { name: "neck", base: PINK, geometry: new THREE.TubeGeometry(new THREE.CatmullRomCurve3([J.neck0, J.neck1, J.neck2, J.head]), 12, 0.085, 6, false) },
  { name: "head", base: PINK, geometry: place(new THREE.IcosahedronGeometry(0.17, 1), HEAD) },
  { name: "beak", base: BEAK, geometry: place(new THREE.ConeGeometry(0.075, 0.3, 6), HEAD.clone().add(v(0, -0.02, 0.12)), new THREE.Euler(2.0, 0, 0)) },
  { name: "legL", base: DEEP, geometry: leg(J.hipL, J.kneeL, J.footL) },
  { name: "legR", base: DEEP, geometry: leg(J.hipR, J.kneeR, J.footR) },
];

const capsule = (from: THREE.Vector3, to: THREE.Vector3, r: number) => {
  const dir = to.clone().sub(from);
  const q = new THREE.Quaternion().setFromUnitVectors(v(0, 1, 0), dir.clone().normalize());
  return new THREE.CapsuleGeometry(r, dir.length(), 4, 10).applyMatrix4(
    new THREE.Matrix4().compose(from.clone().add(to).multiplyScalar(0.5), q, v(1, 1, 1)),
  );
};

type Limb = { part: string; bone: BoneName; a: THREE.Vector3; b: THREE.Vector3; r: number };

const LIMBS: Limb[] = (() => {
  const F = JOINTS.blank;
  const side = (s: number, part: string, arm: BoneName, hip: BoneName, knee: BoneName): Limb[] => [
    { part: `arm${part}`, bone: arm, a: F[arm], b: v(0.25 * s, 0.93, 0.01), r: 0.06 },
    { part: `leg${part}`, bone: hip, a: F[hip], b: F[knee], r: 0.08 },
    { part: `leg${part}`, bone: knee, a: F[knee], b: v(0.09 * s, 0.08, 0.02), r: 0.072 },
  ];
  return [
    { part: "body", bone: "body", a: v(0, 0.9, 0), b: v(0, 1.22, 0), r: 0.15 },
    { part: "body", bone: "neck0", a: v(0, 1.26, 0), b: v(0, 1.42, 0), r: 0.07 },
    { part: "head", bone: "head", a: v(0, 1.53, 0.01), b: v(0, 1.57, 0.01), r: 0.12 },
    ...side(1, "L", "wingL", "hipL", "kneeL"),
    ...side(-1, "R", "wingR", "hipR", "kneeR"),
  ];
})();

const ab = new THREE.Vector3();
const ap = new THREE.Vector3();
const limbDistance = (l: Limb, p: THREE.Vector3) => {
  ab.subVectors(l.b, l.a);
  ap.subVectors(p, l.a);
  const t = THREE.MathUtils.clamp(ap.dot(ab) / ab.lengthSq(), 0, 1);
  return ap.addScaledVector(ab, -t).length() - l.r;
};

const smin = (a: number, b: number, k: number) => {
  const h = THREE.MathUtils.clamp(0.5 + (0.5 * (b - a)) / k, 0, 1);
  return b * (1 - h) + a * h - k * h * (1 - h);
};

const flatten = new THREE.Vector3();
const blobDistance = (p: THREE.Vector3) => {
  flatten.set(p.x, p.y, p.z * 1.3);
  const core = LIMBS.slice(1, 3).reduce((d, l) => smin(d, limbDistance(l, flatten), 0.08), limbDistance(LIMBS[0], flatten));
  let limbs = Infinity;
  for (const l of LIMBS.slice(3)) limbs = Math.min(limbs, smin(core, limbDistance(l, p), 0.07));
  return Math.min(core, limbs);
};

const blobWeights = (p: THREE.Vector3): [number, number, number] => {
  const near = LIMBS.map((l) => ({ bone: B[l.bone], d: limbDistance(l, p) })).sort((x, y) => x.d - y.d);
  const second = near.find((n) => n.bone !== near[0].bone)!;
  return [near[0].bone, second.bone, THREE.MathUtils.clamp(0.5 - (second.d - near[0].d) / 0.12, 0, 0.5)];
};

const blankParts = (): Part[] => {
  const n = 50;
  const half = 0.92;
  const cy = 0.86;
  const mc = new MarchingCubes(n, new THREE.MeshBasicMaterial(), false, false, 40000);
  mc.isolation = 0;
  const p = new THREE.Vector3();
  for (let z = 0; z < n; z++)
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        p.set(((x - n / 2) / (n / 2)) * half, ((y - n / 2) / (n / 2)) * half + cy, ((z - n / 2) / (n / 2)) * half);
        mc.field[z * n * n + y * n + x] = -blobDistance(p);
      }
  mc.update();
  const blob = new THREE.BufferGeometry();
  blob.setAttribute("position", new THREE.BufferAttribute(mc.positionArray.slice(0, mc.count * 3), 3));
  blob.scale(half, half, half).translate(0, cy, 0);
  const merged = mergeVertices(blob);
  merged.computeVertexNormals();
  const whole = merged.toNonIndexed();
  const pos = whole.attributes.position;
  const nor = whole.attributes.normal;
  const groups = new Map<string, number[]>();
  const c = new THREE.Vector3();
  for (let t = 0; t < pos.count / 3; t++) {
    c.set(0, 0, 0);
    for (let k = 0; k < 3; k++) c.add(p.fromBufferAttribute(pos, t * 3 + k));
    c.divideScalar(3);
    const part = LIMBS.reduce((best, l) => (limbDistance(l, c) < limbDistance(best, c) ? l : best)).part;
    groups.set(part, [...(groups.get(part) ?? []), t]);
  }
  return [...groups].map(([name, tris]) => {
    const g = new THREE.BufferGeometry();
    const take = (a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute) => {
      const out = new Float32Array(tris.length * 9);
      tris.forEach((t, i) => {
        for (let k = 0; k < 9; k++) out[i * 9 + k] = (a.array as Float32Array)[t * 9 + k];
      });
      return new THREE.BufferAttribute(out, 3);
    };
    g.setAttribute("position", take(pos));
    g.setAttribute("normal", take(nor));
    return { name, base: BLANK, geometry: g };
  });
};

const NECK = [J.neck0, J.neck1, J.neck2, J.head];
const NECK_BONES = [B.neck0, B.neck1, B.neck2];

const neckWeights = (p: THREE.Vector3): [number, number, number] => {
  let best = { d: Infinity, k: 0, t: 0 };
  for (let k = 0; k < 3; k++) {
    const a = NECK[k];
    const ab = NECK[k + 1].clone().sub(a);
    const t = THREE.MathUtils.clamp(p.clone().sub(a).dot(ab) / ab.lengthSq(), 0, 1);
    const d = a.clone().addScaledVector(ab, t).distanceToSquared(p);
    if (d < best.d) best = { d, k, t };
  }
  const { k, t } = best;
  return t > 0.5
    ? [NECK_BONES[k], k === 2 ? B.head : NECK_BONES[k + 1], t - 0.5]
    : [NECK_BONES[k], k === 0 ? B.body : NECK_BONES[k - 1], 0.5 - t];
};

const boneFor = (kind: Kind, part: string, p: THREE.Vector3): [number, number, number] => {
  if (kind === "blank") return blobWeights(p);
  switch (part) {
    case "wingL":
    case "wingR":
      return [B[part], 0, 0];
    case "armL":
      return [B.wingL, 0, 0];
    case "armR":
      return [B.wingR, 0, 0];
    case "head":
    case "beak":
      return [B.head, 0, 0];
    case "legL":
      return [p.y > JOINTS[kind].kneeL.y ? B.hipL : B.kneeL, 0, 0];
    case "legR":
      return [p.y > JOINTS[kind].kneeR.y ? B.hipR : B.kneeR, 0, 0];
    case "neck":
      return kind === "pink" ? neckWeights(p) : [B.neck0, 0, 0];
    default:
      return [B.body, 0, 0];
  }
};

type Build = {
  geometry: THREE.BufferGeometry;
  ranges: Record<string, [number, number]>;
  bases: string[];
  tri: Int32Array;
  bary: Float32Array;
  texel: number[][];
  triUnit: Int32Array;
  size: number;
};

const TILE = 3;

const built = new Map<Kind, Build>();

const build = (kind: Kind): Build => {
  const cached = built.get(kind);
  if (cached) return cached;
  const flat = kind === "pink";
  const list = (flat ? pinkParts() : blankParts()).map((p) => {
    for (const name of Object.keys(p.geometry.attributes)) if (name !== "position" && (flat || name !== "normal")) p.geometry.deleteAttribute(name);
    return { ...p, geometry: p.geometry.index ? p.geometry.toNonIndexed() : p.geometry };
  });

  const tris = list.reduce((n, p) => n + p.geometry.attributes.position.count / 3, 0);
  const cols = Math.ceil(Math.sqrt(tris));
  const size = flat ? 0 : cols * TILE;
  const uv = new Float32Array(tris * 6);
  const ranges: Record<string, [number, number]> = {};
  const bases: string[] = [];
  const tri: number[] = [];
  const bary: number[] = [];
  const texel: number[][] = [];
  const triUnit = new Int32Array(tris);
  const skinIndex: number[] = [];
  const skinWeight: number[] = [];
  const p = new THREE.Vector3();
  let t = 0;
  for (const part of list) {
    const pos = part.geometry.attributes.position;
    const start = bases.length;
    for (let i = 0; i < pos.count; i++) {
      const [a, b, w] = boneFor(kind, part.name, p.fromBufferAttribute(pos, i));
      skinIndex.push(a, b, 0, 0);
      skinWeight.push(1 - w, w, 0, 0);
    }
    for (let k = 0; k < pos.count / 3; k++, t++) {
      triUnit[t] = bases.length;
      if (flat) {
        tri.push(t);
        bary.push(1 / 3, 1 / 3, 1 / 3);
        bases.push(part.base);
        continue;
      }
      const tx = (t % cols) * TILE;
      const ty = Math.floor(t / cols) * TILE;
      const [lo, hi] = [0.15, TILE - 0.3];
      uv.set([tx + lo, ty + lo, tx + hi, ty + lo, tx + lo, ty + hi].map((n) => n / size), t * 6);
      const first = bases.length;
      for (let j = 0; j < TILE; j++) {
        for (let i = 0; i + j < TILE; i++) {
          const u = (i + 0.5) / TILE;
          const w = Math.min(1 - u, (j + 0.5) / TILE);
          tri.push(t);
          bary.push(1 - u - w, u, w);
          texel.push([(ty + j) * size + tx + i]);
          bases.push(part.base);
        }
      }
      for (let j = 1; j < TILE; j++) {
        for (let i = TILE - j; i < TILE; i++) {
          const near = first + j * TILE - (j * (j - 1)) / 2 + (TILE - 1 - j);
          texel[near].push((ty + j) * size + tx + i);
        }
      }
    }
    ranges[part.name] = [start, bases.length];
  }

  const geometry = mergeGeometries(list.map((part) => part.geometry))!;
  if (!flat) geometry.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  geometry.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(skinIndex, 4));
  geometry.setAttribute("skinWeight", new THREE.Float32BufferAttribute(skinWeight, 4));
  const result = {
    geometry,
    ranges,
    bases,
    tri: Int32Array.from(tri),
    bary: Float32Array.from(bary),
    texel,
    triUnit,
    size,
  };
  built.set(kind, result);
  return result;
};

export const faceCount = (kind: Kind) => build(kind).bases.length;
export const partOf = (kind: Kind, face: number) =>
  Object.entries(build(kind).ranges).find(([, [a, b]]) => face >= a && face < b)?.[0] ?? "body";
export const partRange = (kind: Kind, name: string) => build(kind).ranges[name];

const hash = (n: number) => {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
};

export const faceColor = (kind: Kind, skin: Skin | undefined, face: number, centroid: THREE.Vector3) => {
  const painted = skin?.faces[face];
  if (painted) return painted;
  if (skin?.pattern) {
    const [a, b] = skin.pattern;
    const n = Math.sin(centroid.x * 7.1 + centroid.y * 5.3) + Math.sin(centroid.z * 6.7 - centroid.y * 4.1) + hash(face) * (kind === "pink" ? 0.6 : 0);
    return n > 0.4 ? b ?? a : a;
  }
  return build(kind).bases[face];
};

type Target = Partial<Record<BoneName, [number, number, number]>> & { drop?: number };

const FIGURE: Record<Pose, Target> = {
  stand: { wingL: [0, 0, 0.06], wingR: [0, 0, -0.06] },
  perch: {
    drop: 0.4,
    body: [0.45, 0, 0],
    neck0: [-0.3, 0, 0],
    hipL: [-1.75, 0, 0.05],
    kneeL: [2.1, 0, 0],
    hipR: [-1.75, 0, -0.05],
    kneeR: [2.1, 0, 0],
    wingL: [-0.9, 0, 0.12],
    wingR: [-0.9, 0, -0.12],
  },
  tuck: {
    drop: 0.56,
    body: [0.75, 0, 0],
    neck0: [1.1, 0, 0],
    head: [0.3, 0, 0],
    hipL: [-2.2, 0, 0.1],
    kneeL: [2.55, 0, 0],
    hipR: [-2.2, 0, -0.1],
    kneeR: [2.55, 0, 0],
    wingL: [-1.1, 0, 0.3],
    wingR: [-1.1, 0, -0.3],
  },
};

const TARGETS: Record<Pose, Target> = {
  stand: {},
  perch: {
    body: [0.12, 0, 0],
    neck0: [0.25, 0, 0],
    neck2: [-0.2, 0, 0],
    hipR: [0.75, 0, 0],
    kneeR: [-2.55, 0, 0],
    wingL: [0, 0, 0.05],
  },
  tuck: {
    drop: 0.55,
    body: [0.13, 0, 0],
    hipL: [0.96, 0, 0],
    kneeL: [-2.17, 0, 0],
    hipR: [0.96, 0, 0],
    kneeR: [-2.17, 0, 0],
    neck0: [-0.43, 0, 0],
    neck1: [-0.47, 0, 0],
    neck2: [-0.9, 0, 0],
    head: [-2.3, 0, 0],
  },
};

const CHANNELS = BONES.length * 3 + 1;
const DROP = CHANNELS - 1;

const targetArray = (kind: Kind, pose: Pose) => {
  const out = new Float32Array(CHANNELS);
  const t = (kind === "pink" ? TARGETS : FIGURE)[pose];
  for (const [name, i] of Object.entries(B)) {
    const r = t[name as BoneName];
    if (r) out.set(r, i * 3);
  }
  out[DROP] = t.drop ?? 0;
  return out;
};

const TARGET_ARRAYS = Object.fromEntries(
  (["pink", "blank"] as Kind[]).map((k) => [k, Object.fromEntries(POSES.map((p) => [p, targetArray(k, p)]))]),
) as Record<Kind, Record<Pose, Float32Array>>;

const tmp = new THREE.Color();
const va = new THREE.Vector3();
const vb = new THREE.Vector3();

const FLAP_S = 0.7;

export class Flamingo {
  group = new THREE.Group();
  mesh: THREE.SkinnedMesh;
  bones: THREE.Bone[];
  pose: Pose = "stand";
  skin: Skin = { pattern: null, faces: {} };
  version = -1;
  target = new THREE.Vector3();
  targetYaw = 0;
  targetPitch = 0;
  faces: number;
  centroids: THREE.Vector3[] = [];
  private model: Build;
  private colors: Float32Array | Uint8Array;
  private texture: THREE.DataTexture | null = null;
  private cur = new Float32Array(CHANNELS);
  private vel = new Float32Array(CHANNELS);
  private lastPos = new THREE.Vector3();
  private lastYaw = 0;
  private phase = 0;
  private walk = 0;
  private turn = 0;
  private flap = 0;
  private time = 0;

  constructor(
    public id: string,
    public kind: Kind = "pink",
  ) {
    this.model = build(kind);
    this.faces = this.model.bases.length;
    this.group.rotation.order = "YXZ";
    const geometry = this.model.geometry.clone();
    let material: THREE.MeshLambertMaterial;
    if (this.model.size) {
      this.colors = new Uint8Array(this.model.size * this.model.size * 4);
      this.texture = new THREE.DataTexture(this.colors, this.model.size, this.model.size);
      this.texture.magFilter = THREE.NearestFilter;
      this.texture.minFilter = THREE.NearestFilter;
      this.texture.colorSpace = THREE.SRGBColorSpace;
      material = new THREE.MeshLambertMaterial({ map: this.texture });
    } else {
      this.colors = new Float32Array(geometry.attributes.position.count * 3);
      geometry.setAttribute("color", new THREE.BufferAttribute(this.colors, 3));
      material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    }
    this.mesh = new THREE.SkinnedMesh(geometry, material);
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.mesh.boundingSphere = new THREE.Sphere(v(0, 1.1, 0.1), 1.6);
    this.mesh.userData.flamingo = id;

    const joints = JOINTS[kind];
    this.bones = BONES.map(([name, parent]) => {
      const bone = new THREE.Bone();
      bone.name = name;
      bone.position.copy(parent < 0 ? joints[name] : joints[name].clone().sub(joints[BONES[parent as number][0]]));
      return bone;
    });
    BONES.forEach(([, parent], i) => parent >= 0 && this.bones[parent].add(this.bones[i]));
    this.mesh.add(this.bones[0]);
    this.mesh.updateMatrixWorld(true);
    this.mesh.bind(new THREE.Skeleton(this.bones));

    const eye = new THREE.MeshBasicMaterial({ color: "#1f2937" });
    for (const side of kind === "pink" ? [1, -1] : []) {
      const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.03, 0), eye);
      m.userData.flamingo = id;
      m.position.copy(HEAD.clone().add(v(0.12 * side, 0.05, 0.08)).sub(J.head));
      this.bones[B.head].add(m);
    }

    const pos = geometry.attributes.position as THREE.BufferAttribute;
    const { tri, bary } = this.model;
    this.centroids = Array.from({ length: this.faces }, (_, f) => {
      const c = v(0, 0, 0);
      for (let k = 0; k < 3; k++) c.addScaledVector(va.fromBufferAttribute(pos, tri[f] * 3 + k), bary[f * 3 + k]);
      return c;
    });
    this.group.add(this.mesh);
    this.repaint();
  }

  setPose(pose: Pose) {
    if (pose === this.pose) return;
    this.pose = pose;
    this.flap = FLAP_S;
  }

  snap() {
    this.cur.set(TARGET_ARRAYS[this.kind][this.pose]);
    this.vel.fill(0);
    this.flap = 0;
    this.walk = 0;
    this.lastPos.copy(this.group.position);
    this.lastYaw = this.group.rotation.y;
    this.apply();
  }

  update(dt: number) {
    if (dt <= 0) return;
    this.time += dt;
    const p = this.group.position;
    const speed = Math.hypot(p.x - this.lastPos.x, p.z - this.lastPos.z) / dt;
    this.lastPos.copy(p);
    let dyaw = this.group.rotation.y - this.lastYaw;
    dyaw = Math.atan2(Math.sin(dyaw), Math.cos(dyaw));
    this.lastYaw = this.group.rotation.y;

    const ease = (rate: number) => 1 - Math.exp(-dt * rate);
    this.walk += (Math.min(1, speed / 2.5) - this.walk) * ease(8);
    this.turn += (THREE.MathUtils.clamp(dyaw / dt, -5, 5) - this.turn) * ease(6);
    this.phase += dt * Math.min(speed, 6) * 4.5;
    this.flap = Math.max(0, this.flap - dt);

    const target = TARGET_ARRAYS[this.kind][this.pose];
    for (let i = 0; i < CHANNELS; i++) {
      this.vel[i] += (140 * (target[i] - this.cur[i]) - 15 * this.vel[i]) * dt;
      this.cur[i] += this.vel[i] * dt;
    }
    this.apply();
  }

  private apply() {
    const [root, body, neck0, neck1, neck2, , wingL, wingR, hipL, kneeL, hipR, kneeR] = this.bones;
    this.bones.forEach((bone, i) => bone.rotation.set(this.cur[i * 3], this.cur[i * 3 + 1], this.cur[i * 3 + 2]));
    body.position.y = JOINTS[this.kind].body.y - this.cur[DROP];
    const figure = this.kind === "blank";

    const w = this.walk;
    const s = Math.sin(this.phase);
    const c = Math.cos(this.phase);
    const s2 = Math.sin(this.phase * 2);
    hipL.rotation.x += s * 0.55 * w;
    hipR.rotation.x -= s * 0.55 * w;
    const bend = figure ? -1.2 : 1.2;
    kneeL.rotation.x -= Math.max(0, -c) * bend * w;
    kneeR.rotation.x -= Math.max(0, c) * bend * w;
    if (figure) {
      wingL.rotation.x -= s * 0.45 * w;
      wingR.rotation.x += s * 0.45 * w;
    }
    body.position.y += (Math.cos(this.phase * 2) * 0.03 - 0.03) * w;
    body.rotation.z += s * 0.06 * w;
    neck0.rotation.x += s2 * 0.12 * w;
    neck2.rotation.x -= s2 * 0.1 * w;
    wingL.rotation.z += (0.08 + s2 * 0.04) * w;
    wingR.rotation.z -= (0.08 + s2 * 0.04) * w;

    root.rotation.z = THREE.MathUtils.clamp(-this.turn * 0.04, -0.15, 0.15);
    neck1.rotation.y += THREE.MathUtils.clamp(this.turn * 0.1, -0.4, 0.4);

    if (this.flap > 0) {
      const env = Math.sin((Math.PI * this.flap) / FLAP_S);
      const open = env * (0.8 + 0.45 * Math.sin(this.time * 30)) * (figure ? 0.3 : 1);
      wingL.rotation.z += open;
      wingR.rotation.z -= open;
    }
  }

  setSkin(skin: Skin, version: number) {
    this.skin = { pattern: skin.pattern, faces: { ...skin.faces } };
    this.version = version;
    this.repaint();
  }

  applyOps(ops: [string | null, number[]][], clear: boolean) {
    if (clear) this.skin = { pattern: null, faces: {} };
    for (const [color, faces] of ops) {
      for (const f of faces) {
        if (color) this.skin.faces[f] = color;
        else delete this.skin.faces[f];
        this.paintFace(f);
      }
    }
    if (clear) this.repaint();
    this.dirty();
  }

  colorOf(face: number) {
    return faceColor(this.kind, this.skin, face, this.centroids[face]);
  }

  private paintFace(f: number) {
    tmp.set(this.colorOf(f));
    if (this.texture) {
      const hex = tmp.getHex();
      for (const at of this.model.texel[f]) this.colors.set([hex >> 16, (hex >> 8) & 255, hex & 255, 255], at * 4);
    } else {
      for (let k = 0; k < 3; k++) tmp.toArray(this.colors, (this.model.tri[f] * 3 + k) * 3);
    }
  }

  private dirty() {
    if (this.texture) this.texture.needsUpdate = true;
    else (this.mesh.geometry.attributes.color as THREE.BufferAttribute).needsUpdate = true;
  }

  repaint() {
    for (let f = 0; f < this.faces; f++) this.paintFace(f);
    this.dirty();
  }

  facesNear(points: THREE.Vector3[], radius: number) {
    const { tri, bary } = this.model;
    const count = this.mesh.geometry.attributes.position.count;
    const posed = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) this.mesh.getVertexPosition(i, va).toArray(posed, i * 3);
    const r2 = radius * radius;
    const out: number[] = [];
    for (let f = 0; f < this.faces; f++) {
      const t = tri[f] * 9;
      const [a, b, c] = [bary[f * 3], bary[f * 3 + 1], bary[f * 3 + 2]];
      vb.set(
        posed[t] * a + posed[t + 3] * b + posed[t + 6] * c,
        posed[t + 1] * a + posed[t + 4] * b + posed[t + 7] * c,
        posed[t + 2] * a + posed[t + 5] * b + posed[t + 8] * c,
      );
      if (points.some((p) => p.distanceToSquared(vb) <= r2)) out.push(f);
    }
    return out;
  }

  unitOf(hit: THREE.Intersection) {
    return this.model.triUnit[hit.faceIndex ?? 0];
  }
}
