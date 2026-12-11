import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { Flamingo, HIDER_SCALE, POSES, partOf, partRange, type Kind, type Pose, type Skin } from "./chameleon_flamingo";
import { buildHotel, collide, type HotelData } from "./chameleon_hotel";
import { add, box, cyl, type World } from "./chameleon_world";

type FlamingoView = {
  id: string;
  pos: [number, number, number];
  yaw: number;
  pitch: number;
  pose: Pose;
  tagged: { by: string; ms: number } | null;
};

type State = {
  phase: string;
  viewer_id: string;
  role: "seeker" | "hider" | "spectator";
  round: number;
  seeker_id: string | null;
  flamingos: FlamingoView[];
  players: Record<string, { name: string; color: string; bot: boolean }>;
  scene: HotelData | null;
  skins: Record<string, Skin>;
  versions: Record<string, number>;
};

type Delta =
  | { kind: "move"; id: string; pos: [number, number, number]; yaw: number; pitch: number; pose: Pose; moving: boolean }
  | { kind: "paint"; id: string; ops: [string | null, number[]][]; clear: boolean; version: number };

type Reply = { result: "found" | "miss" | "error"; id?: string; reason?: string };

interface ChameleonHook {
  el: HTMLElement;
  pushEvent: (event: string, payload: object, callback?: (reply: Reply) => void) => void;
  handleEvent: <T>(event: string, callback: (payload: T) => void) => void;
  cleanup?: () => void;
}

type Tool = "brush" | "fill" | "erase" | "pick";

const TAG_RANGE = 25;
const WALK = 4.2;
const FLOAT = 3.2;
const FIRE_MS = 450;
const EYE = 1.7;
const BODY = 0.18;
const STEP = 0.05;

