import { animator } from "./animate";
import { trackInput } from "./input";
import { interpolate } from "./interpolation";
import { connect } from "./net";
import { predict } from "./prediction";
import { color, draw, factory, piece, type View } from "./draw";
import { createSounds } from "./sound";
import { stamp } from "./worker";
import type { Card, Frame, Platform, Player, World } from "./protocol";

interface HorseGameHook {
  el: HTMLElement;
  stop: () => void;
}

const names = {
  beam: "Steel beam",
  belt: "Conveyor",
  spring: "Spring",
  vent: "Updraft",
  ice: "Ice",
  pulse: "Pulse gate",
  spikes: "Spikes",
  saw: "Buzzsaw",
  glue: "Glue",
  lift: "Goods lift",
  flamer: "Flame jet",
  trapdoor: "Trapdoor",
  crumble: "Crumble joist",
  swing: "Swing arm",
  plate: "Pressure plate",
  tripwire: "Tripwire",
  panic: "Panic button",
  remove: "Dismantle",
  charge: "Charge",
  catwalk: "Catwalk",
  ladder: "Ladder",
  tube: "Pneumatic tube",
  fan: "Fan",
  rubber: "Rubber pad",
  laser: "Laser",
  crusher: "Crusher",
  weld: "Weld",
};
const turns = { beam: "Rotate (R)", tube: "Rotate (R)", fan: "Flip (R)", laser: "Flip (R)" } as Record<string, string>;
const jitter = (k: number) => (((Math.sin(k) * 43758.5453) % 1) + 1) % 1;

function claim(box: HTMLElement, f: Frame, me: Player) {
  box.querySelectorAll<HTMLButtonElement>("button").forEach((part) => {
    const owner = f.players.findIndex((p) => p.card?.slot === Number(part.dataset.slot));
    part.disabled = owner >= 0 || !!me.card;
    if (owner < 0) return;
    part.dataset.owner = f.players[owner].id === me.id ? "you" : "other";
    part.style.setProperty("--claim", color(owner));
    part.querySelector("span")!.textContent = f.players[owner].name;
    part.setAttribute("aria-label", `${names[part.dataset.kind as Card["kind"]]} · ${f.players[owner].name}`);
  });
}

function crate(f: Frame, pick: (card: Card) => void) {
  const cards = [...f.cards, ...f.players.flatMap((p) => (p.card ? [p.card] : []))].sort((a, b) => a.slot - b.slot);
  const cols = cards.length <= 6 ? 3 : cards.length <= 12 ? 4 : 5;
  const rows = Math.ceil(cards.length / cols);
  const box = document.createElement("div");
  box.dataset.round = String(f.round);
  cards.forEach((card, i) => {
    const seed = card.slot * 7.31 + f.round * 13.7;
    const part = document.createElement("button");
    part.id = `horse-card-${card.slot}`;
    part.dataset.kind = card.kind;
    part.dataset.slot = String(card.slot);
    part.style.left = `${((i % cols) + 0.5 + (jitter(seed) - 0.5) * 0.35) * (100 / cols)}%`;
    part.style.top = `${(Math.floor(i / cols) + 0.5 + (jitter(seed + 1) - 0.5) * 0.3) * (100 / rows)}%`;
    part.style.width = `${88 / Math.max(cols, 4)}%`;
    part.style.setProperty("--tilt", `${(jitter(seed + 2) - 0.5) * 26}deg`);
    const icon = document.createElement("canvas");
    icon.width = 280;
    icon.height = 140;
    const h = card.kind === "charge" ? card.w : card.kind === "tripwire" ? 64 : card.kind === "ladder" ? 96 : 32;
    const [top, tall] = ({ lift: [-140, 172], swing: [0, 116], saw: [-24, 56], crusher: [0, 96], fan: [0, 32], laser: [0, 32] } as Record<string, number[]>)[card.kind] ?? [0, h];
    const pen = icon.getContext("2d")!;
    const scale = Math.min(250 / card.w, 120 / tall, 3);
    pen.setTransform(scale, 0, 0, scale, 140 - (card.w * scale) / 2, 70 - ((top + tall / 2) * scale));
    piece(pen, { ...card, x: 0, y: 0, h }, -1, {}, null);
    part.setAttribute("aria-label", names[card.kind]);
    part.append(icon, document.createElement("span"));
    part.onclick = () => pick(card);
    box.append(part);
  });
  return box;
}
const verdicts = { easy: "Too easy", wipeout: "Wipeout", solo: "Solo clear", split: "Course cleared" };

