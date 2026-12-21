type Sample = {
  start: number;
  draw: number;
  end: number;
  actors: number;
  revision: number;
};

export const frameStats = (frames: Sample[]) => {
  const now = frames[frames.length - 1].start;
  const durations: number[] = [];
  const peaks = new Float32Array(100);
  const rows: Record<"Solo" | "Players" | "Cover", number[]> = { Solo: [], Players: [], Cover: [] };
  let recent = 0;

  for (let i = frames.length - 1; i > 0; i--) {
    const age = now - frames[i].start;
    if (age >= 10000) break;
    if (age < 1000) recent++;
    const frame = frames[i - 1];
    const ms = frames[i].start - frame.start;
    durations.push(ms);
    const bin = 99 - Math.floor(age / 100);
    peaks[bin] = Math.max(peaks[bin], ms);

    const changed = i >= 2 && frame.revision !== frames[i - 2].revision;
    const scene = changed ? "Cover" : frame.actors > 1 ? "Players" : "Solo";
    if (ms <= (rows[scene][0] ?? 0)) continue;
    rows[scene] = [ms, frame.draw - frame.start, frame.end - frame.draw, frames[i].start - frame.end];
  }

  const ms = (now - frames[frames.length - 1 - recent].start) / recent;
  durations.sort((a, b) => b - a);
  const slow = durations.slice(0, Math.ceil(durations.length / 100));
  const low = 1000 * slow.length / slow.reduce((sum, duration) => sum + duration, 0);
  return { fps: 1000 / ms, ms, low, worst: durations[0], peaks, rows, count: durations.length };
};

export const frameMeter = (panel: HTMLElement, canvas: HTMLCanvasElement) => {
  const headline = panel.querySelector("strong")!;
  const detail = panel.querySelector("span")!;
  const chart = panel.querySelector("canvas")!.getContext("2d")!;
  const breakdown = panel.querySelector("pre")!;
  const frames: Sample[] = [];
  let updated = 0;

  const reset = () => {
    frames.length = 0;
    panel.hidden = true;
  };
  document.addEventListener("visibilitychange", reset);

  const sample = (frame: Sample, mode: string) => {
    if (document.hidden) return;
    const now = frame.start;
    frames.push(frame);
    if (frames.length === 1) updated = now;
    if (now - updated < 250) return;
    updated = now;

    const { fps, ms, low, worst, peaks, rows, count } = frameStats(frames);
    frames.splice(0, Math.max(0, frames.length - count - 2));
    headline.textContent = `${Math.round(fps)} FPS  ${ms.toFixed(1)} ms  ·  1% low ${Math.round(low)} FPS`;
    detail.textContent = `${mode}  ${canvas.width}×${canvas.height}  ·  10s max ${Math.round(worst)} ms`;
    chart.clearRect(0, 0, 300, 24);
    const scale = 24 / Math.max(50, worst);
    for (const [i, peak] of peaks.entries()) {
      chart.fillStyle = peak > 2 * ms ? "#ff695b" : "#86a4af";
      chart.fillRect(i * 3, 24, 2, -Math.ceil(peak * scale));
    }
    const lines = ["Peak ms   Total   Game   Draw    Gap"];
    for (const [scene, values] of Object.entries(rows)) {
      const cells = values.length ? values.map(v => v.toFixed(1).padStart(7)).join("") : "      −".repeat(4);
      lines.push(scene.padEnd(8) + cells);
    }
    breakdown.textContent = lines.join("\n");
    panel.hidden = false;
  };

  return { sample, reset, stop: () => document.removeEventListener("visibilitychange", reset) };
};
