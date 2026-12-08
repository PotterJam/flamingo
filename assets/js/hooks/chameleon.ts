import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { Flamingo, HIDER_SCALE, POSES, partOf, partRange, type Kind, type Pose, type Skin } from "./chameleon_flamingo";
import { buildHotel, collide, inHotel, type HotelData } from "./chameleon_hotel";
import { HEARING, honk } from "./chameleon_sound";
import { GRASS, SAND, buildWorld, pushOut, walkable, type SceneData, type World } from "./chameleon_world";

type MapData = SceneData | HotelData;

type FlamingoView = {
  id: string;
  pos: [number, number, number];
  yaw: number;
  pitch: number;
  shadow: boolean;
  pose: Pose;
  tagged: { by: string; ms: number } | null;
};

type Find = { seeker: string; hider: string; points: number };

type State = {
  variant: "diorama" | "stalk";
  phase: string;
  viewer_id: string;
  role: "both" | "seeker" | "hider" | "spectator";
  round: number;
  seeker_id: string | null;
  flamingos: FlamingoView[];
  finds: Find[];
  players: Record<string, { name: string; color: string; bot: boolean }>;
  scene: MapData | null;
  skins: Record<string, Skin>;
  versions: Record<string, number>;
};

type Delta =
  | { kind: "move"; id: string; pos: [number, number, number]; yaw: number; pitch: number; shadow: boolean; pose: Pose; moving: boolean }
  | { kind: "paint"; id: string; ops: [string | null, number[]][]; clear: boolean; version: number }
  | { kind: "call"; id: string; pos: [number, number, number] };

type Reply = { result: "found" | "miss" | "error"; id?: string; reason?: string };

interface ChameleonHook {
  el: HTMLElement;
  pushEvent: (event: string, payload: object, callback?: (reply: Reply) => void) => void;
  handleEvent: <T>(event: string, callback: (payload: T) => void) => void;
  cleanup?: () => void;
}

type Tool = "brush" | "fill" | "erase" | "pick";

const TAG_RANGE = 3.2;
const WALK = 4.2;
const FLOAT = 3.2;
const CALL_RANGE = 14;
const CALL_COOLDOWN_MS = 10_000;

