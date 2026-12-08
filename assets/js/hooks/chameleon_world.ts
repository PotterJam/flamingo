import * as THREE from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";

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

export type World = {
  group: THREE.Group;
  ceilings: THREE.Object3D[];
  update: (t: number) => void;
};
