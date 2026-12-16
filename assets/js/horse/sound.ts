const effects = [
  "jump", "kick", "land", "slide", "spring", "vent", "belt", "ice", "glue", "pulse", "arm", "spikes", "saw", "beam",
  "remove", "charge", "splat", "fall", "time", "finish", "coin", "pick", "tick", "go", "point", "win", "flat",
  "lift", "flamer", "trapdoor", "crumble", "swing", "plate", "tripwire", "panic", "train", "mulcher", "lever", "bridge",
  "collapse", "catwalk", "ladder", "tube", "fan", "rubber", "laser", "crusher", "weld",
] as const;
export type Effect = (typeof effects)[number];
type Track = "show" | `run-${string}`;
type Voice = { gain?: number; pan?: number; delay?: number };

const MUSIC = 0.12;
const volume = () => (Number.isFinite(window.__soundVolume) ? window.__soundVolume : 100) / 100;

export const createSounds = () => {
  const ctx = new AudioContext();
  const out = ctx.createGain();
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -8;
  limiter.ratio.value = 8;
  out.connect(limiter).connect(ctx.destination);
  const clips = new Map<Effect | Track, AudioBuffer>();
  const slides = new Map<string, { source: AudioBufferSourceNode; level: GainNode }>();
  let wanted: Track | null = null;
  let music: { track: Track; source: AudioBufferSourceNode; level: GainNode } | null = null;

  const route = (gain: number, pan: number) => {
    const level = ctx.createGain();
    level.gain.value = gain;
    const panner = ctx.createStereoPanner();
    panner.pan.value = pan;
    level.connect(panner).connect(out);
    return level;
  };

  const syncMusic = () => {
    const buffer = wanted && clips.get(wanted);
    if (music?.track === wanted || ctx.state !== "running" || (wanted && !buffer)) return;
    const at = ctx.currentTime;
    if (music) {
      music.level.gain.setTargetAtTime(0, at, 0.12);
      music.source.stop(at + 0.6);
      music = null;
    }
    if (!wanted || !buffer) return;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const level = route(0, 0);
    level.gain.setTargetAtTime(MUSIC, at, 0.08);
    source.connect(level);
    source.start(at);
    music = { track: wanted, source, level };
  };

  const loading = new Map<Effect | Track, Promise<void>>();
  const load = (name: Effect | Track) => {
    const fetched = loading.get(name) ?? fetch(`/sounds/horse/${name}.mp3`, { priority: "low" })
      .then((response) => response.arrayBuffer())
      .then((data) => ctx.decodeAudioData(data))
      .then((buffer) => void (ctx.state !== "closed" && clips.set(name, buffer)));
    loading.set(name, fetched);
    return fetched;
  };
  const effectsLoaded = Promise.all(effects.map(load));

  const unlock = () => void ctx.resume();
  const syncVolume = () => (out.gain.value = volume());
  syncVolume();
  ctx.addEventListener("statechange", syncMusic);
  window.addEventListener("keydown", unlock);
  window.addEventListener("pointerdown", unlock);
  window.addEventListener("flamingo:volumechange", syncVolume);

  const play = (effect: Effect, { gain = 1, pan = 0, delay = 0 }: Voice = {}) => {
    const buffer = clips.get(effect);
    if (!buffer || volume() === 0 || ctx.state !== "running") return;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = 0.95 + Math.random() * 0.1;
    source.connect(route(gain, pan));
    source.start(ctx.currentTime + delay);
  };

  return {
    play,
    death(cause: string | null, own: boolean, pan: number) {
      const gain = own ? 1 : 0.5;
      if (cause === "fall" || cause === "time") return play(cause, { gain, pan });
      play("splat", { gain, pan });
      if (cause === "spikes" || cause === "saw" || cause === "pulse" || cause === "flamer" || cause === "mulcher" || cause === "laser" || cause === "crusher")
        play(cause, { gain: gain * 0.7, pan });
    },
    slide(id: string, on: boolean, gain: number, pan: number) {
      const voice = slides.get(id);
      const buffer = clips.get("slide");
      if (on && !voice && buffer && ctx.state === "running") {
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.loop = true;
        const level = route(0, pan);
        level.gain.setTargetAtTime(gain, ctx.currentTime, 0.02);
        source.connect(level);
        source.start();
        slides.set(id, { source, level });
      } else if (!on && voice) {
        voice.level.gain.setTargetAtTime(0, ctx.currentTime, 0.03);
        voice.source.stop(ctx.currentTime + 0.2);
        slides.delete(id);
      }
    },
    music(track: Track | null) {
      wanted = track;
      if (track) void effectsLoaded.then(() => load(track)).then(syncMusic);
      syncMusic();
    },
    stop() {
      ctx.removeEventListener("statechange", syncMusic);
      window.removeEventListener("keydown", unlock);
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("flamingo:volumechange", syncVolume);
      void ctx.close();
    },
  };
};

export type Sounds = ReturnType<typeof createSounds>;
