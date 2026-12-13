import { characterAccent } from "./characters";
import type { createSounds } from "./sound";

export const showWinner = async (strip: HTMLElement, sounds: ReturnType<typeof createSounds>, start: number) => {
  strip.hidden = false;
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

  const slam = parseFloat(getComputedStyle(strip).getPropertyValue("--slam"));
  const marks = strip.querySelectorAll<HTMLElement>(".arena-tally i");
  const shots = Array.from(marks, (mark) => parseFloat(mark.style.getPropertyValue("--shot")));

  for (const animation of strip.getAnimations({ subtree: true })) animation.currentTime = performance.now() - start;

  if (performance.now() - start >= (shots.at(-1) ?? slam)) return;
  await sounds.winnerReady();
  if (!strip.isConnected) return;
  const elapsed = performance.now() - start;
  if (elapsed < slam) sounds.slam((slam - elapsed) / 1000);
  for (const at of shots) {
    if (at > elapsed) sounds.shot((at - elapsed) / 1000);
  }
};
