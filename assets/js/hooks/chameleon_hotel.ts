import * as THREE from "three";
import { Flamingo, HIDER_SCALE, type Pose } from "./chameleon_flamingo";
import { add, box, cyl, lumpy, mat, random, striped, vertexMat, type World } from "./chameleon_world";

export type HotelProp = {
  id: string;
  kind: string;
  x: number;
  y: number;
  z: number;
  rot: number;
  size: [number, number, number];
  c: string[];
};

type Room = { name: string; x: [number, number]; z: [number, number]; floor: string; ceiling: boolean };

export type HotelData = {
  map: "hotel";
  seed: number;
  height: number;
  poses: Record<Pose, [number, number, number]>;
  snow: string;
  bounds: [number, number];
  rooms: Room[];
  props: HotelProp[];
};

type Builder = (g: THREE.Group, w: number, h: number, d: number, c: string[], r: () => number) => void;

const glow = (color: string) => mat(color, true);
const ball = (radius: number, detail = 0) => new THREE.IcosahedronGeometry(radius, detail);

const legs = (g: THREE.Group, w: number, d: number, h: number, color: string, inset = 0.08, t = 0.06) => {
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(g, box(t, h, t), color, sx * (w / 2 - inset), h / 2, sz * (d / 2 - inset));
};

