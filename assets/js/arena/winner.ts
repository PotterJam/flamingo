import { characterAccent } from "./characters";
import type { createSounds } from "./sound";

export const showWinner = async (strip: HTMLElement, sounds: ReturnType<typeof createSounds>) => {
  if (strip.style.getPropertyValue("--accent")) return;
  const start = performance.now() - Number(strip.dataset.elapsed);
  strip.style.setProperty("--accent", characterAccent(strip.dataset.animal!));

  const name = strip.querySelector("strong")!;
  const width = name.parentElement!.clientWidth;
  if (name.offsetWidth > width * 2.7) {
    const letters = Array.from(new Intl.Segmenter().segment(name.textContent), (part) => part.segment);
    const middle = Math.ceil(letters.length / 2);
    const space = letters.findIndex((letter, i) => letter === " " && Math.abs(i - middle) < 4);
    const first = letters.splice(0, space < 0 ? middle : space);
    name.replaceChildren(first.join(""), document.createElement("br"), letters.join("").trim());
  }
  name.style.fontSize = `${Math.min(11 * width / name.offsetWidth, name.childElementCount ? 8.5 : 11)}cqw`;
  name.style.setProperty("--zoom", String(Math.min(1.55, width / name.offsetWidth)));

  const marks = strip.querySelectorAll<HTMLElement>(".arena-tally i");
  const interval = 1620 / Math.max(9, marks.length);
  const shots = Array.from(marks, (mark, i) => {
    const at = 766 + i * interval;
    mark.style.setProperty("--shot", `${at}ms`);
    return at;
  });

  for (const animation of strip.getAnimations({ subtree: true })) animation.currentTime = performance.now() - start;

  if (Number(strip.dataset.elapsed) >= 3000) return;
  await sounds.winnerReady();
  if (!strip.isConnected) return;
  const elapsed = performance.now() - start;
  if (elapsed < 395) sounds.slam((395 - elapsed) / 1000);
  for (const at of shots) {
    if (at > elapsed) sounds.shot((at - elapsed) / 1000);
  }
};
