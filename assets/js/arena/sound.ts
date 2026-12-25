import { cues, environment, footstep, spatial } from "./acoustics";
import type { Piece, World } from "./protocol";
import type { Position } from "./rules";
import type { Textures } from "./textures";
import type { Contact } from "./stride";

const clipsToLoad = [...(Object.keys(cues) as (keyof typeof cues)[]), "reload", "slam", "hit", "kill", "death"] as const;
type Clip = (typeof clipsToLoad)[number];

const volume = () => (Number.isFinite(window.__soundVolume) ? window.__soundVolume : 100) / 100;

const decode = async (ctx: BaseAudioContext, clip: Clip, signal?: AbortSignal) => {
  const response = await fetch(`/sounds/arena/${clip}.mp3`, { priority: "low", signal });
  if (!response.ok) throw new Error(`${response.status} loading ${clip}`);
  return ctx.decodeAudioData(await response.arrayBuffer());
};

export const preloadSounds = (art: Textures) => {
  const ctx = new OfflineAudioContext(1, 1, 48000);
  const sounds = new Map<Clip, Promise<AudioBuffer | undefined>>();
  for (const clip of ["toss", "bounce", "blast"] as const) {
    sounds.set(clip, art.prepare(clip, () => decode(ctx, clip, art.signal)));
  }
  return sounds;
};

export const createSounds = (preloaded?: ReturnType<typeof preloadSounds>) => {
  const ctx = new AudioContext();
  const out = ctx.createGain();
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -8;
  limiter.ratio.value = 8;
  const ceiling = ctx.createDynamicsCompressor();
  ceiling.threshold.value = -2;
  ceiling.knee.value = 0;
  ceiling.ratio.value = 20;
  ceiling.attack.value = 0;
  ceiling.release.value = 0.1;
  const trim = ctx.createGain();
  trim.gain.value = 0.877;
  out.connect(limiter).connect(ceiling).connect(trim).connect(ctx.destination);
  const clips: Partial<Record<Clip, AudioBuffer>> = {};
  const guitars = new Set<GainNode>();

  const load = async (clip: Clip) => {
    const buffer = await preloaded?.get(clip);
    if (ctx.state !== "closed") clips[clip] = buffer ?? await decode(ctx, clip);
  };
  const loading = new Map(clipsToLoad.map((clip) => [clip, load(clip)]));

  const enable = document.querySelector<HTMLButtonElement>("#arena-enable-sound");
  const unlock = () => ctx.resume();
  const syncVolume = () => {
    out.gain.value = volume();
    if (enable) enable.hidden = ctx.state === "running" && volume() > 0;
  };
  const enableSound = () => {
    unlock();
    if (volume() > 0) return;
    const slider = document.querySelector<HTMLInputElement>("#sound-volume-slider")!;
    slider.value = localStorage.getItem("flamingo_sound_previous_volume") || "100";
    slider.dispatchEvent(new Event("input"));
  };

  syncVolume();
  enable?.addEventListener("click", enableSound);
  ctx.addEventListener("statechange", syncVolume);
  window.addEventListener("keydown", unlock);
  window.addEventListener("pointerdown", unlock);
  window.addEventListener("flamingo:volumechange", syncVolume);

  const voice = (gain: number, pan: number) => {
    const level = ctx.createGain();
    level.gain.value = gain;
    const panner = ctx.createStereoPanner();
    panner.pan.value = pan;
    level.connect(panner).connect(out);
    return level;
  };

  const play = (clip: Clip, { gain = 1, pan = 0, cutoff = 0, delay = 0 } = {}) => {
    const buffer = clips[clip];
    if (!buffer || volume() === 0 || ctx.state !== "running") return;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    if (clip !== "kill" && clip !== "death") source.playbackRate.value = 0.96 + Math.random() * 0.08;
    const level = voice(gain, pan);
    if (clip === "kill") {
      guitars.add(level);
      source.onended = () => guitars.delete(level);
    }
    if (cutoff) {
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = cutoff;
      source.connect(filter).connect(level);
    } else source.connect(level);
    source.start(ctx.currentTime + delay);
    return source;
  };

  const dry = () => {
    if (volume() === 0) return;
    const at = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = "square";
    osc.frequency.setValueAtTime(2400, at);
    osc.frequency.exponentialRampToValueAtTime(1440, at + 0.03);
    const level = voice(1, 0);
    level.gain.setValueAtTime(0.25, at);
    level.gain.exponentialRampToValueAtTime(0.0001, at + 0.03);
    osc.connect(level);
    osc.start(at);
    osc.stop(at + 0.03);
  };

  return {
    winnerReady: () => Promise.all([unlock(), loading.get("pistol"), loading.get("slam")]),
    shot: (delay = 0, weapon: "pistol" | "shotgun" = "pistol") => play(weapon, { gain: 0.78, delay }),
    async toss() {
      await Promise.all([unlock(), loading.get("toss")]);
      play("toss", cues.toss);
    },
    nearby(world: World, listener: Position, source: Position, clip: keyof typeof cues) {
      const mix = spatial(world, listener, source, clip);
      if (mix) play(mix.clip, mix);
    },
    footstep(world: World, listener: Position, source: Position, contact: Contact, viewer: Position) {
      const mix = footstep(world, listener, source, contact, viewer);
      if (mix) play(mix.clip, mix);
    },
    reload: () => play("reload", { gain: 0.8 }),
    dry,
    slam: (delay = 0) => play("slam", { delay }),
    hit: () => play("hit", { gain: 0.85 }),
    kill: () => play("kill"),
    death() {
      const now = ctx.currentTime;
      for (const { gain } of guitars) {
        gain.setValueAtTime(gain.value, now);
        gain.linearRampToValueAtTime(0, now + 0.02);
      }
      guitars.clear();
      play("death");
    },
    environment(world: World, listener: Position, struck: Piece[], shattered: Piece[]) {
      for (const mix of environment(world, listener, struck, shattered)) {
        play(mix.clip, mix);
      }
    },
    stop: () => {
      enable?.removeEventListener("click", enableSound);
      ctx.removeEventListener("statechange", syncVolume);
      window.removeEventListener("keydown", unlock);
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("flamingo:volumechange", syncVolume);
      ctx.close();
    },
  };
};
