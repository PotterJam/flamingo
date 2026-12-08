import * as THREE from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { Flamingo } from "./chameleon_flamingo";

export type Prop = {
  id: string;
  kind: string;
  x: number;
  y: number;
  z: number;
  rot: number;
  s: number;
  c: string[];
  r: number;
  h: number;
  foot: number;
};

export type SceneData = { map: "island"; seed: number; radius: number; grass: number; props: Prop[] };

export const GRASS = "#8bc56a";
export const SAND = "#f3d9a4";

const mats = new Map<string, THREE.Material>();

export const mat = (color: string, glow = false) => {
  const key = glow ? `${color}!` : color;
  let m = mats.get(key) as THREE.MeshLambertMaterial | undefined;
  if (!m) {
    m = new THREE.MeshLambertMaterial({ color, flatShading: true });
    if (glow) {
      m.emissive.set(color);
      m.emissiveIntensity = 0.8;
    }
    mats.set(key, m);
  }
  return m;
};

export const vertexMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });

export const random = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

export const lumpy = (g: THREE.BufferGeometry, amount: number, r: () => number) => {
  const base = g.clone();
  for (const name of Object.keys(base.attributes)) if (name !== "position") base.deleteAttribute(name);
  const m = mergeVertices(base);
  const p = m.attributes.position;
  for (let i = 0; i < p.count; i++) {
    p.setXYZ(i, p.getX(i) + (r() - 0.5) * amount, p.getY(i) + (r() - 0.5) * amount, p.getZ(i) + (r() - 0.5) * amount);
  }
  m.computeVertexNormals();
  return m;
};

export const add = (
  parent: THREE.Object3D,
  geometry: THREE.BufferGeometry,
  material: THREE.Material | string,
  x = 0,
  y = 0,
  z = 0,
  rx = 0,
  ry = 0,
  rz = 0,
) => {
  const m = new THREE.Mesh(geometry, typeof material === "string" ? mat(material) : material);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
};

export const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
export const cyl = (top: number, bottom: number, h: number, n = 8) => new THREE.CylinderGeometry(top, bottom, h, n);

export const striped = (g: THREE.BufferGeometry, a: string, b: string, wedges: number) => {
  const flat = g.toNonIndexed();
  const p = flat.attributes.position;
  const colors = new Float32Array(p.count * 3);
  const ca = new THREE.Color(a);
  const cb = new THREE.Color(b);
  for (let f = 0; f < p.count / 3; f++) {
    const x = (p.getX(f * 3) + p.getX(f * 3 + 1) + p.getX(f * 3 + 2)) / 3;
    const z = (p.getZ(f * 3) + p.getZ(f * 3 + 1) + p.getZ(f * 3 + 2)) / 3;
    const wedge = Math.floor(((Math.atan2(z, x) + Math.PI) / (2 * Math.PI)) * wedges);
    const c = wedge % 2 ? ca : cb;
    for (let k = 0; k < 3; k++) colors.set([c.r, c.g, c.b], (f * 3 + k) * 3);
  }
  flat.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  flat.computeVertexNormals();
  return flat;
};

type Builder = (g: THREE.Group, p: Prop, r: () => number) => void;

