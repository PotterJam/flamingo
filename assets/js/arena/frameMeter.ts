export const frameStats = (times: number[]) => {
  const now = times[times.length - 1];
  const durations: number[] = [];
  const peaks = new Float32Array(100);
  let recent = 0;

  for (let i = times.length - 1; i > 0; i--) {
    const age = now - times[i];
    if (age >= 10000) break;
    if (age < 1000) recent++;
    const ms = times[i] - times[i - 1];
    durations.push(ms);
    const bin = 99 - Math.floor(age / 100);
    peaks[bin] = Math.max(peaks[bin], ms);
  }

  const ms = (now - times[times.length - 1 - recent]) / recent;
  durations.sort((a, b) => b - a);
  const slow = durations.slice(0, Math.ceil(durations.length / 100));
  const low = 1000 * slow.length / slow.reduce((sum, duration) => sum + duration, 0);
  return { fps: 1000 / ms, ms, low, worst: durations[0], peaks, count: durations.length };
};

export const frameMeter = (panel: HTMLElement, canvas: HTMLCanvasElement) => {
  const headline = panel.querySelector("strong")!;
  const detail = panel.querySelector("span")!;
  const chart = panel.querySelector("canvas")!.getContext("2d")!;
  const times: number[] = [];
  let updated = 0;

  const reset = () => {
    times.length = 0;
    panel.hidden = true;
  };
  document.addEventListener("visibilitychange", reset);

  const sample = (now: number, mode: string) => {
    if (document.hidden) return;
    times.push(now);
    if (times.length === 1) updated = now;
    if (now - updated < 250) return;
    updated = now;

    const { fps, ms, low, worst, peaks, count } = frameStats(times);
    times.splice(0, times.length - count - 1);
    headline.textContent = `${Math.round(fps)} FPS  ${ms.toFixed(1)} ms  ·  1% low ${Math.round(low)} FPS`;
    detail.textContent = `${mode}  ${canvas.width}×${canvas.height}  ·  10s max ${Math.round(worst)} ms`;
    chart.clearRect(0, 0, 300, 24);
    const scale = 24 / Math.max(50, worst);
    for (const [i, peak] of peaks.entries()) {
      chart.fillStyle = peak > 2 * ms ? "#ff695b" : "#86a4af";
      chart.fillRect(i * 3, 24, 2, -Math.ceil(peak * scale));
    }
    panel.hidden = false;
  };

  return { sample, reset, stop: () => document.removeEventListener("visibilitychange", reset) };
};
