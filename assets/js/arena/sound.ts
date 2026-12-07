const FILES = { pistol: "/sounds/arena/pistol.mp3", reload: "/sounds/arena/reload.mp3" };
const OTHERS_GAIN = 0.45;
const PAN = 0.6;

type Clip = keyof typeof FILES;

const volume = () => (Number.isFinite(window.__soundVolume) ? window.__soundVolume : 100) / 100;

export const createSounds = () => {
  const ctx = new AudioContext();
  const out = ctx.createGain();
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -8;
  limiter.ratio.value = 8;
  out.connect(limiter).connect(ctx.destination);
  const clips: Partial<Record<Clip, AudioBuffer>> = {};

  (Object.keys(FILES) as Clip[]).forEach((clip) =>
    fetch(FILES[clip])
      .then((response) => response.arrayBuffer())
      .then((data) => ctx.decodeAudioData(data))
      .then((buffer) => (clips[clip] = buffer)),
  );

  const unlock = () => ctx.resume();
  window.addEventListener("pointerdown", unlock);

  const voice = (gain: number, pan: number) => {
    out.gain.value = volume();
    const level = ctx.createGain();
    level.gain.value = gain;
    const panner = ctx.createStereoPanner();
    panner.pan.value = pan;
    level.connect(panner).connect(out);
    return level;
  };

  const play = (clip: Clip, gain = 1, pan = 0) => {
    const buffer = clips[clip];
    if (!buffer || volume() === 0) return;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = 0.96 + Math.random() * 0.08;
    source.connect(voice(gain, pan));
    source.start();
  };

  const blip = (frequency: number, duration: number, gain: number, wave: OscillatorType) => {
    if (volume() === 0) return;
    const at = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = wave;
    osc.frequency.setValueAtTime(frequency, at);
    osc.frequency.exponentialRampToValueAtTime(frequency * 0.6, at + duration);
    const level = voice(1, 0);
    level.gain.setValueAtTime(gain, at);
    level.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    osc.connect(level);
    osc.start(at);
    osc.stop(at + duration);
  };

  const panFor = (x: number, width: number) => ((x / width) * 2 - 1) * PAN;

  return {
    shot: () => play("pistol"),
    otherShot: (x: number, width: number) => play("pistol", OTHERS_GAIN, panFor(x, width)),
    reload: () => play("reload", 0.8),
    dry: () => blip(2400, 0.03, 0.25, "square"),
    hit: () => {
      blip(1800, 0.06, 0.35, "triangle");
      blip(2700, 0.05, 0.2, "sine");
    },
    kill: () => {
      blip(220, 0.18, 0.5, "square");
      blip(1800, 0.08, 0.3, "triangle");
    },
    stop: () => {
      window.removeEventListener("pointerdown", unlock);
      ctx.close();
    },
  };
};