function scoreboard(f: Frame) {
  const sheet = document.createElement("article");
  const title = document.createElement("h2");
  const top = Math.max(...f.players.map((p) => p.score));
  const winners = f.players.filter((p) => p.score === top);
  title.textContent =
    f.phase === "ended" ? (winners.length === 1 ? `${winners[0].name} wins` : "Final tie") : verdicts[f.verdict!];
  const first = Math.min(...f.players.flatMap((p) => (p.status === "clear" ? [p.finish!] : [])));
  const at = (score: number) => `calc(${Math.min(score, f.goal) / f.goal} * (100% - 36px))`;
  const posts = [3, 6, 9, f.goal].filter((k) => k <= f.goal);
  const ruler = document.createElement("p");
  const marks = document.createElement("div");
  for (const k of posts) {
    const mark = document.createElement("i");
    mark.style.left = `calc(${at(k)} + 18px)`;
    mark.textContent = String(k);
    marks.append(mark);
  }
  ruler.append(document.createElement("span"), marks);
  sheet.append(title, ruler);
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  f.players.forEach((p, i) => {
    const row = document.createElement("p");
    const name = document.createElement("b");
    name.style.borderColor = color(i);
    name.textContent = p.name;
    const detail = document.createElement("small");
    const lead = f.verdict !== "easy" && p.finish === first;
    const result = p.status === "clear" ? (lead ? "first" : "finished") : p.status === "gone" ? "left" : (p.cause ?? p.status);
    detail.textContent = [result, p.status === "clear" && p.cause && "posthumous", p.coin && "coin", p.kills && `${p.kills} trapped`]
      .filter(Boolean)
      .join(" · ");
    name.append(detail);
    const track = document.createElement("div");
    for (const k of posts) {
      const post = document.createElement("i");
      post.style.left = `calc(${at(k)} + 18px)`;
      track.append(post);
    }
    const runner = document.createElement("canvas");
    runner.width = 72;
    runner.height = 80;
    const pen = runner.getContext("2d")!;
    pen.setTransform(1.6, 0, 0, 1.6, 36, 74);
    stamp(pen, color(i), p.gain ? "flight" : "idle");
    runner.style.left = at(p.score);
    track.append(runner);
    if (p.gain && !still)
      runner.animate([{ left: at(p.score - p.gain) }, { left: at(p.score) }], {
        duration: 300 + p.gain * 100,
        delay: 250,
        easing: "ease-out",
        fill: "backwards",
      });
    const gain = document.createElement("span");
    gain.textContent = p.gain ? `+${p.gain}` : "";
    const score = document.createElement("strong");
    score.textContent = String(p.score);
    row.append(name, track, gain, score);
    sheet.append(row);
  });
  return sheet;
}