const Chameleon = {
  mounted(this: ChameleonHook) {
    const el = this.el;
    el.style.background = "linear-gradient(#f9a8d4, #fdc8b4 55%, #fde68a)";

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
    renderer.shadowMap.enabled = true;
    const canvas = renderer.domElement;
    canvas.className = "absolute inset-0 block size-full touch-none outline-none";
    canvas.tabIndex = 0;
    el.appendChild(canvas);

    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog("#fcd3bd", 70, 150);
    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 400);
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
    let sceneData: MapData | null = null;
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
    const third = () =>
      !!state && state.role !== "spectator" && !!mine() && (state.variant === "stalk" ? live() : state.phase === "hide");
    const tagged = (id: string) => !!views.get(id)?.tagged;
    const firstPerson = () =>
      !!state && state.variant === "stalk" && state.phase === "seek" && state.role === "seeker" && !!mine();

    const canMove = () => {
      if (!state || !mine()) return false;
      if (state.variant === "diorama") return state.phase === "hide";
      if (state.phase === "hide") return state.role === "hider";
      return state.phase === "seek" && !tagged(state.viewer_id);
    };

    const canCall = () =>
      !!state && state.variant === "stalk" && state.phase === "seek" && state.role === "hider" && !tagged(state.viewer_id);

    const canPaint = () => {
      if (!state || !mine() || state.role === "seeker" || state.role === "spectator") return false;
      return state.phase === "hide" || (state.variant === "stalk" && state.phase === "seek" && !tagged(state.viewer_id));
    };

    const hotel = () => (sceneData?.map === "hotel" ? sceneData : null);
    const kindFor = (s: State, id: string): Kind => (s.variant === "stalk" && id !== s.seeker_id ? "blank" : "pink");
    const poseLabel = (p: Pose) => (hotel() ? { stand: "Stand", perch: "Crouch", tuck: "Curl" }[p] : p[0].toUpperCase() + p.slice(1));
    const floating = () => !!hotel() && state?.role === "hider";
    const onMap = (x: number, z: number) => {
      const h = hotel();
      if (h) return inHotel(h, x, z);
      return !!sceneData && sceneData.map === "island" && walkable(sceneData, x, z);
    };

    let tool: Tool = "brush";
    let size = 0.22;
    let color = GRASS;
    let pending: [string | null, number[]][] = [];
    let lastPaint = 0;
    let paintMode = false;
    let lastLocal: THREE.Vector3 | null = null;
    let recent: string[] = [];
    const undos: Record<string, string>[] = [];
    const inPaint = () => canPaint() && (!hotel() || paintMode);

    const setPaintMode = (on: boolean) => {
      if (on === paintMode) return;
      paintMode = on;
      look.dist = on ? 1.2 : 2.6;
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
      const h = hotel();
      const colors = new Set<string>(h ? h.rooms.map((r) => r.floor) : [GRASS, "#7ab45a", "#5fa046", SAND, "#e2c08a", "#f7a1c4", "#f472b6"]);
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
      callButton = canCall() ? chip("", aimingCall, () => (aimingCall = !aimingCall)) : null;
      if (callButton) callButton.className += " w-full";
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
        panel.append(...(callButton ? [callButton] : []), open, poses);
        return;
      }

      const title = document.createElement("p");
      title.className = "font-black";
      title.textContent = hotel() ? "Painting (F to finish)" : "Paint yourself";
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
      panel.append(...(callButton ? [callButton] : []), title, current, ...(recent.length ? [recentRow] : []), swatches, sizeRow, tools, edits, poses, tip);
    };

    let lastMove = 0;
    let wasMoving = false;
    const sendMove = (moving: boolean) => {
      const own = mine();
      if (!own) return;
      const p = own.group.position;
      this.pushEvent("move", {
        pos: [round2(p.x), round2(p.y), round2(p.z)],
        yaw: round2(own.targetYaw),
        pitch: round2(own.targetPitch),
        shadow: own.mesh.castShadow,
        pose: own.pose,
        moving,
      });
      lastMove = performance.now();
    };

    const keys = new Set<string>();
    const typing = (e: KeyboardEvent) => e.target instanceof HTMLInputElement;
    const onKeyDown = (e: KeyboardEvent) => {
      if (typing(e)) return;
      wake();
      const k = e.key.toLowerCase();
      keys.add(k);
      if (k === " " && (floating() || inPaint())) e.preventDefault();
      if (k === "f" && hotel() && canPaint()) return setPaintMode(!paintMode);
      if (k === "escape" && paintMode) return setPaintMode(false);
      if (inPaint() && k === " " && !e.repeat && world) {
        const own = mine();
        const hit = castAt(hover.x, hover.y, [world.group, ...others().map((f) => f.group)])[0];
        if (hit && (!own || hit.distance < (castAt(hover.x, hover.y, [own.mesh])[0]?.distance ?? Infinity))) pickColor(hit);
        return;
      }
      if (inPaint() && k === "z") return undo();
      if (k === "h" && canCall()) {
        const hit = world && castAt(hover.x, hover.y, [world.group])[0];
        if (hit) callAt(hit.point);
        else say("Point at the ground to throw your call");
        return;
      }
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
      if (floating() && k === "v") {
        own.mesh.castShadow = !own.mesh.castShadow;
        say(own.mesh.castShadow ? "Shadow on" : "Shadow off");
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

    canvas.addEventListener("pointerdown", (e) => {
      canvas.focus();
      wake();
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
      } else if (third() && pointer.moved) {
        look.yaw -= e.movementX * 0.006;
        const low = firstPerson() ? -0.6 : paintMode ? -1.3 : 0.05;
        look.pitch = THREE.MathUtils.clamp(look.pitch + e.movementY * 0.004, low, paintMode ? 1.45 : 1.2);
      }
    });

    canvas.addEventListener("pointerup", (e) => {
      if (!pointer.down) return;
      pointer.down = false;
      if (pointer.painting) {
        flush();
        renderPanel();
      } else if (!pointer.moved && !pointer.sizing) click(e);
      pointer.painting = false;
      pointer.sizing = false;
      controls.enabled = !third();
    });

    canvas.addEventListener(
      "wheel",
      (e) => {
        if (!third() || firstPerson()) return;
        e.preventDefault();
        look.dist = THREE.MathUtils.clamp(look.dist + e.deltaY * 0.004 * look.dist, hotel() ? 0.7 : 3, hotel() ? 8 : 14);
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

    const listener = new THREE.AudioListener();
    camera.add(listener);
    const samples = honk(listener.context.sampleRate);
    const honkBuffer = listener.context.createBuffer(1, samples.length, listener.context.sampleRate);
    honkBuffer.copyToChannel(samples, 0);
    const wake = () => {
      if (listener.context.state !== "running") listener.context.resume();
    };
    const ripples: { mesh: THREE.Mesh; born: number }[] = [];
    let callButton: HTMLButtonElement | null = null;
    let aimingCall = false;
    let lastCall = -Infinity;

    const playCall = (at: THREE.Vector3) => {
      listener.setMasterVolume(window.__soundMuted ? 0 : window.__soundVolume / 100);
      const sound = new THREE.PositionalAudio(listener);
      sound.setBuffer(honkBuffer);
      sound.setRefDistance(HEARING.refDistance);
      sound.setRolloffFactor(HEARING.rolloffFactor);
      sound.setMaxDistance(HEARING.maxDistance);
      sound.setDistanceModel(HEARING.distanceModel);
      sound.setPlaybackRate(0.9 + Math.random() * 0.2);
      const holder = new THREE.Object3D();
      holder.position.set(at.x, 1.2, at.z);
      holder.add(sound);
      scene.add(holder);
      holder.updateMatrixWorld(true);
      sound.onEnded = () => scene.remove(holder);
      sound.play();
    };

    const callAt = (point: THREE.Vector3) => {
      const own = mine();
      if (!own || !sceneData) return;
      const wait = Math.ceil((lastCall + CALL_COOLDOWN_MS - performance.now()) / 1000);
      if (wait > 0) return say(`Call ready in ${wait}s`);
      if (Math.hypot(point.x - own.group.position.x, point.z - own.group.position.z) > CALL_RANGE) return say("Too far to throw your call");
      if (!onMap(point.x, point.z)) return say("Throw it inside");
      lastCall = performance.now();
      aimingCall = false;
      this.pushEvent("call", { pos: [round2(point.x), 0, round2(point.z)] });
      playCall(point);
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.8, 1, 32),
        new THREE.MeshBasicMaterial({ color: "#f472b6", transparent: true, side: THREE.DoubleSide, depthWrite: false }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(point.x, 0.1, point.z);
      scene.add(ring);
      ripples.push({ mesh: ring, born: performance.now() });
      say("Honk!");
      renderPanel();
    };

    const others = () => [...flamingos.values()].filter((f) => f.id !== state?.viewer_id);

    const click = (e: PointerEvent) => {
      if (!state || !world) return;
      const own = mine();

      if (aimingCall && canCall()) {
        const hit = cast(e, [world.group])[0];
        if (hit) callAt(hit.point);
        return;
      }

      if (state.variant === "diorama" && state.phase === "seek" && state.role !== "spectator") {
        const hit = cast(e, [world.group, ...others().map((f) => f.group)])[0];
        if (!hit) return;
        let target = ownerOf(hit.object) || null;
        if (!target) {
          const near = others()
            .map((f) => ({ f, d: f.group.position.clone().setY(0.9).distanceTo(hit.point) }))
            .sort((a, b) => a.d - b.d)[0];
          if (near && near.d < 1.3) target = near.f.id;
        }
        const point = hit.point;
        this.pushEvent("tap", { target, point: [point.x, point.y, point.z] }, (reply) => {
          if (reply.result === "found") say(`Found ${state?.players[reply.id ?? ""]?.name ?? "a flamingo"}!`);
          else if (reply.reason === "no_taps_left") say("No taps left");
          else {
            mark(point);
            say("Miss");
          }
        });
        return;
      }

      if (state.variant === "stalk" && state.phase === "seek" && state.role === "seeker" && own) {
        const hit = cast(e, [world.group, ...others().map((f) => f.group)])[0];
        if (!hit) return;
        const owner = ownerOf(hit.object);
        if (owner === null) return;
        if (hit.point.distanceTo(camera.position) > TAG_RANGE + 0.6) return say("Get closer");
        const target = owner || "statue";
        const point = hit.point;
        this.pushEvent("tag", { target }, (reply) => {
          if (reply.result === "found") say(`Tagged ${state?.players[reply.id ?? ""]?.name ?? ""}!`);
          else {
            mark(point);
            say(owner ? "Too far" : "Just a statue. -5s");
          }
        });
        return;
      }
    };

    const controls = new OrbitControls(camera, canvas);
    controls.enableDamping = true;
    controls.enablePan = false;
    controls.maxPolarAngle = 1.38;
    controls.autoRotateSpeed = 0.6;

    const frame = () => {
      if (!state) return;
      const key = `${state.round}:${state.phase}:${state.role}`;
      if (key === viewKey) return;
      viewKey = key;
      if (!canPaint()) {
        paintMode = false;
        undos.length = 0;
      }
      const own = mine();
      controls.autoRotate = state.phase === "reveal" || state.phase === "game_ended";
      camera.fov = firstPerson() ? 70 : 42;
      camera.updateProjectionMatrix();
      if (third() && own) {
        look.yaw = own.group.rotation.y + Math.PI;
        look.pitch = firstPerson() ? 0.05 : 0.35;
        look.dist = hotel() ? 2.6 : 7;
      } else {
        controls.target.set(0, 0, 0);
        camera.position.set(hotel() ? 20 : 28, hotel() ? 30 : 24, hotel() ? 26 : 28);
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
      if (id === state.viewer_id && live()) return firstPerson() ? null : "You";
      if (state.phase === "reveal" || state.phase === "game_ended") return name;
      if (state.variant === "diorama") {
        return state.finds.some((f) => f.seeker === state!.viewer_id && f.hider === id) ? name : null;
      }
      if (id === state.seeker_id) return `${name} (seeker)`;
      if (tagged(id)) return `${name} tagged`;
      return state.phase === "hide" ? name : null;
    };

    const highlighted = (id: string) => {
      if (!state || id === state.viewer_id) return false;
      if (state.phase === "reveal" || state.phase === "game_ended") return true;
      if (state.variant === "stalk") return tagged(id);
      return state.finds.some((f) => f.seeker === state!.viewer_id && f.hider === id);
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
      if (s.scene) {
        if (world) scene.remove(world.group);
        sceneData = s.scene;
        world = s.scene.map === "hotel" ? buildHotel(s.scene) : buildWorld(s.scene);
        scene.add(world.group);
        blockers = world.group.children.filter((o) => o !== world!.sea);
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
          f.mesh.castShadow = v.shadow;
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

      round = s.round;
      frame();
      renderPanel();
    });

    this.handleEvent<Delta>("chameleon_delta", (d) => {
      if (d.kind === "call") return playCall(new THREE.Vector3(d.pos[0], 0, d.pos[2]));
      const f = flamingos.get(d.id);
      if (!f || d.id === state?.viewer_id) return;
      if (d.kind === "move") {
        f.target.set(d.pos[0], d.pos[1], d.pos[2]);
        f.targetYaw = d.yaw;
        f.targetPitch = d.pitch;
        f.mesh.castShadow = d.shadow;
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
        const h = hotel();
        if (h) {
          const speed = floating() ? FLOAT : WALK;
          const center = floating() ? own.bones[1].getWorldPosition(new THREE.Vector3()) : p.clone().setY(0.9);
          const offset = center.clone().sub(p);
          center.add(new THREE.Vector3(dx, fy * 0.8, dz).multiplyScalar(speed * dt));
          collide(h, center, floating() ? 0.13 : 0.35, floating());
          center.y = THREE.MathUtils.clamp(center.y, 0.12, h.height - 0.12);
          p.copy(center.sub(offset));
          if (!floating()) p.y = 0;
          if ((fx || fz) && own.targetPitch === 0 && own.pose === "stand") own.targetYaw = Math.atan2(dx, dz);
        } else if (sceneData.map === "island") {
          const [nx, nz] = pushOut(sceneData, p.x + dx * WALK * dt, p.z + dz * WALK * dt);
          if (walkable(sceneData, nx, nz)) p.set(nx, 0, nz);
          own.targetYaw = Math.atan2(dx, dz);
          if (own.pose !== "stand") own.setPose("stand");
        }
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
        f.group.rotation.x += (f.targetPitch - f.group.rotation.x) * (f === own ? 1 - Math.exp(-dt * 14) : k);
      }

      if (own) own.group.visible = !firstPerson();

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
      } else if (third() && own) {
        walk(own, dt);
        const target = hotel()
          ? own.bones[1].getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, paintMode ? 0.1 : 0.25, 0))
          : own.group.position.clone().add(new THREE.Vector3(0, 1.3, 0));
        const dir = new THREE.Vector3(
          Math.sin(look.yaw) * Math.cos(look.pitch),
          Math.sin(look.pitch),
          Math.cos(look.yaw) * Math.cos(look.pitch),
        );
        raycaster.set(target, dir);
        raycaster.far = look.dist;
        const blocker = raycaster.intersectObjects(blockers, true)[0];
        raycaster.far = Infinity;
        const wanted = target.clone().add(dir.multiplyScalar(blocker ? Math.max(hotel() ? 0.3 : 0.8, blocker.distance - (hotel() ? 0.15 : 0.4)) : look.dist));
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

      if (callButton) {
        const wait = Math.ceil((lastCall + CALL_COOLDOWN_MS - performance.now()) / 1000);
        const text = wait > 0 ? `Call ready in ${wait}s` : aimingCall ? "Click where to honk" : "Honk to lure (H)";
        if (callButton.textContent !== text) callButton.textContent = text;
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
      for (let i = ripples.length - 1; i >= 0; i--) {
        const r = ripples[i];
        const age = (now - r.born) / 1200;
        if (age >= 1) {
          scene.remove(r.mesh);
          ripples.splice(i, 1);
        } else {
          r.mesh.scale.setScalar(0.4 + age * 3);
          (r.mesh.material as THREE.MeshBasicMaterial).opacity = 1 - age;
        }
      }
      for (let i = marks.length - 1; i >= 0; i--) {
        if (marks[i].until < now) {
          scene.remove(marks[i].mesh);
          marks.splice(i, 1);
        }
      }

      const h = hotel();
      if (h && world) for (const c of world.ceilings) c.visible = camera.position.y < h.height;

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