const builders: Record<string, Builder> = {
  cafe(g, p) {
    const [wall, accent, trim] = p.c;
    add(g, box(4.6, 2.6, 3.4), wall, 0, 1.3, 0);
    add(g, box(4.8, 0.2, 3.6), trim, 0, 2.7, 0);
    const roof = add(g, new THREE.ConeGeometry(3.3, 1.4, 4), "#e76f8f", 0, 3.5, 0, 0, Math.PI / 4);
    roof.scale.set(1.3, 1, 1);
    for (let i = 0; i < 6; i++) {
      add(g, box(0.78, 0.08, 1.3), i % 2 ? trim : accent, -1.95 + i * 0.78, 2.15, 2.25, 0.4);
    }
    add(g, box(0.9, 1.7, 0.1), "#8a5a2b", 0, 0.85, 1.72);
    add(g, box(1.0, 0.8, 0.1), "#fde68a", -1.5, 1.4, 1.72);
    add(g, box(1.0, 0.8, 0.1), "#fde68a", 1.5, 1.4, 1.72);
    add(g, box(1.4, 0.5, 0.12), trim, 0, 2.95, 1.8);
    add(g, box(0.6, 0.35, 0.2), "#f472b6", 0, 2.95, 1.86);
  },

  lighthouse(g, p, r) {
    const [red, white] = p.c;
    add(g, lumpy(new THREE.DodecahedronGeometry(2.2, 0), 0.5, r), "#9ca3af", 0, 0.2, 0).scale.set(1, 0.45, 1);
    for (let i = 0; i < 5; i++) {
      const bottom = 1.25 - i * 0.09;
      add(g, cyl(bottom - 0.09, bottom, 1.3, 10), i % 2 ? white : red, 0, 1.0 + i * 1.3, 0);
    }
    add(g, cyl(1.05, 1.05, 0.15, 10), "#374151", 0, 7.55, 0);
    add(g, cyl(0.6, 0.6, 0.9, 8), mat("#fde68a", true), 0, 8.1, 0);
    add(g, new THREE.ConeGeometry(0.85, 0.9, 8), red, 0, 9.0, 0);
    add(g, box(0.5, 0.9, 0.1), "#374151", 0, 1.1, 1.22);
  },

  pier(g, p) {
    const [plank, post] = p.c;
    for (let i = 0; i < 17; i++) {
      add(g, box(0.66, 0.12, 2.4), i % 2 ? plank : "#c48a4f", -5.6 + i * 0.7, -0.01, 0);
    }
    for (const x of [-5.5, -2, 1.5, 5.5]) {
      for (const z of [-1.25, 1.25]) add(g, cyl(0.13, 0.15, 2.2, 6), post, x, -0.7, z);
    }
    const boat = new THREE.Group();
    add(boat, box(2.6, 0.5, 1.1), "#60a5fa", 0, 0, 0);
    add(boat, box(2.4, 0.12, 0.9), "#fff7ed", 0, 0.2, 0);
    add(boat, box(0.3, 0.1, 0.9), "#b7793e", 0.3, 0.3, 0);
    boat.position.set(3, -0.15, 2.4);
    boat.rotation.y = 0.15;
    g.add(boat);
    boat.userData.bob = true;
  },

  hedge(g, p, r) {
    add(g, lumpy(box(3.2, 1.3, 1.2), 0.3, r), p.c[0], 0, 0.65, 0);
    add(g, lumpy(box(3.0, 0.3, 1.0), 0.2, r), p.c[1], 0, 1.35, 0);
  },

  palm(g, p, r) {
    const [trunk, leaf, deep] = p.c;
    const lean = 0.18 + r() * 0.2;
    let x = 0;
    let y = 0;
    for (let i = 0; i < 6; i++) {
      add(g, cyl(0.19 - i * 0.015, 0.24 - i * 0.015, 0.95, 6), i % 2 ? trunk : "#8a5a2b", x, y + 0.45, 0, 0, 0, -lean * (i / 6));
      x += Math.sin(lean * (i / 6)) * 0.9;
      y += 0.9;
    }
    for (let i = 0; i < 7; i++) {
      const pivot = new THREE.Group();
      pivot.position.set(x, y, 0);
      pivot.rotation.y = (i / 7) * Math.PI * 2 + r() * 0.4;
      g.add(pivot);
      const droop = 0.25 + r() * 0.3;
      const frond = add(pivot, new THREE.ConeGeometry(0.45, 2.6, 4), i % 2 ? leaf : deep, 1.25 * Math.cos(droop), -1.25 * Math.sin(droop), 0, 0, 0, -Math.PI / 2 - droop);
      frond.scale.set(1, 1, 0.25);
    }
    for (let i = 0; i < 3; i++) add(g, new THREE.IcosahedronGeometry(0.16, 0), "#7c5530", x + (i - 1) * 0.2, y - 0.2, (i % 2) * 0.2);
  },

  umbrella(g, p) {
    const [a, b] = p.c;
    add(g, cyl(0.05, 0.05, 2.6, 5), "#fff7ed", 0, 1.3, 0);
    add(g, striped(new THREE.ConeGeometry(1.7, 0.7, 10, 1), a, b, 10), vertexMat, 0, 2.55, 0);
  },

  towel(g, p) {
    const [a, b] = p.c;
    for (let i = 0; i < 5; i++) add(g, box(0.36, 0.03, 1.1), i % 2 ? b : a, -0.72 + i * 0.36, 0.02, 0);
  },

  crate(g, p) {
    const [wood, dark] = p.c;
    add(g, box(1, 1, 1), wood, 0, 0.5, 0);
    add(g, box(1.02, 0.12, 1.02), dark, 0, 0.94, 0);
    add(g, box(1.02, 0.12, 1.02), dark, 0, 0.06, 0);
    add(g, box(0.12, 1.02, 1.04), dark, 0, 0.5, 0, 0, 0, 0.78);
  },

  rock(g, p, r) {
    const rock = add(g, lumpy(new THREE.DodecahedronGeometry(0.9, 1), 0.35, r), r() < 0.5 ? p.c[0] : p.c[1], 0, 0.35, 0);
    rock.scale.set(1, 0.75, 1.1);
    if (r() < 0.5) add(g, lumpy(new THREE.DodecahedronGeometry(0.45, 0), 0.2, r), p.c[1], 0.8, 0.15, 0.3);
  },

  bush(g, p, r) {
    for (let i = 0; i < 4; i++) {
      const a = r() * Math.PI * 2;
      const d = i === 0 ? 0 : 0.45;
      add(g, lumpy(new THREE.IcosahedronGeometry(0.55 - i * 0.05, 0), 0.2, r), i % 2 ? p.c[1] : p.c[0], Math.cos(a) * d, 0.5 + r() * 0.25, Math.sin(a) * d);
    }
  },

  flowers(g, p, r) {
    for (let i = 0; i < 6; i++) {
      const x = (r() - 0.5) * 1.2;
      const z = (r() - 0.5) * 1.2;
      const h = 0.25 + r() * 0.2;
      add(g, cyl(0.02, 0.02, h, 4), p.c[1], x, h / 2, z);
      add(g, new THREE.IcosahedronGeometry(0.11, 0), p.c[0], x, h, z);
      add(g, new THREE.IcosahedronGeometry(0.05, 0), "#facc15", x, h + 0.08, z);
    }
  },

  bench(g, p) {
    const [wood, iron] = p.c;
    add(g, box(1.8, 0.1, 0.5), wood, 0, 0.45, 0);
    add(g, box(1.8, 0.45, 0.08), wood, 0, 0.75, -0.24);
    for (const x of [-0.75, 0.75]) add(g, box(0.08, 0.45, 0.5), iron, x, 0.22, 0);
  },

  table(g, p) {
    const [top, accent] = p.c;
    add(g, cyl(0.55, 0.55, 0.06, 10), top, 0, 0.75, 0);
    add(g, cyl(0.05, 0.05, 0.75, 5), "#374151", 0, 0.37, 0);
    add(g, cyl(0.25, 0.25, 0.03, 8), "#374151", 0, 0.02, 0);
    for (const a of [0.4, Math.PI + 0.4]) {
      add(g, box(0.4, 0.06, 0.4), accent, Math.cos(a) * 0.8, 0.45, Math.sin(a) * 0.8);
      add(g, box(0.4, 0.4, 0.06), accent, Math.cos(a) * 1.0, 0.66, Math.sin(a) * 1.0, 0, -a + Math.PI / 2);
      add(g, cyl(0.03, 0.03, 0.45, 4), "#374151", Math.cos(a) * 0.8, 0.22, Math.sin(a) * 0.8);
    }
    add(g, new THREE.IcosahedronGeometry(0.08, 0), "#f472b6", 0, 0.86, 0);
  },

  lamp(g, p) {
    const [iron, glow] = p.c;
    add(g, cyl(0.06, 0.09, 2.6, 6), iron, 0, 1.3, 0);
    add(g, box(0.36, 0.42, 0.36), mat(glow, true), 0, 2.75, 0);
    add(g, new THREE.ConeGeometry(0.3, 0.25, 4), iron, 0, 3.08, 0, 0, Math.PI / 4);
  },

  barrel(g, p) {
    const [wood, hoop] = p.c;
    add(g, cyl(0.42, 0.42, 1.0, 9), wood, 0, 0.5, 0);
    for (const y of [0.18, 0.82]) add(g, cyl(0.44, 0.44, 0.07, 9), hoop, 0, y, 0);
  },

  sandcastle(g, p) {
    const [sand, flag] = p.c;
    add(g, box(1.3, 0.45, 1.3), sand, 0, 0.22, 0);
    for (const [x, z] of [[-0.55, -0.55], [0.55, -0.55], [-0.55, 0.55], [0.55, 0.55]]) {
      add(g, cyl(0.22, 0.26, 0.75, 6), sand, x, 0.37, z);
      add(g, new THREE.ConeGeometry(0.26, 0.3, 6), sand, x, 0.9, z);
    }
    add(g, cyl(0.3, 0.35, 0.9, 6), sand, 0, 0.7, 0);
    add(g, cyl(0.015, 0.015, 0.5, 3), "#374151", 0, 1.4, 0);
    add(g, box(0.25, 0.14, 0.02), flag, 0.13, 1.55, 0);
  },
};