const HorseGame = {
  mounted(this: HorseGameHook) {
    const stage = this.el;
    const canvas = stage.querySelector("canvas")!;
    const ctx = canvas.getContext("2d")!;
    const phase = stage.querySelector("#horse-phase")!;
    const round = stage.querySelector("#horse-round")!;
    const clock = stage.querySelector("#horse-clock")!;
    const hint = stage.querySelector("#horse-hint")!;
    const actions = stage.querySelector("#horse-actions")!;
    const results = stage.querySelector<HTMLElement>("#horse-results")!;
    const picker = stage.querySelector<HTMLElement>("#horse-pick")!;
    const sounds = createSounds();
    const anim = animator(sounds);
    const input = trackInput();
    let world: World;
    let bg: HTMLCanvasElement;
    let frame: Frame | null = null;
    let prediction: ReturnType<typeof predict> | null = null;
    let others: ReturnType<typeof interpolate>;
    let origin = 0,
      sent = 0;
    let elapsed = 0;
    let remote = 0;
    let last = 0;
    let vertical = false;
    let pointer: { x: number; y: number } | null = null;
    let view: View = { x: 0, y: 0, z: 1 };
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let hud = "";
    let cued = 0;
    const events = new AbortController();
    const { signal } = events;

    function controls(f: Frame, me: Player) {
      stage.dataset.phase = f.phase;
      phase.textContent = {
        pick: "Pick",
        build: me.card ? "Place" : "Build",
        ready: "Get ready",
        run: "Run",
        score: "Scores",
        ended: "Final scores",
      }[f.phase];
      round.textContent = `Round ${f.round}`;
      results.hidden = f.phase !== "score" && f.phase !== "ended";
      picker.hidden = f.phase !== "pick" || me.status === "waiting";
      if (f.phase === "run" && actions.querySelector("[data-move]") && me.status === "running") return;
      actions.replaceChildren();
      canvas.style.cursor = "default";
      if (!results.hidden) {
        results.replaceChildren(scoreboard(f));
        hint.textContent =
          f.phase === "ended"
            ? "Match complete"
            : f.verdict === "easy"
              ? "Everyone finished. No points."
              : f.verdict === "wipeout"
                ? "Nobody finished. No points."
                : "First +3 · Finish +2 · Coin +1 · Each trap kill +1";
      } else if (me.status === "waiting") {
        hint.textContent = "Joining next round";
      } else if (f.phase === "pick") {
        hint.textContent = me.card ? `Got the ${names[me.card.kind].toLowerCase()} · Waiting for the others` : "Grab one part from the crate";
        if (picker.firstElementChild?.getAttribute("data-round") !== String(f.round))
          picker.replaceChildren(crate(f, (card) => net.pick(f.round, card.slot)));
        claim(picker.firstElementChild as HTMLElement, f, me);
      } else if (f.phase === "build" && me.card && me.status === "building") {
        canvas.style.cursor = "crosshair";
        hint.textContent =
          me.card.kind === "remove"
            ? "Select a placed part to dismantle it."
            : me.card.kind === "weld"
              ? "Select a placed part to weld it into a beam."
              : `Place ${names[me.card.kind].toLowerCase()} on the grid`;
        if (me.card.kind in turns) {
          const button = document.createElement("button");
          button.textContent = turns[me.card.kind];
          button.onclick = rotate;
          actions.append(button);
        }
      } else if (f.phase === "build") {
        hint.textContent = me.card ? "Placed · Waiting for the other builders" : "No part this round · Waiting for the builders";
      } else {
        hint.textContent =
          me.status === "gone"
            ? "Disconnected · Back next round"
            : me.status === "out"
            ? "Out · Watching the course"
            : me.status === "clear"
              ? "Finished · Waiting for the remaining runners"
              : "Reach the flag · A / D or arrows to move · Hold Space to jump higher";
        if (navigator.maxTouchPoints && me.status === "running") {
          for (const [text, code] of [
            ["←", "ArrowLeft"],
            ["→", "ArrowRight"],
            ["Jump", "Space"],
          ]) {
            const button = document.createElement("button");
            button.dataset.move = code;
            button.textContent = text;
            button.onpointerdown = (e) => {
              button.setPointerCapture(e.pointerId);
              input.press(code);
            };
            button.onlostpointercapture = () => input.release(code);
            actions.append(button);
          }
        } else {
          const roster = document.createElement("div");
          roster.id = "horse-roster";
          f.players.forEach((p, i) => {
            const entry = document.createElement("span");
            entry.style.borderColor = color(i);
            entry.textContent = `${p.name}${p.id === me.id ? " (you)" : ""} · ${p.score}`;
            roster.append(entry);
          });
          actions.append(roster);
        }
      }
    }

    function receive(next: Frame) {
      const me = next.players.find((p) => p.id === world.you);
      if (!me) return;
      if (next.phase !== frame?.phase) {
        vertical = false;
        pointer = null;
        prediction = null;
        sounds.music(next.phase === "ended" ? null : next.phase === "run" ? `run-${world.id}` : "show");
        if (next.phase === "run") sounds.play("go", { gain: 0.6 });
        if (frame && next.phase === "score")
          for (let i = 0; i < me.gain; i++) sounds.play("point", { gain: 0.6, delay: 0.25 + i * 0.1 });
        if (frame && (next.phase === "ended" || (next.phase === "score" && !me.gain))) {
          const won = next.phase === "ended" && next.players.every((p) => p === me || p.score < me.score);
          sounds.play(won ? "win" : "flat", { gain: 0.6, delay: 0.2 });
        }
        if (next.phase === "run") {
          prediction = predict(world, next.pieces);
          cued = world.time - next.remaining;
          origin = performance.now() - (cued * 1000) / world.tick_rate;
          sent = 0;
          elapsed = 0;
          remote = 0;
        }
      }
      for (const p of next.players) {
        const was = frame?.players.find((o) => o.id === p.id);
        if (!was) continue;
        const gain = p.id === me.id ? 0.8 : 0.35;
        const placed = frame!.phase === "build" && frame!.remaining > 1 && was.status === "building" && p.status !== "building";
        if (p.card && !was.card) sounds.play("pick", { gain });
        if (placed && was.card) sounds.play(was.card.kind, { gain });
        if (p.coin && !was.coin) sounds.play("coin", { gain });
      }
      if (me.status === "running" || me.status === "out" || me.status === "clear") prediction?.reconcile(me, next.fired ?? {});
      else prediction = null;
      frame = next;
      others.push(next, ((performance.now() - origin) * world.tick_rate) / 1000);
      const key = [next.phase, next.round, me.status, next.cards.length, next.players.length, me.card?.slot].join(":");
      if (hud !== key) {
        hud = key;
        controls(next, me);
      }
      const time = next.phase === "ended" ? "" : `${Math.ceil(next.remaining / world.tick_rate)}s`;
      if (clock.textContent !== time) {
        clock.textContent = time;
        const left = Math.ceil(next.remaining / world.tick_rate);
        if (next.phase === "ready" || ((next.phase === "pick" || next.phase === "build") && left > 0 && left <= 3))
          sounds.play("tick", { gain: 0.5 });
      }
    }

    const net = connect(stage.dataset.room!, stage.dataset.token!, {
      onJoin: (joined) => {
        world = joined;
        bg = factory(joined);
        view = { x: 0, y: 0, z: Math.min(960 / joined.width, 448 / joined.height) };
        frame = null;
        hud = "";
        others = interpolate(world);
        if (joined.final) receive(joined.final);
      },
      onFrame: receive,
    });

    function rotate() {
      vertical = !vertical;
    }
    window.addEventListener(
      "keydown",
      (e) => {
        if (e.code === "KeyR" && !e.repeat) rotate();
      },
      { signal },
    );
    function aim(e: PointerEvent) {
      const rect = canvas.getBoundingClientRect();
      pointer = { x: ((e.clientX - rect.left) * 960) / rect.width, y: ((e.clientY - rect.top) * 448) / rect.height };
    }
    function preview(): Platform | null {
      const me = frame?.players.find((p) => p.id === world.you);
      if (!pointer || !me?.card || me.status !== "building") return null;
      const { kind, w: size } = me.card;
      const at = { x: view.x + pointer.x / view.z, y: view.y + pointer.y / view.z };
      const turn = vertical && (kind === "beam" || kind === "tube");
      const w = turn ? 32 : size,
        h = turn || kind === "charge" ? size : kind === "tripwire" ? 64 : kind === "ladder" ? 96 : 32;
      const dir = kind === "fan" || kind === "laser" ? (vertical ? -1 : 1) : undefined;
      return { kind, w, h, dir, x: Math.round((at.x - w / 2) / 32) * 32, y: Math.round((at.y - h / 2) / 32) * 32 };
    }
    canvas.addEventListener("pointermove", aim, { signal });
    canvas.addEventListener("pointerleave", () => (pointer = null), { signal });
    canvas.addEventListener(
      "pointerup",
      (e) => {
        aim(e);
        const p = preview();
        if (p && frame) net.place(frame.round, p.x, p.y, vertical);
      },
      { signal },
    );

    const pan = (x: number) => ((2 * x) / world.width - 1) * 0.7;
    const tripped = { plate: "plate", tripwire: "tripwire", trapdoor: "trapdoor", crumble: "crumble", pulse: "arm", flamer: "flamer", laser: "laser", crusher: "crusher" } as const;
    function cue(f: Frame, t: number) {
      for (const p of f.pieces) {
        const at = { pan: pan(p.x + p.w / 2) };
        if (p.kind === "pulse" && t % 90 === 60) sounds.play("arm", { ...at, gain: 0.3 });
        if (p.kind === "flamer" && t % 120 === 90) sounds.play("flamer", { ...at, gain: 0.35 });
        if (p.kind === "lift" && t % 60 === 0) sounds.play("lift", { ...at, gain: 0.25 });
        if (p.kind === "swing" && t % 30 === 0) sounds.play("swing", { ...at, gain: 0.25 });
        if (p.kind === "laser" && t % 75 === 50) sounds.play("laser", { ...at, gain: 0.3 });
        if (p.kind === "crusher" && t % 90 === 60) sounds.play("crusher", { ...at, gain: 0.35 });
        if (p.kind === "fan" && t % 45 === 0) sounds.play("fan", { ...at, gain: 0.15 });
        if (p.kind in tripped && f.fired[String(p.id)] === t) sounds.play(tripped[p.kind as keyof typeof tripped], { ...at, gain: 0.7 });
      }
      if (f.fired.panic === t) sounds.play("panic", { gain: 0.7 });
      if (f.fired.bridge === t) {
        sounds.play("lever", { gain: 0.7 });
        for (const b of world.bridges) sounds.play("bridge", { pan: pan(b.x + b.w / 2), gain: 0.5, delay: 0.05 });
      }
      if (world.train && t % world.train.every === 140) sounds.play("train", { pan: -0.7, gain: 0.6 });
      if (world.mulcher && t === 60) sounds.play("mulcher", { gain: 0.6 });
      for (const b of world.balls) if (t % (b.period / 2) === 0) sounds.play("swing", { pan: pan(b.x), gain: 0.5 });
      for (const l of world.landings) if (t === l.at) sounds.play("collapse", { pan: pan(l.x + l.w / 2), gain: 0.9 });
    }

    function frameView(players: Player[], phase: Frame["phase"], step: number) {
      const fit = Math.min(960 / world.width, 448 / world.height);
      const live = phase === "run" ? players.filter((p) => p.status === "running") : [];
      const me = live.find((p) => p.id === world.you);
      const placing = phase === "build" && preview() !== null;
      let z = fit,
        cx = world.width / 2,
        cy = world.height / 2;
      if (placing && pointer) {
        z = Math.max(fit, 0.6);
        cx = (pointer.x / 960) * world.width;
        cy = (pointer.y / 448) * world.height;
      }
      if (live.length) {
        const left = Math.min(...live.map((p) => p.x)) - 160,
          right = Math.max(...live.map((p) => p.x + 24)) + 160,
          top = Math.min(...live.map((p) => p.y)) - 160,
          bottom = Math.max(...live.map((p) => p.y + 32)) + 160;
        z = Math.max(Math.min(fit, 0.875), Math.min(0.875, Math.max(0.6, Math.min(960 / (right - left), 448 / (bottom - top)))));
        cx = (left + right) / 2;
        cy = (top + bottom) / 2;
        if (me) {
          const [hw, hh] = [480 / z - 120, 224 / z - 100];
          cx = Math.min(me.x + 12 + hw, Math.max(me.x + 12 - hw, cx));
          cy = Math.min(me.y + 16 + hh, Math.max(me.y + 16 - hh, cy));
        }
      }
      const [w, h] = [960 / z, 448 / z];
      const edge = (c: number, size: number, span: number) =>
        span >= size ? (size - span) / 2 : Math.min(size - span, Math.max(0, c - span / 2));
      const target = { x: edge(cx, world.width, w), y: edge(cy, world.height, h), z };
      const k = reduced.matches ? 1 : 1 - Math.exp(-step / 250);
      view = { x: view.x + (target.x - view.x) * k, y: view.y + (target.y - view.y) * k, z: view.z + (target.z - view.z) * k };
    }

    const render = (now: number) => {
      raf = requestAnimationFrame(render);
      const step = now - last;
      last = now;
      if (!frame) return;
      if (frame.phase !== "run") {
        frameView(frame.players, frame.phase, step);
        if (frame.phase !== "score" && frame.phase !== "ended") elapsed = 0;
        cued = 0;
        if (frame.phase !== "ready") input.sample();
        draw(ctx, bg, frame, frame.players, world.you, preview(), elapsed, anim, world, view);
        return;
      }
      const tick = ((now - origin) * world.tick_rate) / 1000;
      remote = Math.max(remote, tick - others.delay());
      if (prediction) {
        const due = Math.floor(tick);
        sent = Math.max(sent, due - 3);
        while (sent < due) {
          sent++;
          net.send(prediction.apply(input.sample()));
        }
      } else input.sample();
      const racing = prediction?.drawn(tick - 1).status === "running";
      const slowed = elapsed + (step * world.tick_rate) / 2000;
      elapsed = racing ? Math.max(elapsed, tick - 1) : Math.max(remote, Math.min(slowed, tick - 1));
      while (cued < Math.floor(elapsed)) cue(frame, ++cued);
      const players = others.snapshot(remote, elapsed);
      const index = players.findIndex((p) => p.id === world.you);
      if (prediction && index >= 0) players[index] = { ...players[index], ...prediction.drawn(elapsed) };
      frameView(players, frame.phase, step);
      draw(ctx, bg, frame, players, world.you, null, Math.max(0, elapsed), anim, world, view);
    };
    let raf = requestAnimationFrame(render);
    this.stop = () => {
      cancelAnimationFrame(raf);
      events.abort();
      input.stop();
      net.stop();
      sounds.stop();
    };
  },
  destroyed(this: HorseGameHook) {
    this.stop();
  },
};

export default HorseGame;