const Chameleon = {
  mounted(this: ChameleonHook) {
    const el = this.el;
    el.style.background = "linear-gradient(#c7d2fe, #e0e7ff 55%, #fbcfe8)";

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
    renderer.shadowMap.enabled = true;
    const canvas = renderer.domElement;
    canvas.className = "absolute inset-0 block size-full touch-none outline-none";
    canvas.tabIndex = 0;
    el.appendChild(canvas);

    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog("#e8ecf8", 50, 130);
    const camera = new THREE.PerspectiveCamera(42, 1, 0.05, 400);
    scene.add(camera);
    camera.position.set(30, 26, 30);
    scene.add(new THREE.HemisphereLight("#fff1f2", "#e8c88a", 1.7));
    const sun = new THREE.DirectionalLight("#fff4e6", 2.6);
    sun.position.set(22, 36, 14);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 110 });
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.03;
    scene.add(sun);

    const ui = document.createElement("div");
    ui.className = "pointer-events-none absolute inset-0 overflow-hidden";
    el.appendChild(ui);

    const toast = document.createElement("div");
    toast.className =
      "absolute top-28 left-1/2 -translate-x-1/2 rounded-base border-2 border-border bg-paper px-3 py-1 text-sm font-black shadow-[0_3px_0_#111827] opacity-0 transition-opacity duration-300";
    ui.appendChild(toast);
    let toastTimer = 0;
    const say = (text: string) => {
      toast.textContent = text;
      toast.style.opacity = "1";
      window.clearTimeout(toastTimer);
      toastTimer = window.setTimeout(() => (toast.style.opacity = "0"), 1400);
    };

    let state: State | null = null;
    let world: World | null = null;
    let sceneData: HotelData | null = null;
    let blockers: THREE.Object3D[] = [];
    let round = -1;
    let viewKey = "";
    const flamingos = new Map<string, Flamingo>();
    const views = new Map<string, FlamingoView>();
    const labels = new Map<string, HTMLDivElement>();
    const rings = new Map<string, THREE.Mesh>();
    const marks: { mesh: THREE.Object3D; until: number }[] = [];

    const mine = () => (state ? flamingos.get(state.viewer_id) ?? null : null);
    const live = () => !!state && (state.phase === "hide" || state.phase === "seek");
    const tagged = (id: string) => !!views.get(id)?.tagged;
    const out = () => !!state && tagged(state.viewer_id);
    const third = () => !!state && state.role !== "spectator" && !!mine() && live() && !out();
    const firstPerson = () => !!state && state.phase === "seek" && state.role === "seeker" && !!mine();
    const seekerFlamingo = () => (state?.seeker_id ? flamingos.get(state.seeker_id) ?? null : null);
    let watching = false;
    const watchingSeeker = () => watching && !third() && state?.phase === "seek" && !!seekerFlamingo();
    const locked = () => document.pointerLockElement === canvas;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const canMove = () => {
      if (!state || !mine()) return false;
      if (state.phase === "hide") return state.role === "hider";
      return state.phase === "seek" && !tagged(state.viewer_id);
    };

    const canPaint = () => {
      if (!state || !mine() || state.role === "seeker" || state.role === "spectator") return false;
      return state.phase === "hide" || (state.phase === "seek" && !tagged(state.viewer_id));
    };

    const kindFor = (s: State, id: string): Kind => (id !== s.seeker_id ? "blank" : "pink");
    const poseLabel = (p: Pose) => ({ stand: "Stand", perch: "Crouch", tuck: "Curl" })[p];
    const floating = () => !!sceneData && state?.role === "hider";

    let tool: Tool = "brush";
    let size = 0.22;
    let color = "#f472b6";
    let pending: [string | null, number[]][] = [];
    let lastPaint = 0;
    let paintMode = false;
    let lastLocal: THREE.Vector3 | null = null;
    let recent: string[] = [];
    const undos: Record<string, string>[] = [];
    const inPaint = () => canPaint() && paintMode;

    const setPaintMode = (on: boolean) => {
      if (on === paintMode) return;
      paintMode = on;
      if (on && locked()) document.exitPointerLock();
      look.dist = on ? 1.2 : 3.5;
      renderPanel();
    };

    const remember = () => {
      const own = mine();
      if (!own) return;
      undos.push({ ...own.skin.faces });
      if (undos.length > 30) undos.shift();
      if (tool !== "erase" && !recent.includes(color)) recent = [color, ...recent].slice(0, 6);
    };

    const send = (own: Flamingo, ops: [string | null, number[]][]) => {
      own.applyOps(ops, false);
      pending.push(...ops);
      lastPaint = performance.now();
    };

    const undo = () => {
      const own = mine();
      const before = undos.pop();
      if (!own || !before) return say("Nothing to undo");
      const ops = new Map<string | null, number[]>();
      const ids = new Set([...Object.keys(before), ...Object.keys(own.skin.faces)]);
      for (const id of ids) {
        const c = before[id] ?? null;
        if ((own.skin.faces[id] ?? null) === c) continue;
        ops.set(c, [...(ops.get(c) ?? []), Number(id)]);
      }
      send(own, [...ops]);
      flush();
    };

    const flush = () => {
      if (!pending.length) return;
      const byColor = new Map<string | null, Set<number>>();
      for (const [c, faces] of pending) {
        const set = byColor.get(c) ?? new Set<number>();
        faces.forEach((f) => set.add(f));
        byColor.set(c, set);
      }
      pending = [];
      this.pushEvent("paint", { ops: [...byColor].map(([c, s]) => [c, [...s]]), clear: false });
    };

    const paintAt = (own: Flamingo, hit: THREE.Intersection) => {
      const local = own.mesh.worldToLocal(hit.point.clone());
      let faces: number[];
      if (tool === "fill") {
        const [a, b] = partRange(own.kind, partOf(own.kind, own.unitOf(hit)));
        faces = Array.from({ length: b - a }, (_, i) => a + i);
      } else {
        const points = [local];
        const from = lastLocal;
        if (from) {
          const steps = Math.min(40, Math.ceil(from.distanceTo(local) / (size * 0.4)));
          for (let i = 1; i < steps; i++) points.push(from.clone().lerp(local, i / steps));
        }
        lastLocal = local;
        faces = own.facesNear(points, size);
      }
      const c = tool === "erase" ? null : color;
      faces = faces.filter((f) => (own.skin.faces[f] ?? null) !== c);
      if (faces.length) send(own, [[c, faces]]);
    };

    const panel = document.createElement("div");
    panel.className =
      "pointer-events-auto absolute top-16 left-3 z-20 hidden w-48 space-y-2 rounded-base border-2 border-border bg-paper p-2 text-xs shadow-[0_3px_0_#111827]";
    el.appendChild(panel);

    const chip = (label: string, active: boolean, onClick: () => void) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = label;
      b.className = [
        "rounded-base border-2 border-border px-1.5 py-0.5 font-bold cursor-pointer",
        active ? "bg-pink-300" : "bg-white hover:bg-pink-100",
      ].join(" ");
      b.addEventListener("click", (e) => {
        e.stopPropagation();
        onClick();
        renderPanel();
      });
      return b;
    };

    const palette = () => {
      const colors = new Set<string>(sceneData?.rooms.map((r) => r.floor));
      sceneData?.props.forEach((p) => p.c.forEach((c) => colors.add(c)));
      return [...colors].slice(0, 36);
    };

    const pickColor = (hit: THREE.Intersection) => {
      const m = (hit.object as THREE.Mesh).material as THREE.MeshLambertMaterial;
      const geometry = (hit.object as THREE.Mesh).geometry;
      const c = new THREE.Color();
      const map = m.map as THREE.DataTexture | null;
      if (map && hit.uv) {
        const { data, width } = map.image as { data: Uint8Array; width: number };
        const i = (Math.floor(hit.uv.y * width) * width + Math.floor(hit.uv.x * width)) * 4;
        c.setRGB(data[i] / 255, data[i + 1] / 255, data[i + 2] / 255, THREE.SRGBColorSpace);
      } else if (m.vertexColors && hit.face) c.fromBufferAttribute(geometry.attributes.color as THREE.BufferAttribute, hit.face.a);
      else c.copy(m.color);
      color = `#${c.getHexString()}`;
      tool = "brush";
      renderPanel();
    };

    const swatch = (c: string) => {
      const b = document.createElement("button");
      b.type = "button";
      b.title = c;
      b.className = [
        "size-6 rounded border-2 cursor-pointer",
        c === color && tool !== "erase" ? "border-border ring-2 ring-pink-500" : "border-border/40",
      ].join(" ");
      b.style.background = c;
      b.addEventListener("click", (e) => {
        e.stopPropagation();
        color = c;
        if (tool !== "fill") tool = "brush";
        renderPanel();
      });
      return b;
    };

    const row = (...children: HTMLElement[]) => {
      const d = document.createElement("div");
      d.className = "flex flex-wrap gap-1";
      d.append(...children);
      return d;
    };

    const renderPanel = () => {
      panel.classList.toggle("hidden", !canPaint());
      panel.replaceChildren();
      const poses = row(
        ...POSES.map((p) =>
          chip(poseLabel(p), mine()?.pose === p, () => {
            const own = mine();
            if (!own || !canMove()) return;
            own.setPose(p);
            sendMove(false);
          }),
        ),
      );

      if (!inPaint()) {
        const open = chip("Paint yourself (F)", false, () => setPaintMode(true));
        open.className += " w-full";
        panel.append(open, poses);
        return;
      }

      const title = document.createElement("p");
      title.className = "font-black";
      title.textContent = "Painting (F to finish)";
      const current = document.createElement("div");
      current.className = "flex items-center gap-2";
      const custom = document.createElement("input");
      custom.type = "color";
      custom.value = color;
      custom.className = "h-8 w-12 shrink-0 cursor-pointer rounded border-2 border-border";
      custom.addEventListener("input", () => {
        color = custom.value;
        if (tool === "erase" || tool === "pick") tool = "brush";
      });
      const pick = chip("Pick (Space)", tool === "pick", () => (tool = tool === "pick" ? "brush" : "pick"));
      current.append(custom, pick);
      const recentRow = row(...recent.map(swatch));
      const swatches = document.createElement("div");
      swatches.className = "grid grid-cols-6 gap-1";
      swatches.append(...palette().map(swatch));
      const sizeRow = document.createElement("label");
      sizeRow.className = "flex items-center gap-2 font-bold";
      const slider = document.createElement("input");
      slider.type = "range";
      slider.min = "0.04";
      slider.max = "0.6";
      slider.step = "0.01";
      slider.value = String(size);
      slider.className = "w-full accent-pink-500";
      slider.addEventListener("input", () => (size = Number(slider.value)));
      sizeRow.append("Size", slider);
      const tools = row(
        chip("Brush", tool === "brush", () => (tool = "brush")),
        chip("Erase", tool === "erase", () => (tool = "erase")),
        chip("Fill part", tool === "fill", () => (tool = "fill")),
        chip("Fill all", false, () => {
          const own = mine();
          if (!own) return;
          remember();
          send(own, [[color, Array.from({ length: own.faces }, (_, i) => i)]]);
          flush();
        }),
      );
      const edits = row(
        chip("Undo (Z)", false, undo),
        chip("Clear", false, () => {
          const own = mine();
          if (!own) return;
          remember();
          flush();
          own.applyOps([], true);
          this.pushEvent("paint", { ops: [], clear: true });
        }),
      );
      const tip = document.createElement("p");
      tip.className = "text-gray-600";
      tip.textContent = "Drag on yourself to paint, drag beside you to turn. Right-drag sizes the brush.";
      panel.append(title, current, ...(recent.length ? [recentRow] : []), swatches, sizeRow, tools, edits, poses, tip);
    };

    let lastMove = 0;
    let wasMoving = false;
    const fitHider = (own: Flamingo, data: HotelData) => {
      const [height, back, front] = data.poses[own.pose];
      const rotation = new THREE.Euler(own.targetPitch, own.targetYaw, 0, "YXZ");
      const offset = new THREE.Vector3(0, height / 2, (front - back) / 2).applyEuler(rotation);
      const center = own.group.position.clone().add(offset);
      const half = (height * Math.abs(Math.cos(own.targetPitch)) + (front + back) * Math.abs(Math.sin(own.targetPitch))) / 2;
      center.y = THREE.MathUtils.clamp(center.y, half, data.height - half);
      collide(data, center, BODY, true);
      center.y = THREE.MathUtils.clamp(center.y, half, data.height - half);
      own.group.position.copy(center.sub(offset));
    };

    const sendMove = (moving: boolean) => {
      const own = mine();
      if (!own) return;
      if (floating() && sceneData) fitHider(own, sceneData);
      const p = own.group.position;
      this.pushEvent("move", {
        pos: [round2(p.x), round2(p.y), round2(p.z)],
        yaw: round2(own.targetYaw),
        pitch: round2(own.targetPitch),
        pose: own.pose,
        moving,
      });
      lastMove = performance.now();
    };

    const keys = new Set<string>();
    const typing = (e: KeyboardEvent) => e.target instanceof HTMLInputElement;
    const onKeyDown = (e: KeyboardEvent) => {
      if (typing(e)) return;
      const k = e.key.toLowerCase();
      keys.add(k);
      if (k === " " && (floating() || inPaint())) e.preventDefault();
      if (k === "f" && canPaint()) return setPaintMode(!paintMode);
      if (k === "escape" && paintMode) return setPaintMode(false);
      if (inPaint() && k === " " && !e.repeat && world) {
        const own = mine();
        const hit = castAt(hover.x, hover.y, [world.group, ...others().map((f) => f.group)])[0];
        if (hit && (!own || hit.distance < (castAt(hover.x, hover.y, [own.mesh])[0]?.distance ?? Infinity))) pickColor(hit);
        return;
      }
      if (inPaint() && k === "z") return undo();
      if (k === "c" && !third() && state?.phase === "seek") return toggleWatch();
      const own = mine();
      if (!own || !canMove()) return;
      if (k === "q" || k === "e") {
        own.targetYaw += k === "q" ? 0.4 : -0.4;
        sendMove(false);
      }
      if (floating() && (k === "r" || k === "t")) {
        own.targetPitch = Math.round((own.targetPitch + (k === "r" ? 0.4 : -0.4)) * 100) / 100;
        if (Math.abs(own.targetPitch) > Math.PI + 0.01) own.targetPitch -= Math.sign(own.targetPitch) * 2 * Math.PI;
        sendMove(false);
      }
      const pose = { "1": "stand", "2": "perch", "3": "tuck" }[k] as Pose | undefined;
      if (pose) {
        own.setPose(pose);
        sendMove(false);
        renderPanel();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => keys.delete(e.key.toLowerCase());
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);

    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const castAt = (x: number, y: number, objects: THREE.Object3D[]) => {
      const rect = canvas.getBoundingClientRect();
      ndc.set(((x - rect.left) / rect.width) * 2 - 1, -((y - rect.top) / rect.height) * 2 + 1);
      raycaster.setFromCamera(ndc, camera);
      return raycaster.intersectObjects(objects, true);
    };
    const cast = (e: PointerEvent, objects: THREE.Object3D[]) => castAt(e.clientX, e.clientY, objects);
    const hover = { x: 0, y: 0 };

    const ownerOf = (o: THREE.Object3D | null): string | null => {
      while (o) {
        if (typeof o.userData.flamingo === "string") return o.userData.flamingo;
        o = o.parent;
      }
      return null;
    };

    const look = { yaw: 0, pitch: 0.35, dist: 7 };
    const pointer = { down: false, x: 0, y: 0, moved: false, painting: false, sizing: false };
    canvas.addEventListener("contextmenu", (e) => e.preventDefault());

    const turn = (e: PointerEvent) => {
      const k = locked() ? 0.0025 : 0.006;
      look.yaw -= e.movementX * k;
      const low = firstPerson() ? -1.2 : paintMode ? -1.3 : -0.5;
      look.pitch = THREE.MathUtils.clamp(look.pitch + e.movementY * k * 0.7, low, paintMode ? 1.45 : 1.3);
      if (firstPerson() && performance.now() - lastMove > 120) {
        aim();
        sendMove(false);
      }
    };

    canvas.addEventListener("pointerdown", (e) => {
      canvas.focus();
      if (third() && !paintMode && e.button === 0) {
        if (!locked()) canvas.requestPointerLock()?.catch(() => {});
        else if (firstPerson()) fire();
        return;
      }
      Object.assign(pointer, { down: true, x: e.clientX, y: e.clientY, moved: false, painting: false, sizing: false });
      const own = mine();
      if (e.button === 2 && inPaint()) {
        pointer.sizing = true;
        controls.enabled = false;
        canvas.setPointerCapture(e.pointerId);
        return;
      }
      if (e.button === 0 && tool === "pick" && inPaint() && world) {
        const hit = cast(e, [world.group, ...others().map((f) => f.group)])[0];
        if (hit) pickColor(hit);
        pointer.down = false;
        return;
      }
      if (e.button === 0 && own && inPaint()) {
        const hit = cast(e, [own.mesh])[0];
        if (hit) {
          pointer.painting = true;
          lastLocal = null;
          remember();
          controls.enabled = false;
          canvas.setPointerCapture(e.pointerId);
          paintAt(own, hit);
          return;
        }
      }
      controls.enabled = !third();
      if (third()) canvas.setPointerCapture(e.pointerId);
    });

    canvas.addEventListener("pointermove", (e) => {
      hover.x = e.clientX;
      hover.y = e.clientY;
      if (locked()) return turn(e);
      if (!pointer.down) return;
      const dx = e.clientX - pointer.x;
      const dy = e.clientY - pointer.y;
      if (Math.hypot(dx, dy) > 5) pointer.moved = true;
      const own = mine();
      if (pointer.sizing) {
        size = THREE.MathUtils.clamp(size + e.movementX * 0.003, 0.04, 0.6);
        const slider = panel.querySelector<HTMLInputElement>("input[type=range]");
        if (slider) slider.value = String(size);
      } else if (pointer.painting && own) {
        const hit = cast(e, [own.mesh])[0];
        if (hit) paintAt(own, hit);
        else lastLocal = null;
      } else if (third() && pointer.moved) turn(e);
    });

    canvas.addEventListener("pointerup", () => {
      if (!pointer.down) return;
      pointer.down = false;
      if (pointer.painting) {
        flush();
        renderPanel();
      }
      pointer.painting = false;
      pointer.sizing = false;
      controls.enabled = !third();
    });

    canvas.addEventListener(
      "wheel",
      (e) => {
        if (!third() || firstPerson()) return;
        e.preventDefault();
        look.dist = THREE.MathUtils.clamp(look.dist + e.deltaY * 0.004 * look.dist, 0.7, 10);
      },
      { passive: false },
    );

    const mark = (point: THREE.Vector3) => {
      const g = new THREE.Group();
      const m = new THREE.MeshBasicMaterial({ color: "#374151", transparent: true });
      for (const r of [Math.PI / 4, -Math.PI / 4]) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.12, 0.12), m);
        bar.rotation.z = r;
        g.add(bar);
      }
      g.position.copy(point).add(new THREE.Vector3(0, 0.4, 0));
      scene.add(g);
      marks.push({ mesh: g, until: performance.now() + 1500 });
    };

    const others = () => [...flamingos.values()].filter((f) => f.id !== state?.viewer_id);

    const gun = new THREE.Group();
    const gunPart = (geometry: THREE.BufferGeometry, color: string, x: number, y: number, z: number) => {
      const m = add(gun, geometry, new THREE.MeshLambertMaterial({ color, flatShading: true, depthTest: false }), x, y, z);
      m.castShadow = false;
      m.renderOrder = 20;
    };
    gunPart(box(0.12, 0.13, 0.42), "#f472b6", 0, 0, 0);
    gunPart(cyl(0.035, 0.05, 0.3, 8).rotateX(Math.PI / 2), "#fde68a", 0, 0.02, -0.34);
    gunPart(new THREE.IcosahedronGeometry(0.075, 0), "#38bdf8", 0, 0.12, 0.06);
    gunPart(box(0.08, 0.18, 0.1), "#9d174d", 0, -0.13, 0.1);
    gun.scale.setScalar(0.6);
    gun.position.set(0.3, -0.28, -0.62);
    gun.visible = false;
    camera.add(gun);
    let kick = 0;

    const effects: { obj: THREE.Mesh; born: number; life: number; grow: number }[] = [];
    const effect = (obj: THREE.Mesh, life: number, grow: number) => {
      scene.add(obj);
      effects.push({ obj, born: performance.now(), life, grow: calm ? 0 : grow });
    };
    const tracer = (from: THREE.Vector3, to: THREE.Vector3) => {
      const length = from.distanceTo(to);
      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.025, 0.025, length, 6).rotateX(Math.PI / 2).translate(0, 0, length / 2),
        new THREE.MeshBasicMaterial({ color: "#f472b6", transparent: true }),
      );
      beam.position.copy(from);
      beam.lookAt(to);
      effect(beam, 260, 0);
    };
    const splat = (at: THREE.Vector3, size: number) =>
      effect(
        new THREE.Mesh(new THREE.IcosahedronGeometry(size, 0), new THREE.MeshBasicMaterial({ color: "#ec4899", transparent: true })).translateX(at.x).translateY(at.y).translateZ(at.z),
        calm ? 900 : 600,
        2.5,
      );

    let lastFire = -Infinity;
    const fire = () => {
      const own = mine();
      if (!state || !world || !own || performance.now() - lastFire < FIRE_MS) return;
      lastFire = performance.now();
      kick = 1;
      ndc.set(0, 0);
      raycaster.setFromCamera(ndc, camera);
      raycaster.far = TAG_RANGE;
      const hit = raycaster.intersectObjects([world.group, ...others().filter((f) => !tagged(f.id)).map((f) => f.group)], true)[0];
      raycaster.far = Infinity;
      const end = hit ? hit.point.clone() : camera.position.clone().add(raycaster.ray.direction.clone().multiplyScalar(TAG_RANGE));
      camera.updateMatrixWorld();
      tracer(gun.localToWorld(new THREE.Vector3(0, 0.02, -0.5)), end);
      if (hit) splat(end, 0.08);
      const owner = hit ? ownerOf(hit.object) : null;
      aim();
      sendMove(false);
      this.pushEvent("tag", { target: owner || "miss", point: end.toArray() }, (reply) => {
        if (reply.result !== "miss") return;
        if (hit) mark(end);
        say("Missed. -3s");
      });
    };

    const aim = () => {
      const own = mine();
      if (!own) return;
      own.targetYaw = look.yaw + Math.PI;
      own.targetPitch = round2(look.pitch);
    };

    const watchButton = document.createElement("button");
    watchButton.type = "button";
    watchButton.className =
      "pointer-events-auto absolute top-16 left-3 hidden cursor-pointer rounded-base border-2 border-border bg-paper px-3 py-1.5 text-sm font-bold shadow-[0_3px_0_#111827] hover:bg-pink-100";
    watchButton.addEventListener("click", () => toggleWatch());
    ui.appendChild(watchButton);
    const toggleWatch = () => {
      watching = !watching;
      if (!watching) camera.position.set(20, 30, 26);
      renderWatch();
    };
    const crosshair = document.createElement("div");
    crosshair.className = "absolute top-1/2 left-1/2 hidden size-2 -translate-1/2 rounded-full border-2 border-white bg-pink-500";
    ui.appendChild(crosshair);
    const renderWatch = () => {
      const can = !third() && state?.phase === "seek" && !!seekerFlamingo();
      watchButton.classList.toggle("hidden", !can);
      watchButton.textContent = watching ? "See everything (C)" : "Watch the seeker (C)";
    };

    const banner = document.createElement("div");
    banner.className =
      "absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 scale-90 rounded-base border-2 border-border bg-pink-400 px-5 py-3 text-2xl font-black whitespace-nowrap shadow-[0_4px_0_#111827] opacity-0 transition duration-200 motion-reduce:transition-none";
    ui.appendChild(banner);
    const flash = document.createElement("div");
    flash.className = "absolute inset-0 bg-pink-500/50 opacity-0 transition-opacity duration-700 motion-reduce:transition-none";
    ui.appendChild(flash);
    let bannerTimer = 0;
    const announce = (text: string, me: boolean) => {
      banner.textContent = text;
      banner.classList.remove("opacity-0", "scale-90");
      window.clearTimeout(bannerTimer);
      bannerTimer = window.setTimeout(() => banner.classList.add("opacity-0", "scale-90"), 2400);
      if (!me) return;
      flash.style.transitionDuration = "0ms";
      flash.classList.remove("opacity-0");
      requestAnimationFrame(() => {
        flash.style.transitionDuration = "";
        flash.classList.add("opacity-0");
      });
    };

    const found = (s: State, v: FlamingoView) => {
      const by = v.tagged?.by ?? "";
      const name = s.players[v.id]?.name ?? "";
      const me = v.id === s.viewer_id;
      announce(me ? "You've been tagged!" : by === s.viewer_id ? `You tagged ${name}!` : `${s.players[by]?.name ?? "The seeker"} tagged ${name}!`, me);
      const f = flamingos.get(v.id);
      const seeker = flamingos.get(by);
      if (!f) return;
      const at = f.bones[1].getWorldPosition(new THREE.Vector3());
      splat(at, 0.3);
      if (seeker && by !== s.viewer_id) tracer(seeker.group.position.clone().setY(EYE - 0.3), at);
      if (me) watching = false;
    };

    const controls = new OrbitControls(camera, canvas);
    controls.enableDamping = true;
    controls.enablePan = false;
    controls.maxPolarAngle = 1.38;
    controls.autoRotateSpeed = 0.6;

    const frame = () => {
      if (!state) return;
      const key = `${state.round}:${state.phase}:${state.role}:${out()}`;
      if (key === viewKey) return;
      viewKey = key;
      if (!canPaint()) {
        paintMode = false;
        undos.length = 0;
      }
      const own = mine();
      controls.autoRotate = state.phase === "reveal" || state.phase === "game_ended";
      if (!third() && locked()) document.exitPointerLock();
      if (!live()) watching = false;
      renderWatch();
      if (third() && own) {
        look.yaw = own.group.rotation.y + Math.PI;
        look.pitch = firstPerson() ? 0.05 : 0.3;
        look.dist = 3.5;
      } else {
        controls.target.set(0, 0, 0);
        camera.position.set(20, 30, 26);
        controls.minDistance = 12;
        controls.maxDistance = 60;
      }
      controls.enabled = !third();
    };

    const ringFor = (id: string) => {
      let ring = rings.get(id);
      if (!ring) {
        ring = new THREE.Mesh(
          new THREE.TorusGeometry(0.85, 0.07, 6, 28),
          new THREE.MeshBasicMaterial({ color: state?.players[id]?.color ?? "#f472b6" }),
        );
        ring.rotation.x = Math.PI / 2;
        scene.add(ring);
        rings.set(id, ring);
      }
      return ring;
    };

    const labelText = (id: string) => {
      if (!state) return null;
      const name = state.players[id]?.name ?? "";
      if (id === state.viewer_id && live()) return third() ? null : "You";
      if (state.phase === "reveal" || state.phase === "game_ended") return name;
      if (id === state.seeker_id) return `${name} (seeker)`;
      if (tagged(id)) return `${name} tagged`;
      return state.phase === "hide" ? name : null;
    };

    const highlighted = (id: string) => {
      if (!state) return false;
      if (state.phase === "reveal" || state.phase === "game_ended") return true;
      return tagged(id);
    };

    const removeFlamingo = (id: string) => {
      const f = flamingos.get(id);
      if (f) scene.remove(f.group);
      flamingos.delete(id);
      labels.get(id)?.remove();
      labels.delete(id);
      const ring = rings.get(id);
      if (ring) scene.remove(ring);
      rings.delete(id);
    };

    this.handleEvent<State>("chameleon_state", (s) => {
      const newRound = s.round !== round || !!s.scene;
      const before = new Set(newRound || !state ? s.flamingos.map((v) => v.id) : state.flamingos.filter((v) => v.tagged).map((v) => v.id));
      if (s.scene) {
        if (world) scene.remove(world.group);
        sceneData = s.scene;
        world = buildHotel(s.scene);
        scene.add(world.group);
        blockers = world.group.children;
        for (const id of [...flamingos.keys()]) removeFlamingo(id);
      }
      state = s;
      views.clear();
      s.flamingos.forEach((v) => views.set(v.id, v));

      for (const id of [...flamingos.keys()]) if (!views.has(id)) removeFlamingo(id);

      for (const v of s.flamingos) {
        let f = flamingos.get(v.id);
        const fresh = !f;
        if (!f) {
          f = new Flamingo(v.id, kindFor(s, v.id));
          f.group.scale.setScalar(f.kind === "blank" ? HIDER_SCALE : 1);
          flamingos.set(v.id, f);
          scene.add(f.group);
        }
        const self = v.id === s.viewer_id;
        if (fresh || newRound || !self) {
          f.target.set(v.pos[0], v.pos[1], v.pos[2]);
          f.targetYaw = v.yaw;
          f.targetPitch = v.pitch;
          f.setPose(v.pose);
          if (fresh || newRound) {
            f.group.position.copy(f.target);
            f.group.rotation.y = v.yaw;
            f.group.rotation.x = v.pitch;
            f.snap();
          }
        }
      }

      const settling = pending.length > 0 || performance.now() - lastPaint < 800;
      for (const [id, skin] of Object.entries(s.skins)) {
        const f = flamingos.get(id);
        if (!f || (id === s.viewer_id && !newRound && settling)) continue;
        f.setSkin(skin, s.versions[id]);
      }

      for (const v of s.flamingos) if (v.tagged && !before.has(v.id)) found(s, v);

      round = s.round;
      frame();
      renderPanel();
    });

    this.handleEvent<Delta>("chameleon_delta", (d) => {
      const f = flamingos.get(d.id);
      if (!f || d.id === state?.viewer_id) return;
      if (d.kind === "move") {
        f.target.set(d.pos[0], d.pos[1], d.pos[2]);
        f.targetYaw = d.yaw;
        f.targetPitch = d.pitch;
        f.setPose(d.pose);
      } else if (d.version === f.version + 1) {
        f.applyOps(d.ops, d.clear);
        f.version = d.version;
      }
    });

    const resize = () => {
      const w = el.clientWidth || 1;
      const h = el.clientHeight || 1;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(el);
    resize();

    const brushCursor = new THREE.Mesh(
      new THREE.RingGeometry(0.9, 1, 40),
      new THREE.MeshBasicMaterial({ color: "#111827", depthTest: false, transparent: true, opacity: 0.85 }),
    );
    brushCursor.renderOrder = 10;
    brushCursor.visible = false;
    scene.add(brushCursor);

    const clock = new THREE.Clock();
    const screen = new THREE.Vector3();
    let raf = 0;

    const walk = (own: Flamingo, dt: number) => {
      if (!canMove() || !sceneData || paintMode) return;
      let fx = 0;
      let fz = 0;
      if (keys.has("w") || keys.has("arrowup")) fz += 1;
      if (keys.has("s") || keys.has("arrowdown")) fz -= 1;
      if (keys.has("d") || keys.has("arrowright")) fx += 1;
      if (keys.has("a") || keys.has("arrowleft")) fx -= 1;
      let fy = 0;
      if (floating() && keys.has(" ")) fy += 1;
      if (floating() && keys.has("shift")) fy -= 1;
      const moving = fx !== 0 || fz !== 0 || fy !== 0;
      if (moving) {
        const fwd = [-Math.sin(look.yaw), -Math.cos(look.yaw)];
        const right = [-fwd[1], fwd[0]];
        let dx = fwd[0] * fz + right[0] * fx;
        let dz = fwd[1] * fz + right[1] * fx;
        const len = Math.hypot(dx, dz) || 1;
        dx /= len;
        dz /= len;
        const p = own.group.position;
        const speed = floating() ? FLOAT : WALK;
        if (!firstPerson() && (fx || fz) && own.targetPitch === 0 && own.pose === "stand") own.targetYaw = Math.atan2(dx, dz);
        const move = new THREE.Vector3(dx, fy * 0.8, dz).multiplyScalar(speed * dt);
        const steps = Math.max(1, Math.ceil(move.length() / STEP));
        move.divideScalar(steps);
        for (let i = 0; i < steps; i++) {
          p.add(move);
          if (floating()) fitHider(own, sceneData);
          else collide(sceneData, p, 0.35, false);
        }
        if (firstPerson()) aim();
        if (performance.now() - lastMove > 100) sendMove(true);
      } else if (wasMoving) {
        sendMove(false);
      }
      wasMoving = moving;
    };

    const render = () => {
      raf = requestAnimationFrame(render);
      const dt = Math.min(0.05, clock.getDelta());
      const t = clock.elapsedTime;
      world?.update(t);

      if (pending.length && performance.now() - lastPaint > 120) flush();

      const own = mine();
      const k = 1 - Math.exp(-dt * 10);
      for (const f of flamingos.values()) {
        if (f !== own) f.group.position.lerp(f.target, k);
        let d = f.targetYaw - f.group.rotation.y;
        d = Math.atan2(Math.sin(d), Math.cos(d));
        f.group.rotation.y += d * (f === own ? 1 - Math.exp(-dt * 14) : k);
        const pitch = f.id === state?.seeker_id ? 0 : f.targetPitch;
        f.group.rotation.x += (pitch - f.group.rotation.x) * (f === own ? 1 - Math.exp(-dt * 14) : k);
      }

      const watched = watchingSeeker() ? seekerFlamingo() : null;
      for (const f of flamingos.values()) f.group.visible = !(f === own && firstPerson()) && f !== watched;
      const fov = firstPerson() || watched ? 75 : third() ? 62 : 42;
      if (camera.fov !== fov) {
        camera.fov = fov;
        camera.updateProjectionMatrix();
      }
      gun.visible = firstPerson();
      crosshair.classList.toggle("hidden", !firstPerson());
      kick = Math.max(0, kick - dt * 6);
      gun.position.z = -0.62 + kick * 0.08;
      gun.rotation.x = kick * 0.3;

      if (firstPerson() && own) {
        walk(own, dt);
        const eye = own.group.position.clone().setY(1.7);
        const dir = new THREE.Vector3(
          Math.sin(look.yaw) * Math.cos(look.pitch),
          Math.sin(look.pitch),
          Math.cos(look.yaw) * Math.cos(look.pitch),
        );
        camera.position.copy(eye);
        camera.lookAt(eye.sub(dir));
      } else if (watched) {
        const eye = watched.group.position.clone().setY(EYE);
        const yaw = watched.group.rotation.y - Math.PI;
        const pitch = watched.targetPitch;
        camera.position.copy(eye);
        camera.lookAt(eye.sub(new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch))));
      } else if (third() && own) {
        walk(own, dt);
        const target = own.bones[1].getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, paintMode ? 0.1 : 0.25, 0));
        const dir = new THREE.Vector3(
          Math.sin(look.yaw) * Math.cos(look.pitch),
          Math.sin(look.pitch),
          Math.cos(look.yaw) * Math.cos(look.pitch),
        );
        raycaster.set(target, dir);
        raycaster.far = look.dist;
        const blocker = raycaster.intersectObjects(blockers, true)[0];
        raycaster.far = Infinity;
        const wanted = target.clone().add(dir.multiplyScalar(blocker ? Math.max(0.3, blocker.distance - 0.15) : look.dist));
        if (blocker) camera.position.copy(wanted);
        else camera.position.lerp(wanted, 1 - Math.exp(-dt * 12));
        camera.lookAt(target);
      } else {
        controls.update();
      }
      camera.updateMatrixWorld();
      for (const f of flamingos.values()) f.update(dt);

      const aim = own && inPaint() && (tool === "brush" || tool === "erase") ? castAt(hover.x, hover.y, [own.mesh])[0] : undefined;
      if (aim) brushCursor.position.copy(aim.point);
      brushCursor.visible = !!own && (!!aim || (pointer.sizing && brushCursor.visible));
      if (own && brushCursor.visible) {
        brushCursor.lookAt(camera.position);
        brushCursor.scale.setScalar(size * own.group.scale.x);
      }

      for (const f of flamingos.values()) {
        const text = labelText(f.id);
        let label = labels.get(f.id);
        if (!text) {
          if (label) label.style.display = "none";
        } else {
          if (!label) {
            label = document.createElement("div");
            label.className =
              "absolute -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-base border-2 border-border bg-paper px-1.5 text-xs font-bold";
            ui.appendChild(label);
            labels.set(f.id, label);
          }
          label.textContent = text;
          screen.copy(f.group.position).add(new THREE.Vector3(0, 2.3 * f.group.scale.y + 0.15, 0)).project(camera);
          const visible = screen.z < 1;
          label.style.display = visible ? "block" : "none";
          label.style.left = `${((screen.x + 1) / 2) * el.clientWidth}px`;
          label.style.top = `${((1 - screen.y) / 2) * el.clientHeight}px`;
          label.style.borderColor = state?.players[f.id]?.color ?? "#111827";
        }
        const ring = highlighted(f.id) ? ringFor(f.id) : rings.get(f.id);
        if (ring) {
          ring.visible = highlighted(f.id);
          ring.position.copy(f.group.position).setY(f.group.position.y + 0.08 + Math.sin(t * 3) * 0.04);
          ring.scale.setScalar(f.group.scale.x * (1.2 + Math.sin(t * 4) * 0.06));
        }
      }

      const now = performance.now();
      for (let i = effects.length - 1; i >= 0; i--) {
        const fx = effects[i];
        const age = (now - fx.born) / fx.life;
        if (age >= 1) {
          scene.remove(fx.obj);
          effects.splice(i, 1);
        } else {
          fx.obj.scale.setScalar(1 + age * fx.grow);
          (fx.obj.material as THREE.MeshBasicMaterial).opacity = 1 - age;
        }
      }
      for (let i = marks.length - 1; i >= 0; i--) {
        if (marks[i].until < now) {
          scene.remove(marks[i].mesh);
          marks.splice(i, 1);
        }
      }

      if (sceneData && world) for (const c of world.ceilings) c.visible = camera.position.y < sceneData.height;

      renderer.render(scene, camera);
    };
    raf = requestAnimationFrame(render);

    this.cleanup = () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      controls.dispose();
      renderer.dispose();
    };
  },

  destroyed(this: ChameleonHook) {
    this.cleanup?.();
  },
};

const round2 = (n: number) => Math.round(n * 100) / 100;

export default Chameleon;