export type World = {
  group: THREE.Group;
  sea: THREE.Mesh | null;
  ceilings: THREE.Object3D[];
  update: (t: number) => void;
};

export const buildWorld = (data: SceneData): World => {
  const group = new THREE.Group();
  const r = random(data.seed);
  const R = data.radius;

  const sand = add(group, lumpy(cyl(R + 0.4, R + 1.2, 1.2, 48), 0.25, r), SAND, 0, -0.6, 0);
  const top = sand.geometry.attributes.position;
  for (let i = 0; i < top.count; i++) if (top.getY(i) > 0.3) top.setY(i, 0.6);
  sand.geometry.computeVertexNormals();
  add(group, cyl(R + 1.2, R + 7, 3, 40), "#e2c08a", 0, -2.7, 0);
  add(group, cyl(data.grass, data.grass + 0.5, 0.06, 40), GRASS, 0, 0.0, 0);
  add(group, cyl(data.grass - 4, data.grass - 4, 0.065, 32), "#7ab45a", 0, 0.0, 0);

  const tufts = new THREE.InstancedMesh(new THREE.ConeGeometry(0.08, 0.3, 3), mat("#5fa046"), 260);
  const m = new THREE.Matrix4();
  for (let i = 0; i < 260; i++) {
    const a = r() * Math.PI * 2;
    const d = Math.sqrt(r()) * (data.grass - 0.4);
    m.compose(
      new THREE.Vector3(Math.cos(a) * d, 0.12, Math.sin(a) * d),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, r() * 3, (r() - 0.5) * 0.4)),
      new THREE.Vector3(1, 0.6 + r() * 0.8, 1),
    );
    tufts.setMatrixAt(i, m);
  }
  group.add(tufts);

  const shells = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.09, 0), mat("#fde2e4"), 70);
  for (let i = 0; i < 70; i++) {
    const a = r() * Math.PI * 2;
    const d = data.grass + 1 + r() * (R - data.grass - 1.5);
    m.compose(new THREE.Vector3(Math.cos(a) * d, 0.03, Math.sin(a) * d), new THREE.Quaternion(), new THREE.Vector3(1, 0.5, 1));
    shells.setMatrixAt(i, m);
  }
  group.add(shells);

  const seaGeometry = new THREE.PlaneGeometry(220, 220, 70, 70).toNonIndexed();
  seaGeometry.rotateX(-Math.PI / 2);
  const sea = new THREE.Mesh(
    seaGeometry,
    new THREE.MeshLambertMaterial({ color: "#5cc6c9", flatShading: true, transparent: true, opacity: 0.85 }),
  );
  sea.position.y = -0.3;
  sea.receiveShadow = true;
  group.add(sea);
  const rest = Float32Array.from(seaGeometry.attributes.position.array as Float32Array);

  const bobbers: THREE.Object3D[] = [];

  for (const p of data.props) {
    const g = new THREE.Group();
    g.position.set(p.x, p.y, p.z);
    g.rotation.y = p.kind === "cafe" ? Math.atan2(-p.x, -p.z) : p.rot;
    g.userData.prop = p.id;

    if (p.kind === "statue") {
      const statue = new Flamingo("");
      statue.setSkin({ pattern: [p.c[0], p.c[0]], faces: {} }, 0);
      g.add(statue.group);
    } else {
      builders[p.kind]?.(g, p, random(data.seed + p.x * 1000 + p.z));
      if (p.s !== 1) g.scale.setScalar(p.s);
    }

    g.traverse((o) => {
      o.userData.prop = p.id;
      if (o.userData.bob) bobbers.push(o);
    });
    group.add(g);
  }

  const clouds = new THREE.Group();
  for (let i = 0; i < 9; i++) {
    const cloud = new THREE.Group();
    for (let k = 0; k < 4; k++) {
      const puff = new THREE.Mesh(lumpy(new THREE.IcosahedronGeometry(2 + r() * 2, 0), 0.8, r), mat("#fff1f2"));
      puff.position.set(k * 2.6 - 4, r() * 1.2, (r() - 0.5) * 2);
      cloud.add(puff);
    }
    const a = (i / 9) * Math.PI * 2 + r();
    cloud.position.set(Math.cos(a) * (70 + r() * 20), 16 + r() * 14, Math.sin(a) * (70 + r() * 20));
    cloud.lookAt(0, cloud.position.y, 0);
    clouds.add(cloud);
  }
  group.add(clouds);

  const update = (t: number) => {
    const p = seaGeometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = rest[i * 3];
      const z = rest[i * 3 + 2];
      p.setY(i, Math.sin(x * 0.35 + t * 0.9) * 0.12 + Math.cos(z * 0.3 + t * 0.7) * 0.12);
    }
    p.needsUpdate = true;
    seaGeometry.computeVertexNormals();
    for (const b of bobbers) {
      b.position.y = -0.15 + Math.sin(t * 1.3) * 0.08;
      b.rotation.z = Math.sin(t * 0.9) * 0.05;
    }
    clouds.rotation.y = t * 0.004;
  };

  return { group, sea, ceilings: [], update };
};

export const walkable = (data: SceneData, x: number, z: number) =>
  Math.hypot(x, z) <= data.radius + 0.6 ||
  data.props.some((p) => {
    if (p.kind !== "pier") return false;
    const dx = x - p.x;
    const dz = z - p.z;
    const c = Math.cos(p.rot);
    const s = Math.sin(p.rot);
    return Math.abs(dx * c - dz * s) <= 6 && Math.abs(dx * s + dz * c) <= 1.4;
  });

export const pushOut = (data: SceneData, x: number, z: number, body = 0.35) => {
  for (const p of data.props) {
    if (p.r === 0 || p.y > 0) continue;
    const dx = x - p.x;
    const dz = z - p.z;
    const d = Math.hypot(dx, dz);
    const min = p.r + body;
    if (d < min && d > 0.0001) {
      x = p.x + (dx / d) * min;
      z = p.z + (dz / d) * min;
    }
  }
  return [x, z] as const;
};