const leaves = (g: THREE.Group, x: number, y: number, z: number, size: number, colors: string[], r: () => number) => {
  for (let i = 0; i < 5; i++) {
    const a = r() * Math.PI * 2;
    const k = i === 0 ? 0 : size * 0.45;
    add(g, lumpy(ball(size * (0.55 - i * 0.04)), size * 0.15, r), colors[i % 2], x + Math.cos(a) * k, y + r() * size * 0.4, z + Math.sin(a) * k);
  }
};
const tiled = (w: number, d: number, a: string, b: string, tile: number, planks = false) => {
  const nx = Math.max(1, Math.round(w / tile));
  const nz = planks ? 1 : Math.max(1, Math.round(d / tile));
  const g = new THREE.PlaneGeometry(w, d, nx, nz).toNonIndexed();
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  const colors = new Float32Array(p.count * 3);
  const ca = new THREE.Color(a);
  const cb = new THREE.Color(b);
  for (let f = 0; f < p.count / 3; f++) {
    const x = (p.getX(f * 3) + p.getX(f * 3 + 1) + p.getX(f * 3 + 2)) / 3;
    const z = (p.getZ(f * 3) + p.getZ(f * 3 + 1) + p.getZ(f * 3 + 2)) / 3;
    const ix = Math.floor((x + w / 2) / (w / nx));
    const iz = Math.floor((z + d / 2) / (d / nz));
    const c = (ix + iz) % 2 ? ca : cb;
    for (let k = 0; k < 3; k++) colors.set([c.r, c.g, c.b], (f * 3 + k) * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  g.computeVertexNormals();
  return g;
};

const statue = (g: THREE.Group, c: string[], r: () => number) => {
  const f = new Flamingo("", "blank");
  f.setSkin({ pattern: [c[0], c[0]], faces: {} }, 0);
  f.setPose((["stand", "perch", "tuck"] as Pose[])[Math.floor(r() * 3)]);
  f.snap();
  f.group.scale.setScalar(HIDER_SCALE);
  g.add(f.group);
};

const builders: Record<string, Builder> = {
  wall(g, w, h, d, [a, b, snow], r) {
    if (snow) add(g, lumpy(box(w, 0.14, d + 0.12), 0.05, r), snow, 0, h + 0.06, 0);
    add(g, box(w, h, d / 2), a, 0, h / 2, d / 4);
    add(g, box(w, h, d / 2), b, 0, h / 2, -d / 4);
    add(g, box(w, 0.14, d + 0.04), "#fff7ed", 0, h - 0.07, 0);
    add(g, box(w, 0.16, d + 0.04), "#fff7ed", 0, 0.08, 0);
  },
  desk(g, w, h, d, [front, top, trim]) {
    add(g, box(w, h - 0.08, d), front, 0, (h - 0.08) / 2, 0);
    add(g, box(w + 0.1, 0.08, d + 0.1), top, 0, h - 0.04, 0);
    for (let i = 0; i < 4; i++) add(g, box(0.06, h - 0.2, 0.02), trim, -w / 2 + (w / 4) * (i + 0.5), h / 2, d / 2 + 0.01);
    add(g, box(0.3, 0.06, 0.2), "#fde68a", 0.6, h + 0.03, 0.1);
    add(g, ball(0.1), "#facc15", 0.6, h + 0.12, 0.1);
  },
  cubbies(g, w, h, d, [wood, dark, card]) {
    add(g, box(w, h, d * 0.3), dark, 0, h / 2, -d * 0.35);
    for (let i = 0; i <= 4; i++) add(g, box(0.05, h, d), wood, -w / 2 + (w / 4) * i, h / 2, 0);
    for (let j = 0; j <= 3; j++) add(g, box(w, 0.05, d), wood, 0, (h / 3) * j, 0);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) if ((i + j) % 2) add(g, box(0.12, 0.18, 0.02), card, -w / 2 + (w / 4) * (i + 0.5), (h / 3) * (j + 0.4), d / 2 - 0.05);
  },
  neon(g, w, h, d, [pink, soft]) {
    add(g, box(w, h, d), "#1f2937", 0, 0, 0);
    const neck = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.1, -0.35, 0),
      new THREE.Vector3(0.25, 0.05, 0),
      new THREE.Vector3(0.05, 0.35, 0),
      new THREE.Vector3(-0.2, 0.3, 0),
    ]);
    add(g, new THREE.TubeGeometry(neck, 12, 0.03, 4), glow(pink), 0, 0, d / 2 + 0.03);
    add(g, ball(0.17, 1), glow(soft), -0.25, -0.3, d / 2 + 0.03).scale.set(1.4, 0.9, 0.3);
    add(g, box(0.02, 0.35, 0.02), glow(pink), -0.2, -0.6, d / 2 + 0.03);
  },
  rug(g, w, h, d, [a, b], r) {
    const y = 0.012 + r() * 0.004;
    const edge = Math.min(w, d) * 0.12;
    add(g, box(w, 0.02, d), b, 0, y, 0).castShadow = false;
    add(g, box(w - edge * 2, 0.02, d - edge * 2), a, 0, y + 0.006, 0).castShadow = false;
  },
  sofa(g, w, h, d, [cloth, dark]) {
    add(g, box(w, 0.42, d), dark, 0, 0.21, 0);
    for (let i = 0; i < 3; i++) add(g, box(w / 3 - 0.04, 0.12, d - 0.25), cloth, -w / 3 + (w / 3) * i, 0.48, 0.08);
    add(g, box(w, h - 0.42, 0.25), cloth, 0, 0.42 + (h - 0.42) / 2, -d / 2 + 0.12);
    for (const s of [-1, 1]) add(g, box(0.22, 0.62, d), cloth, s * (w / 2 - 0.11), 0.31, 0);
  },
  coffee(g, w, h, d, [gold, top]) {
    add(g, box(w, 0.06, d), top, 0, h - 0.03, 0);
    legs(g, w, d, h - 0.06, gold, 0.1, 0.05);
    add(g, box(0.35, 0.05, 0.25), "#f472b6", -0.2, h + 0.03, 0);
  },
  armchair(g, w, h, d, [cloth, dark]) {
    add(g, box(w, 0.4, d), dark, 0, 0.2, 0);
    add(g, box(w - 0.3, 0.12, d - 0.2), cloth, 0, 0.46, 0.08);
    add(g, box(w, h - 0.4, 0.22), cloth, 0, 0.4 + (h - 0.4) / 2, -d / 2 + 0.11);
    for (const s of [-1, 1]) add(g, box(0.15, 0.6, d), cloth, s * (w / 2 - 0.075), 0.3, 0);
  },
  sidetable(g, w, h, d, [gold, top]) {
    add(g, cyl(w / 2, w / 2, 0.05, 10), top, 0, h - 0.025, 0);
    add(g, cyl(0.03, 0.03, h - 0.05, 5), gold, 0, (h - 0.05) / 2, 0);
    add(g, cyl(w / 3, w / 3, 0.03, 8), gold, 0, 0.015, 0);
  },
  plant(g, w, h, d, [pot, ...leaf], r) {
    add(g, cyl(w * 0.35, w * 0.27, 0.6, 8), pot, 0, 0.3, 0);
    add(g, cyl(0.04, 0.05, h * 0.5, 4), "#78350f", 0, 0.6 + h * 0.2, 0);
    leaves(g, 0, h * 0.72, 0, w * 0.7, leaf, r);
  },
  fern(g, w, h, d, [pot, ...leaf], r) {
    add(g, cyl(w * 0.4, w * 0.3, 0.4, 8), pot, 0, 0.2, 0);
    for (let i = 0; i < 8; i++) {
      const pivot = new THREE.Group();
      pivot.position.y = 0.4;
      pivot.rotation.y = (i / 8) * Math.PI * 2 + r() * 0.3;
      g.add(pivot);
      add(pivot, new THREE.ConeGeometry(0.1, h * 0.75, 3), leaf[i % 2], 0.22, 0.25, 0, 0, 0, -0.8).scale.set(1, 1, 0.3);
    }
  },
  chandelier(g, w, h, d, [gold, glass]) {
    add(g, cyl(0.03, 0.03, h * 0.5, 4), gold, 0, h * 0.75, 0);
    add(g, new THREE.TorusGeometry(w * 0.4, 0.04, 4, 12), gold, 0, h * 0.35, 0, Math.PI / 2);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      add(g, cyl(0.05, 0.05, 0.16, 5), glass, Math.cos(a) * w * 0.4, h * 0.35 + 0.1, Math.sin(a) * w * 0.4);
      add(g, new THREE.ConeGeometry(0.05, 0.12, 5), glow("#fde68a"), Math.cos(a) * w * 0.4, h * 0.35 + 0.24, Math.sin(a) * w * 0.4);
    }
    add(g, new THREE.ConeGeometry(w * 0.25, h * 0.4, 8), gold, 0, h * 0.15, 0, Math.PI);
  },
  pendant(g, w, h, d, [gold, light]) {
    add(g, cyl(0.015, 0.015, h * 0.6, 3), "#374151", 0, h * 0.7, 0);
    add(g, new THREE.ConeGeometry(w / 2, h * 0.4, 8, 1, true), gold, 0, h * 0.25, 0);
    add(g, ball(0.09), glow(light), 0, h * 0.1, 0);
  },
  clock(g, w, h, d, [wood, face, gold]) {
    add(g, box(w, h * 0.7, d), wood, 0, h * 0.35, 0);
    add(g, box(w * 1.1, h * 0.3, d * 1.1), wood, 0, h * 0.85, 0);
    add(g, cyl(w * 0.4, w * 0.4, 0.03, 12), face, 0, h * 0.85, d * 0.56, Math.PI / 2);
    add(g, box(0.02, w * 0.3, 0.02), "#111827", 0, h * 0.88, d * 0.58);
    add(g, cyl(w * 0.15, w * 0.15, 0.02, 8), gold, 0, h * 0.35, d / 2 + 0.01, Math.PI / 2);
  },
  trolley(g, w, h, d, [gold, red, teal, brown]) {
    add(g, box(w, 0.06, d), gold, 0, 0.25, 0);
    for (const sx of [-1, 1]) {
      add(g, cyl(0.025, 0.025, h, 4), gold, sx * w / 2, h / 2, 0);
      add(g, cyl(0.1, 0.1, 0.05, 8), "#374151", sx * w / 2, 0.1, d / 2 - 0.05, Math.PI / 2);
      add(g, cyl(0.1, 0.1, 0.05, 8), "#374151", sx * w / 2, 0.1, -d / 2 + 0.05, Math.PI / 2);
    }
    add(g, cyl(0.025, 0.025, w, 4), gold, 0, h, 0, 0, 0, Math.PI / 2);
    add(g, box(0.5, 0.45, 0.3), red, -0.25, 0.5, 0);
    add(g, box(0.35, 0.55, 0.25), teal, 0.25, 0.56, 0.05);
    add(g, box(0.3, 0.3, 0.2), brown, 0.05, 0.92, -0.05);
  },
  doors(g, w, h, d, [gold, glass]) {
    for (const s of [-1, 1]) {
      add(g, box(w / 2 - 0.08, h - 0.1, d), glass, s * w / 4, h / 2, 0);
      add(g, box(0.06, h, d + 0.02), gold, s * (w / 2), h / 2, 0);
    }
    add(g, box(w, 0.08, d + 0.02), gold, 0, h, 0);
    add(g, box(0.06, h, d + 0.02), gold, 0, h / 2, 0);
  },
  window(g, w, h, d, [frame, glass]) {
    add(g, box(w, h, d), glass, 0, h / 2, 0);
    for (const y of [0, h / 2, h]) add(g, box(w + 0.08, 0.07, d + 0.03), frame, 0, y, 0);
    for (const x of [-w / 2, 0, w / 2]) add(g, box(0.07, h, d + 0.03), frame, x, h / 2, 0);
  },
  painting(g, w, h, d, [frame, a, b], r) {
    add(g, box(w, h, d), frame, 0, 0, 0);
    add(g, box(w - 0.14, h - 0.14, d), a, 0, 0, 0.01);
    add(g, ball(h * 0.18), b, (r() - 0.5) * w * 0.4, (r() - 0.5) * h * 0.2, d / 2 + 0.02).scale.set(1, 1, 0.2);
    add(g, box(w - 0.14, h * 0.15, d), "#fef3c7", 0, -h / 2 + 0.15, 0.015);
  },
  mirror(g, w, h, d, [frame, glass]) {
    add(g, ball(1, 1), frame, 0, 0, 0).scale.set(w / 2, h / 2, d);
    add(g, ball(1, 1), glass, 0, 0, 0.02).scale.set(w / 2 - 0.06, h / 2 - 0.06, d);
  },
  statue(g, w, h, d, c, r) {
    statue(g, c, r);
  },
  bar(g, w, h, d, [wood, gold, dark]) {
    add(g, box(w, h - 0.08, d), wood, 0, (h - 0.08) / 2, 0);
    add(g, box(w + 0.1, 0.08, d + 0.15), dark, 0, h - 0.04, 0.05);
    add(g, box(w, 0.06, 0.04), gold, 0, 0.25, d / 2 + 0.05);
    for (let i = 0; i < 6; i++) add(g, box(0.04, h - 0.25, 0.02), gold, -w / 2 + (w / 6) * (i + 0.5), (h - 0.08) / 2, d / 2 + 0.01);
    add(g, cyl(0.05, 0.05, 0.26, 6), "#16a34a", -1, h + 0.13, 0);
    add(g, cyl(0.07, 0.04, 0.14, 6), "#bae6fd", 0.6, h + 0.07, 0.1);
  },
  bottles(g, w, h, d, [wood, ...glass], r) {
    add(g, box(w, h, 0.05), wood, 0, h / 2, -d / 2 + 0.025);
    for (let j = 0; j < 3; j++) {
      add(g, box(w, 0.05, d), wood, 0, 0.1 + j * (h / 3), 0);
      for (let i = 0; i < 9; i++) {
        if (r() < 0.25) continue;
        const bh = 0.2 + r() * 0.15;
        add(g, cyl(0.05, 0.06, bh, 6), glass[Math.floor(r() * glass.length)], -w / 2 + (w / 9) * (i + 0.5), 0.13 + j * (h / 3) + bh / 2, 0);
      }
    }
  },
  stool(g, w, h, d, [gold, seat]) {
    add(g, cyl(w / 2, w / 2, 0.1, 10), seat, 0, h - 0.05, 0);
    add(g, cyl(0.04, 0.04, h - 0.1, 5), gold, 0, (h - 0.1) / 2, 0);
    add(g, new THREE.TorusGeometry(w * 0.35, 0.02, 3, 10), gold, 0, h * 0.35, 0, Math.PI / 2);
    add(g, cyl(w * 0.4, w * 0.45, 0.04, 10), gold, 0, 0.02, 0);
  },
  piano(g, w, h, d, [black, white]) {
    const body = new THREE.Shape();
    body.moveTo(-w / 2, -d / 2);
    body.lineTo(w / 2, -d / 2);
    body.lineTo(w / 2, d * 0.1);
    body.quadraticCurveTo(w / 2, d / 2, 0, d / 2);
    body.lineTo(-w / 2, d / 2);
    body.closePath();
    const top = new THREE.ExtrudeGeometry(body, { depth: 0.35, bevelEnabled: false, curveSegments: 4 });
    top.rotateX(Math.PI / 2);
    add(g, top, black, 0, h, 0);
    add(g, box(w, 0.06, 0.25), white, 0, h - 0.32, -d / 2 - 0.12);
    for (let i = 0; i < 7; i++) add(g, box(0.04, 0.03, 0.12), black, -w / 2 + 0.15 + i * 0.2, h - 0.27, -d / 2 - 0.16);
    for (const [x, z] of [[-w / 2 + 0.1, -d / 2 + 0.1], [w / 2 - 0.1, -d / 2 + 0.1], [-w / 2 + 0.1, d / 2 - 0.15]]) add(g, cyl(0.05, 0.04, h - 0.35, 5), black, x, (h - 0.35) / 2, z);
    add(g, box(0.06, 0.8, 0.02), black, 0.2, h + 0.4, 0.2, 0.4);
  },
  fireplace(g, w, h, d, [stone, dark, fire], r) {
    add(g, box(w, h, d), stone, 0, h / 2, 0);
    add(g, box(w * 0.55, h * 0.55, 0.1), dark, 0, h * 0.3, d / 2 + 0.01);
    add(g, box(w + 0.2, 0.12, d + 0.15), stone, 0, h + 0.06, 0.05);
    for (let i = 0; i < 3; i++) add(g, new THREE.ConeGeometry(0.12, 0.35 + r() * 0.15, 4), glow(i % 2 ? fire : "#facc15"), (i - 1) * 0.2, 0.3, d / 2 + 0.05);
    add(g, box(0.35, 0.25, 0.08), "#d4a72c", 0.5, h + 0.24, 0.1);
  },
  bookshelf(g, w, h, d, [wood, ...books], r) {
    add(g, box(w, h, 0.05), wood, 0, h / 2, -d / 2 + 0.025);
    for (const s of [-1, 1]) add(g, box(0.06, h, d), wood, s * (w / 2 - 0.03), h / 2, 0);
    for (let j = 0; j < 5; j++) {
      const y = 0.05 + j * (h / 5);
      add(g, box(w, 0.05, d), wood, 0, y, 0);
      let x = -w / 2 + 0.1;
      while (x < w / 2 - 0.15) {
        const bw = 0.06 + r() * 0.06;
        const bh = h / 5 - 0.12 - r() * 0.1;
        add(g, box(bw, bh, d * 0.75), books[Math.floor(r() * books.length)], x + bw / 2, y + 0.025 + bh / 2, 0, 0, 0, r() < 0.1 ? 0.2 : 0);
        x += bw + 0.01;
      }
    }
  },
  floorlamp(g, w, h, d, [gold, light]) {
    add(g, cyl(0.15, 0.18, 0.04, 8), gold, 0, 0.02, 0);
    add(g, cyl(0.025, 0.025, h - 0.3, 4), gold, 0, (h - 0.3) / 2, 0);
    add(g, cyl(w * 0.3, w / 2, 0.35, 8, ), light, 0, h - 0.17, 0);
    add(g, ball(0.06), glow("#fde68a"), 0, h - 0.3, 0);
  },
  tablelamp(g, w, h, d, [gold, light]) {
    add(g, ball(w * 0.3, 0), gold, 0, h * 0.2, 0);
    add(g, cyl(0.02, 0.02, h * 0.3, 4), gold, 0, h * 0.45, 0);
    add(g, cyl(w * 0.3, w / 2, h * 0.4, 8), glow(light), 0, h * 0.8, 0);
  },
  pool(g, w, h, d, [water, rim]) {
    for (const s of [-1, 1]) {
      add(g, box(w + 0.6, 0.12, 0.3), rim, 0, 0.06, s * (d / 2 + 0.15));
      add(g, box(0.3, 0.12, d), rim, s * (w / 2 + 0.15), 0.06, 0);
    }
    add(g, tiled(w, d, water, "#e0f2fe", 0.8), vertexMat, 0, 0.03, 0);
  },
  ring(g, w, h, d, [pink]) {
    add(g, new THREE.TorusGeometry(w * 0.35, w * 0.15, 6, 12), pink, 0, 0.12, 0, Math.PI / 2, 0, 0.06);
    add(g, ball(0.08), pink, w * 0.3, 0.3, 0).scale.set(1, 2, 1);
  },
  lounger(g, w, h, d, [frame, pad, snow], r) {
    add(g, lumpy(box(w, 0.1, d * 0.6), 0.04, r), snow, 0, h * 0.6 + 0.08, d * 0.15);
    add(g, box(w, 0.08, d * 0.65), pad, 0, h * 0.6, d * 0.15);
    const back = add(g, box(w, 0.08, d * 0.4), pad, 0, h * 0.85, -d * 0.32, -0.6);
    back.position.y += 0.05;
    legs(g, w, d * 0.9, h * 0.55, frame, 0.06, 0.05);
    add(g, box(w + 0.04, 0.04, d * 0.9), frame, 0, h * 0.55, 0);
  },
  parasol(g, w, h, d, [a, b, snow]) {
    add(g, new THREE.ConeGeometry(w * 0.36, 0.3, 10, 1), snow, 0, h + 0.12, 0);
    add(g, cyl(0.04, 0.04, h, 5), "#fff7ed", 0, h / 2, 0);
    add(g, cyl(0.25, 0.3, 0.12, 8), "#9ca3af", 0, 0.06, 0);
    add(g, striped(new THREE.ConeGeometry(w / 2, 0.6, 10, 1), a, b, 10), vertexMat, 0, h - 0.1, 0);
  },
  planter(g, w, h, d, [stone, ...leaf], r) {
    add(g, box(w, h * 0.5, d), stone, 0, h * 0.25, 0);
    for (let i = 0; i < 5; i++) leaves(g, -w / 2 + (w / 5) * (i + 0.5), h * 0.6, 0, 0.5, leaf, r);
  },
  towels(g, w, h, d, [white, ...stripes]) {
    for (let i = 0; i < 4; i++) {
      add(g, box(w - i * 0.05, h / 4 - 0.02, d), i % 2 ? white : stripes[Math.floor(i / 2) % stripes.length], 0, (h / 4) * (i + 0.5), 0, 0, i * 0.08);
    }
  },
  towelshelf(g, w, h, d, [white, ...stripes]) {
    for (const s of [-1, 1]) add(g, box(0.05, h, d), white, s * (w / 2 - 0.025), h / 2, 0);
    for (let j = 0; j < 4; j++) {
      const y = 0.05 + j * (h / 4);
      add(g, box(w, 0.04, d), white, 0, y, 0);
      if (j < 3) for (let i = 0; i < 2; i++) add(g, box(w / 2 - 0.08, 0.22, d - 0.08), stripes[(i + j) % stripes.length], -w / 4 + (w / 2) * i, y + 0.13, 0);
    }
  },
  ball(g, w, h, d, c) {
    const b = ball(w / 2, 1).toNonIndexed();
    const p = b.attributes.position;
    const colors = new Float32Array(p.count * 3);
    for (let f = 0; f < p.count / 3; f++) {
      const x = p.getX(f * 3) + p.getX(f * 3 + 1) + p.getX(f * 3 + 2);
      const z = p.getZ(f * 3) + p.getZ(f * 3 + 1) + p.getZ(f * 3 + 2);
      const col = new THREE.Color(c[Math.floor(((Math.atan2(z, x) + Math.PI) / (Math.PI * 2)) * c.length) % c.length]);
      for (let k = 0; k < 3; k++) colors.set([col.r, col.g, col.b], (f * 3 + k) * 3);
    }
    b.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    add(g, b, vertexMat, 0, w / 2, 0);
  },
  console(g, w, h, d, [wood, gold]) {
    add(g, box(w, 0.08, d), wood, 0, h - 0.04, 0);
    add(g, box(w - 0.1, 0.15, d - 0.05), wood, 0, h - 0.16, 0);
    legs(g, w, d, h - 0.08, gold, 0.06, 0.05);
  },
  vase(g, w, h, d, [color]) {
    const points = [0, 0.3, 0.5, 0.45, 0.25, 0.3].map((r, i) => new THREE.Vector2(r * w, (i / 5) * h));
    add(g, new THREE.LatheGeometry(points, 8), color);
    for (let i = 0; i < 3; i++) add(g, ball(0.07), ["#f472b6", "#facc15", "#fff7ed"][i], (i - 1) * 0.08, h + 0.08, 0);
  },
  icemaker(g, w, h, d, [metal, blue]) {
    add(g, box(w, h, d), metal, 0, h / 2, 0);
    add(g, box(w * 0.7, h * 0.3, 0.02), blue, 0, h * 0.7, d / 2 + 0.01);
    add(g, box(w * 0.5, 0.06, 0.05), "#374151", 0, h * 0.4, d / 2 + 0.03);
  },
  cart(g, w, h, d, [metal, white, pink]) {
    for (const y of [0.25, 0.65, h]) add(g, box(w, 0.04, d), metal, 0, y, 0);
    legs(g, w, d, h, metal, 0.03, 0.04);
    add(g, box(w * 0.4, 0.3, d * 0.8), white, -w * 0.25, 0.82, 0);
    add(g, box(w * 0.35, 0.25, d * 0.7), pink, w * 0.25, 0.4, 0);
    add(g, cyl(0.07, 0.07, 0.03, 8), "#374151", -w / 2 + 0.05, 0.07, d / 2 - 0.05, Math.PI / 2);
  },
  bed(g, w, h, d, [sheet, blanket, wood, pillow]) {
    add(g, box(w, 0.3, d), wood, 0, 0.2, 0);
    add(g, box(w - 0.06, 0.25, d - 0.1), sheet, 0, 0.47, 0.02);
    add(g, box(w + 0.02, 0.1, d * 0.6), blanket, 0, 0.6, d * 0.2);
    add(g, box(w + 0.02, 0.25, 0.04), blanket, 0, 0.47, d / 2 - 0.0);
    for (const s of [-1, 1]) add(g, box(w * 0.4, 0.15, 0.4), pillow, s * w * 0.22, 0.66, -d / 2 + 0.35, 0.2);
    add(g, box(w + 0.1, h + 0.2, 0.12), wood, 0, (h + 0.2) / 2, -d / 2 - 0.06);
    legs(g, w, d, 0.06, wood, 0.08, 0.08);
  },
  nightstand(g, w, h, d, [wood, gold]) {
    add(g, box(w, h, d), wood, 0, h / 2, 0);
    add(g, box(w - 0.08, 0.02, 0.02), gold, 0, h * 0.6, d / 2 + 0.01);
  },
  wardrobe(g, w, h, d, [wood, dark, gold]) {
    add(g, box(w, h, d), wood, 0, h / 2, 0);
    add(g, box(w + 0.1, 0.1, d + 0.1), dark, 0, h + 0.05, 0);
    add(g, box(0.02, h - 0.2, 0.02), dark, 0, h / 2, d / 2 + 0.01);
    for (const s of [-1, 1]) add(g, ball(0.04), gold, s * 0.08, h * 0.55, d / 2 + 0.03);
    legs(g, w, d, 0.1, dark, 0.06, 0.06);
  },
  writingdesk(g, w, h, d, [wood, dark]) {
    add(g, box(w, 0.06, d), wood, 0, h - 0.03, 0);
    add(g, box(w * 0.35, 0.2, d - 0.06), dark, w * 0.3, h - 0.16, 0);
    legs(g, w, d, h - 0.06, dark, 0.05, 0.05);
    add(g, box(0.3, 0.02, 0.22), "#fff7ed", -0.2, h + 0.01, 0.05);
  },
  chair(g, w, h, d, [wood, seat]) {
    add(g, box(w, 0.06, d), seat, 0, 0.45, 0);
    legs(g, w, d, 0.45, wood, 0.04, 0.04);
    add(g, box(w, h - 0.45, 0.05), wood, 0, 0.45 + (h - 0.45) / 2, -d / 2 + 0.03);
  },
  curtains(g, w, h, d, [cloth, gold]) {
    add(g, cyl(0.03, 0.03, w + 0.2, 5), gold, 0, h - 0.1, 0, 0, 0, Math.PI / 2);
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++) add(g, box(0.18, h - 0.15, 0.12), cloth, s * (w / 2 - 0.1 - i * 0.16), (h - 0.15) / 2, (i % 2) * 0.06);
    }
  },
  suitcase(g, w, h, d, [color, gold]) {
    add(g, box(w, h, d), color, 0, h / 2, 0);
    add(g, box(0.04, h + 0.01, d + 0.01), gold, -w * 0.25, h / 2, 0);
    add(g, box(0.04, h + 0.01, d + 0.01), gold, w * 0.25, h / 2, 0);
    add(g, box(0.22, 0.05, 0.05), "#374151", 0, h + 0.03, 0);
  },
  bathtub(g, w, h, d, [white, gold]) {
    add(g, box(w, h * 0.3, d), white, 0, h * 0.15 + 0.12, 0);
    for (const s of [-1, 1]) {
      add(g, box(w, h * 0.7, 0.1), white, 0, h * 0.65, s * (d / 2 - 0.05));
      add(g, box(0.1, h * 0.7, d), white, s * (w / 2 - 0.05), h * 0.65, 0);
    }
    add(g, box(w - 0.2, 0.02, d - 0.2), "#bae6fd", 0, h * 0.8, 0);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(g, ball(0.07), gold, sx * (w / 2 - 0.12), 0.06, sz * (d / 2 - 0.12));
    add(g, cyl(0.025, 0.025, 0.3, 4), gold, w / 2 - 0.12, h + 0.1, 0);
  },
  toilet(g, w, h, d, [white, grey]) {
    add(g, cyl(w * 0.4, w * 0.3, 0.4, 8), white, 0, 0.2, d * 0.1);
    add(g, cyl(w * 0.45, w * 0.45, 0.05, 10), grey, 0, 0.42, d * 0.1);
    add(g, box(w, 0.4, 0.2), white, 0, 0.6, -d / 2 + 0.1);
  },
  vanity(g, w, h, d, [white, teal, gold]) {
    add(g, box(w, h - 0.06, d), teal, 0, (h - 0.06) / 2, 0);
    add(g, box(w + 0.05, 0.06, d + 0.05), white, 0, h - 0.03, 0);
    add(g, cyl(0.18, 0.12, 0.1, 10), white, 0, h + 0.05, 0.02);
    add(g, cyl(0.02, 0.02, 0.2, 4), gold, 0, h + 0.1, -d / 2 + 0.1);
  },
  basket(g, w, h, d, [straw]) {
    add(g, cyl(w / 2, w * 0.4, h, 8), straw, 0, h / 2, 0);
    add(g, ball(w * 0.35, 0), "#fff7ed", 0, h, 0).scale.set(1, 0.5, 1);
  },
  counter(g, w, h, d, [white, teal, stone]) {
    add(g, box(w, h - 0.05, d), teal, 0, (h - 0.05) / 2, 0);
    add(g, box(w + 0.04, 0.05, d + 0.04), stone, 0, h - 0.025, 0);
    for (let i = 0; i < 4; i++) add(g, box(0.25, 0.03, 0.03), white, -w / 2 + (w / 4) * (i + 0.5), h * 0.7, d / 2 + 0.02);
    add(g, box(0.5, 0.04, 0.35), "#9ca3af", -w / 4, h + 0.0, 0);
  },
  stove(g, w, h, d, [black, metal]) {
    add(g, box(w, h, d), metal, 0, h / 2, 0);
    add(g, box(w * 0.8, h * 0.4, 0.02), black, 0, h * 0.35, d / 2 + 0.01);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(g, cyl(0.1, 0.1, 0.02, 8), black, sx * w / 4, h + 0.01, sz * d / 4);
    add(g, cyl(0.15, 0.13, 0.18, 8), "#ef4444", w / 4, h + 0.1, d / 4);
  },
  fridge(g, w, h, d, [color, handle]) {
    add(g, box(w, h, d), color, 0, h / 2, 0);
    add(g, box(w + 0.01, 0.02, d + 0.01), "#9d174d", 0, h * 0.65, 0);
    for (const y of [h * 0.4, h * 0.82]) add(g, box(0.04, 0.3, 0.05), handle, w / 2 - 0.12, y, d / 2 + 0.03);
  },
  openshelf(g, w, h, d, [wood, ...things], r) {
    for (const y of [0, h * 0.55]) {
      add(g, box(w, 0.05, d), wood, 0, y, 0);
      for (let i = 0; i < 6; i++) {
        if (r() < 0.3) continue;
        const k = things[Math.floor(r() * things.length)];
        if (r() < 0.5) add(g, cyl(0.1, 0.1, 0.25, 7), k, -w / 2 + (w / 6) * (i + 0.5), y + 0.15, 0);
        else add(g, ball(0.12, 0), k, -w / 2 + (w / 6) * (i + 0.5), y + 0.14, 0);
      }
    }
  },
  island(g, w, h, d, [teal, top]) {
    add(g, box(w, h - 0.06, d), teal, 0, (h - 0.06) / 2, 0);
    add(g, box(w + 0.15, 0.06, d + 0.15), top, 0, h - 0.03, 0);
    add(g, ball(0.12, 0), "#facc15", 0.4, h + 0.1, 0.1);
    add(g, ball(0.12, 0), "#ef4444", 0.6, h + 0.1, -0.1);
    add(g, cyl(0.25, 0.18, 0.12, 8), "#fff7ed", 0.5, h + 0.05, 0);
  },
  crate(g, w, h, d, [wood, dark]) {
    add(g, box(w, h, d), wood, 0, h / 2, 0);
    add(g, box(w + 0.02, 0.1, d + 0.02), dark, 0, h - 0.06, 0);
    add(g, box(w + 0.02, 0.1, d + 0.02), dark, 0, 0.06, 0);
    add(g, box(0.1, h + 0.02, d + 0.04), dark, 0, h / 2, 0, 0, 0, 0.78);
  },
  sack(g, w, h, d, [cloth], r) {
    add(g, lumpy(ball(1, 1), 0.15, r), cloth, 0, h * 0.45, 0).scale.set(w / 2, h / 2, d / 2);
    add(g, cyl(0.06, 0.1, 0.15, 5), cloth, 0, h * 0.95, 0);
  },
  snowman(g, w, h, d, [snow, coal, carrot, scarf], r) {
    const sizes = [w * 0.5, w * 0.36, w * 0.26];
    let y = 0;
    for (const [i, s] of sizes.entries()) {
      y += i ? s * 0.8 : s * 0.9;
      add(g, lumpy(ball(s, 1), s * 0.06, r), snow, 0, y, 0);
      if (i < 2) y += s * 0.8;
    }
    const head = y;
    for (const s of [-1, 1]) add(g, ball(0.035), coal, s * 0.08, head + 0.05, sizes[2] * 0.9);
    add(g, new THREE.ConeGeometry(0.04, 0.25, 6), carrot, 0, head, sizes[2] + 0.1, Math.PI / 2);
    add(g, new THREE.TorusGeometry(sizes[1] * 0.75, 0.06, 4, 12), scarf, 0, head - sizes[2] * 0.85, 0, Math.PI / 2);
    for (let i = 0; i < 3; i++) add(g, ball(0.035), coal, 0, sizes[0] * 1.8 + 0.08 + i * 0.12, sizes[1] * 0.95);
    for (const s of [-1, 1]) add(g, cyl(0.02, 0.025, w * 0.6, 3), "#78350f", s * (sizes[1] + w * 0.2), sizes[0] * 1.8 + sizes[1] * 0.8, 0, 0, 0, s * 1.1);
  },
  drift(g, w, h, d, [snow], r) {
    add(g, lumpy(ball(1, 1), 0.2, r), snow, 0, 0, 0).scale.set(w / 2, h, d / 2);
  },
  xmastree(g, w, h, d, [dark, light, red, gold, white], r) {
    add(g, cyl(0.12, 0.25, 0.3, 8), red, 0, 0.15, 0);
    const tiers: [number, number, number][] = [[w * 1.05, 0.3, h * 0.42], [w * 0.8, h * 0.33, h * 0.36], [w * 0.55, h * 0.58, h * 0.3]];
    for (const [i, [radius, base, tall]] of tiers.entries()) {
      add(g, new THREE.ConeGeometry(radius, tall, 9), i % 2 ? light : dark, 0, base + tall / 2, 0);
      for (let k = 0; k < 7; k++) {
        const a = r() * Math.PI * 2;
        const up = r() * 0.6;
        const out = radius * (1 - up) + 0.03;
        add(g, ball(0.06), k % 3 === 2 ? glow(white) : k % 2 ? gold : red, Math.cos(a) * out, base + up * tall, Math.sin(a) * out);
      }
    }
    add(g, new THREE.OctahedronGeometry(0.16), glow(gold), 0, h - 0.05, 0);
  },
  gift(g, w, h, d, [paper, ribbon]) {
    add(g, box(w, h, d), paper, 0, h / 2, 0);
    add(g, box(w + 0.02, h + 0.02, 0.08), ribbon, 0, h / 2, 0);
    add(g, box(0.08, h + 0.02, d + 0.02), ribbon, 0, h / 2, 0);
    for (const s of [-1, 1]) add(g, ball(0.08, 0), ribbon, s * 0.07, h + 0.05, 0).scale.set(1, 0.6, 0.5);
  },
  wreath(g, w, h, d, [green, red]) {
    add(g, new THREE.TorusGeometry(w * 0.35, w * 0.13, 5, 14), green, 0, 0, 0);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      add(g, ball(0.045), red, Math.cos(a) * w * 0.35, Math.sin(a) * w * 0.35, w * 0.1);
    }
    add(g, ball(0.1, 0), red, 0, -w * 0.36, w * 0.12).scale.set(1.6, 0.8, 0.5);
  },
  dtable(g, w, h, d, [wood]) {
    add(g, box(w, 0.07, d), wood, 0, h - 0.035, 0);
    legs(g, w, d, h - 0.07, wood, 0.08, 0.07);
    add(g, cyl(0.12, 0.12, 0.02, 8), "#fff7ed", -0.35, h + 0.01, 0);
    add(g, cyl(0.12, 0.12, 0.02, 8), "#fff7ed", 0.35, h + 0.01, 0);
    add(g, cyl(0.05, 0.06, 0.25, 6), "#f472b6", 0, h + 0.12, 0);
  },
};
const solid = (p: HotelProp) => p.size[1] > 0.06 && p.kind !== "pool" && p.kind !== "ring";

