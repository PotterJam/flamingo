import { cues, environment, spatial } from "./acoustics";
import type { Piece, World } from "./protocol";
import type { Position } from "./rules";

type Clip = keyof typeof cues | "reload" | "slam";

const volume = () => (Number.isFinite(window.__soundVolume) ? window.__soundVolume : 100) / 100;

export const createSounds = () => {
  const ctx = new AudioContext();
  const out = ctx.createGain();
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -8;
  limiter.ratio.value = 8;
  out.connect(limiter).connect(ctx.destination);
  const clips: Partial<Record<Clip, AudioBuffer>> = {};
  const noise = ctx.createBuffer(1, ctx.sampleRate / 4, ctx.sampleRate);
  noise.getChannelData(0).forEach((_, i, data) => (data[i] = Math.random() * 2 - 1));

  const loading = new Map<Clip, Promise<AudioBuffer>>();
  for (const clip of [...Object.keys(cues), "reload", "slam"] as Clip[]) {
    const loaded = fetch(`/sounds/arena/${clip}.mp3`)
      .then((response) => response.arrayBuffer())
      .then((data) => ctx.decodeAudioData(data))
      .then((buffer) => (clips[clip] = buffer));
    loading.set(clip, loaded);
  }

  const unlock = () => ctx.resume();
  const syncVolume = () => (out.gain.value = volume());
  window.addEventListener("pointerdown", unlock);
  window.addEventListener("flamingo:volumechange", syncVolume);

  const voice = (gain: number, pan: number) => {
    syncVolume();
    const level = ctx.createGain();
    level.gain.value = gain;
    const panner = ctx.createStereoPanner();
    panner.pan.value = pan;
    level.connect(panner).connect(out);
    return level;
  };

  const play = (clip: Clip, { gain = 1, pan = 0, cutoff = 0, delay = 0 } = {}) => {
    const buffer = clips[clip];
    if (!buffer || volume() === 0) return;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = 0.96 + Math.random() * 0.08;
    const level = voice(gain, pan);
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

  const thud = (from: number, to: number, duration: number, gain: number) => {
    if (volume() === 0) return;
    const at = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.frequency.setValueAtTime(from, at);
    osc.frequency.exponentialRampToValueAtTime(to, at + duration);
    const body = voice(1, 0);
    body.gain.setValueAtTime(gain, at);
    body.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    osc.connect(body);
    osc.start(at);
    osc.stop(at + duration);
    const slap = ctx.createBufferSource();
    slap.buffer = noise;
    const muffle = ctx.createBiquadFilter();
    muffle.type = "lowpass";
    muffle.frequency.value = 900;
    const contact = voice(1, 0);
    contact.gain.setValueAtTime(gain * 0.6, at);
    contact.gain.exponentialRampToValueAtTime(0.0001, at + duration / 2);
    slap.connect(muffle).connect(contact);
    slap.start(at);
    slap.stop(at + duration / 2);
  };

  return {
    winnerReady: () => Promise.all([unlock(), loading.get("pistol"), loading.get("slam")]),
    shot: (delay = 0) => play("pistol", { delay }),
    otherShot(world: World, listener: Position, source: Position) {
      const mix = spatial(world, listener, source, "pistol");
      if (mix) play(mix.clip, mix);
    },
    reload: () => play("reload", { gain: 0.8 }),
    dry,
    slam: (delay = 0) => play("slam", { delay }),
    hit: () => thud(170, 60, 0.07, 0.9),
    kill: () => thud(120, 38, 0.15, 1),
    environment(world: World, listener: Position, struck: Piece[], shattered: Piece[]) {
      for (const mix of environment(world, listener, struck, shattered)) {
        play(mix.clip, mix);
      }
    },
    stop: () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("flamingo:volumechange", syncVolume);
      ctx.close();
    },
  };
};