const snowfall = (data: HotelData, r: () => number) => {
  const [bx, bz] = data.bounds;
  const top = 12;
  const open = data.rooms.filter((room) => !room.ceiling);
  const indoors = (x: number, z: number) => Math.abs(x) < bx + 0.5 && Math.abs(z) < bz + 0.5;
  const count = 3600;
  const base = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    let x: number;
    let z: number;
    if (i % 3 === 0) {
      const room = open[i % open.length];
      x = room.x[0] + r() * (room.x[1] - room.x[0]);
      z = room.z[0] + r() * (room.z[1] - room.z[0]);
    } else {
      do {
        x = (r() - 0.5) * (bx + 30) * 2;
        z = (r() - 0.5) * (bz + 30) * 2;
      } while (indoors(x, z));
    }
    base.set([x, r() * top, z], i * 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(base.slice(), 3));
  const dot = document.createElement("canvas");
  dot.width = dot.height = 32;
  const ctx = dot.getContext("2d")!;
  const fade = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
  fade.addColorStop(0, "#ffffff");
  fade.addColorStop(0.5, "rgba(255,255,255,0.9)");
  fade.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, 32, 32);
  const flakes = new THREE.Points(
    geometry,
    new THREE.PointsMaterial({ color: data.snow, size: 0.18, map: new THREE.CanvasTexture(dot), transparent: true, depthWrite: false }),
  );
  flakes.raycast = () => {};
  flakes.frustumCulled = false;
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const p = geometry.attributes.position as THREE.BufferAttribute;
  const update = (t: number) => {
    if (still) return;
    for (let i = 0; i < count; i++) {
      const k = i * 3;
      const speed = 0.6 + (i % 7) * 0.08;
      p.array[k] = base[k] + Math.sin(t * 0.7 + i) * 0.35;
      p.array[k + 1] = top - ((top - base[k + 1] + t * speed) % top);
      p.array[k + 2] = base[k + 2] + Math.cos(t * 0.5 + i * 1.3) * 0.25;
    }
    p.needsUpdate = true;
  };
  return { flakes, update };
};

export const buildHotel = (data: HotelData): World => {
  const group = new THREE.Group();
  const [bx, bz] = data.bounds;
  const H = data.height;
  const r = random(data.seed);

  add(group, new THREE.CircleGeometry(90, 24).rotateX(-Math.PI / 2), data.snow, 0, -0.06, 0).castShadow = false;
  add(group, box(bx * 2 + 1.6, 0.3, bz * 2 + 1.6), "#e2e8f0", 0, -0.2, 0);

  group.add(new THREE.AmbientLight("#fff1f2", 0.45));
  const ceilings: THREE.Object3D[] = [];
  const tiles: Record<string, [string, number, boolean]> = {
    lobby: ["#f9d5e5", 1.0, false],
    lounge: ["#7a4e26", 0.45, true],
    kitchen: ["#d6d3d1", 0.6, false],
    spa: ["#dbeafe", 0.5, false],
  };
  for (const room of data.rooms) {
    const w = room.x[1] - room.x[0];
    const d = room.z[1] - room.z[0];
    const cx = (room.x[0] + room.x[1]) / 2;
    const cz = (room.z[0] + room.z[1]) / 2;
    const tile = tiles[room.name];
    const floor = tile ? add(group, tiled(w, d, room.floor, tile[0], tile[1], tile[2]), vertexMat, cx, 0, cz) : add(group, box(w, 0.02, d), room.floor, cx, 0, cz);
    floor.castShadow = false;
    floor.userData.surface = room.name;
    if (room.ceiling) {
      const ceiling = add(group, box(w, 0.1, d), mat("#f3e3d3", true), cx, H + 0.05, cz);
      ceiling.castShadow = false;
      ceilings.push(ceiling);
    }
  }

  for (const p of data.props) {
    const g = new THREE.Group();
    g.position.set(p.x, p.y, p.z);
    g.rotation.y = p.rot;
    const [w, h, d] = p.size;
    (builders[p.kind] ?? ((g: THREE.Group) => add(g, box(w, h, d), p.c[0], 0, h / 2, 0)))(g, w, h, d, p.c, random(data.seed + p.x * 1000 + p.z));
    g.traverse((o) => (o.userData.prop = p.id));
    group.add(g);
  }

  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + r() * 0.2;
    const tree = new THREE.Group();
    add(tree, cyl(0.15, 0.22, 1.2, 6), "#78350f", 0, 0.6, 0);
    for (let k = 0; k < 3; k++) {
      const radius = 2.2 - k * 0.55;
      const y = 1 + k * 1.5;
      add(tree, new THREE.ConeGeometry(radius, 2.4, 8), k % 2 ? "#15803d" : "#166534", 0, y + 1.2, 0);
      add(tree, new THREE.ConeGeometry(radius * 0.6, 1.1, 8), data.snow, 0, y + 1.86, 0);
    }
    tree.position.set(Math.cos(a) * (bx + 6 + r() * 6), 0, Math.sin(a) * (bz + 6 + r() * 6));
    group.add(tree);
  }

  const { flakes, update } = snowfall(data, r);
  group.add(flakes);

  return { group, ceilings, update };
};
export const collide = (data: HotelData, center: THREE.Vector3, radius: number, floating: boolean) => {
  const [bx, bz] = data.bounds;
  for (const p of data.props) {
    if (!solid(p)) continue;
    const [w, h, d] = p.size;
    if (!floating && (p.y > 1.6 || p.y + h < 0.3)) continue;
    const c = Math.cos(p.rot);
    const s = Math.sin(p.rot);
    const dx = center.x - p.x;
    const dz = center.z - p.z;
    const lx = dx * c - dz * s;
    const lz = dx * s + dz * c;
    const ly = center.y;
    const qx = THREE.MathUtils.clamp(lx, -w / 2, w / 2);
    const qz = THREE.MathUtils.clamp(lz, -d / 2, d / 2);
    const qy = floating ? THREE.MathUtils.clamp(ly, p.y, p.y + h) : ly;
    let ox = lx - qx;
    let oy = ly - qy;
    let oz = lz - qz;
    const dist = Math.hypot(ox, oy, oz);
    if (dist >= radius) continue;
    if (dist < 1e-4) {
      const pens: [number, number, number, number][] = [
        [w / 2 - lx + radius, 1, 0, 0],
        [lx + w / 2 + radius, -1, 0, 0],
        [d / 2 - lz + radius, 0, 0, 1],
        [lz + d / 2 + radius, 0, 0, -1],
      ];
      if (floating) pens.push([p.y + h - ly + radius, 0, 1, 0], [ly - p.y + radius, 0, -1, 0]);
      const [depth, ax, ay, az] = pens.sort((a, b) => a[0] - b[0])[0];
      ox = ax * depth;
      oy = ay * depth;
      oz = az * depth;
    } else {
      const k = (radius - dist) / dist;
      ox *= k;
      oy *= k;
      oz *= k;
    }
    center.x += ox * c + oz * s;
    center.z += -ox * s + oz * c;
    center.y += oy;
  }
  center.x = THREE.MathUtils.clamp(center.x, -bx + radius, bx - radius);
  center.z = THREE.MathUtils.clamp(center.z, -bz + radius, bz - radius);
  return center;
};
