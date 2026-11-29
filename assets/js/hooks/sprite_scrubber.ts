import { BOOM_CELL, BOOM_FRAMES, CRATE_SIZE, SPELL_CELL, WIZARD, WIZARD_H, WIZARD_W, ready, wizardSheet } from "./arena_art";

type Tag = { name: string; frames: number[] };
type Sheet = { id: string; label: string; w: number; h: number; tags: Tag[] } & (
  | { url: string; count: number; names: string[] }
  | { images: string[]; names: string[] }
);

const BASE = "/images/spellslingers";
const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const each = (names: string[]) => names.map((name, i) => ({ name, frames: [i] }));

export function sheets(spellNames: string[], guide: string[], icons: string[]): Sheet[] {
  const poses = Object.entries(WIZARD).sort((a, b) => a[1] - b[1]);
  const count = poses[poses.length - 1][1] + 1;
  const names = range(0, count - 1).map((n) => poses.filter(([, f]) => f <= n).pop()![0] + (n < WIZARD.idle ? ` ${n + 1}` : ""));
  return [
    {
      id: "flamingo",
      label: "Flamingo",
      url: `${BASE}/wizard.webp`,
      w: WIZARD_W,
      h: WIZARD_H,
      count,
      names,
      tags: [
        { name: "Strut", frames: range(WIZARD.walk, WIZARD.idle - 1) },
        { name: "Idle, blink", frames: [WIZARD.idle, WIZARD.idle, WIZARD.idle, WIZARD.blink] },
        { name: "Wind-up and throw", frames: [WIZARD.aim, WIZARD.windup, WIZARD.release, WIZARD.follow, WIZARD.recover] },
        { name: "Jump", frames: [WIZARD.crouch, WIZARD.rise, WIZARD.flapUp, WIZARD.flapDown, WIZARD.fall, WIZARD.land] },
        { name: "Flap", frames: [WIZARD.flapUp, WIZARD.flapDown] },
        { name: "Hit", frames: [WIZARD.hurt, WIZARD.tumble, WIZARD.stand] },
        { name: "Cheer, dance", frames: [WIZARD.cheer, WIZARD.dance] },
        ...poses.filter(([, f]) => f >= WIZARD.idle).map(([name, f]) => ({ name, frames: [f] })),
        { name: "Every frame", frames: range(0, count - 1) },
      ],
    },
    {
      id: "spells",
      label: "Spell pictures",
      url: `${BASE}/spells.webp`,
      w: SPELL_CELL,
      h: SPELL_CELL,
      count: spellNames.length,
      names: spellNames,
      tags: [{ name: "Every frame", frames: range(0, spellNames.length - 1) }, ...each(spellNames)],
    },
    {
      id: "boom",
      label: "Explosion",
      url: `${BASE}/boom.webp`,
      w: BOOM_CELL,
      h: BOOM_CELL,
      count: BOOM_FRAMES,
      names: range(1, BOOM_FRAMES).map((n) => `Boom ${n}`),
      tags: [{ name: "Explosion", frames: range(0, BOOM_FRAMES - 1) }],
    },
    {
      id: "crates",
      label: "Crates",
      url: `${BASE}/crates.webp`,
      w: CRATE_SIZE,
      h: CRATE_SIZE,
      count: 2,
      names: ["Health", "Spell"],
      tags: [{ name: "Both", frames: [0, 1] }],
    },
    {
      id: "guide",
      label: "Guide scenes",
      images: guide.map((g) => `${BASE}/guide/${g}`),
      names: guide.map((g) => g.replace(/\.webp$/, "")),
      w: 640,
      h: 400,
      tags: [{ name: "Every scene", frames: range(0, guide.length - 1) }],
    },
    {
      id: "icons",
      label: "Uploaded icons",
      images: icons,
      names: icons.map((i) => i.split("/").pop()!),
      w: 128,
      h: 128,
      tags: [{ name: "Every picture", frames: range(0, icons.length - 1) }],
    },
  ];
}

interface Hook {
  el: HTMLElement;
  cleanup?: () => void;
}

const SpriteScrubber = {
  mounted(this: Hook) {
    const root = this.el;
    const data = JSON.parse(root.dataset.sprites!) as { spells: string[]; guide: string[]; icons: string[]; colors: string[] };
    const all = sheets(data.spells, data.guide, data.icons).filter((s) => ("images" in s ? s.images.length : s.count) > 0);
    const $ = <T extends HTMLElement>(name: string) => root.querySelector<T>(`[data-${name}]`)!;
    const canvas = $<HTMLCanvasElement>("view");
    const ctx = canvas.getContext("2d")!;
    const tagSelect = $<HTMLSelectElement>("tag");
    const scrub = $<HTMLInputElement>("scrub");
    const fps = $<HTMLInputElement>("fps");
    const zoom = $<HTMLInputElement>("zoom");
    const play = $<HTMLButtonElement>("play");
    const onion = $<HTMLInputElement>("onion");
    const flip = $<HTMLInputElement>("flip");
    const tint = $<HTMLSelectElement>("tint");
    const label = $("label");
    const strip = $("strip");
    const bg = $<HTMLSelectElement>("bg");

    const images = new Map<string, HTMLImageElement>();
    const image = (url: string) => {
      let img = images.get(url);
      if (!img) {
        img = new Image();
        img.src = url;
        img.onload = () => {
          draw();
          buildStrip();
        };
        images.set(url, img);
      }
      return img;
    };

    let sheet = all[0];
    let tag = sheet.tags[0];
    let at = 0;
    let playing = true;
    let last = performance.now();
    let rafId = 0;

    const source = (n: number): [CanvasImageSource, number, number, number, number] | null => {
      if ("images" in sheet) {
        const img = image(sheet.images[n]);
        return ready(img) ? [img, 0, 0, img.naturalWidth, img.naturalHeight] : null;
      }
      const img = image(sheet.url);
      if (!ready(img)) return null;
      const src = sheet.id === "flamingo" && tint.value ? wizardSheet(img, tint.value) : img;
      return [src, n * sheet.w, 0, sheet.w, sheet.h];
    };

    const paint = (c: CanvasRenderingContext2D, n: number, w: number, h: number, alpha = 1) => {
      const s = source(n);
      if (!s) return;
      const [img, sx, sy, sw, sh] = s;
      const k = Math.min(w / sw, h / sh);
      c.save();
      c.globalAlpha = alpha;
      c.translate(w / 2, h / 2);
      if (flip.checked) c.scale(-1, 1);
      c.drawImage(img, sx, sy, sw, sh, (-sw * k) / 2, (-sh * k) / 2, sw * k, sh * k);
      c.restore();
    };

    const draw = () => {
      const frame = tag.frames[at] ?? 0;
      const k = Number(zoom.value) / 100;
      canvas.width = Math.round(sheet.w * k);
      canvas.height = Math.round(sheet.h * k);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      canvas.dataset.bg = bg.value;
      if (onion.checked && tag.frames.length > 1) {
        paint(ctx, tag.frames[(at - 1 + tag.frames.length) % tag.frames.length], canvas.width, canvas.height, 0.25);
      }
      paint(ctx, frame, canvas.width, canvas.height);
      label.textContent = `${sheet.names[frame] ?? frame} · frame ${frame} · ${at + 1}/${tag.frames.length}`;
      scrub.max = String(tag.frames.length - 1);
      scrub.value = String(at);
      strip.querySelectorAll<HTMLElement>("[data-n]").forEach((el) => el.classList.toggle("is-current", Number(el.dataset.n) === frame));
    };

    const buildStrip = () => {
      strip.replaceChildren(
        ...tag.frames
          .filter((n, i) => tag.frames.indexOf(n) === i)
          .map((n) => {
            const cell = document.createElement("canvas");
            cell.width = 64;
            cell.height = Math.round((64 * sheet.h) / sheet.w);
            cell.dataset.n = String(n);
            cell.title = sheet.names[n] ?? String(n);
            cell.className = "workshop-frame";
            paint(cell.getContext("2d")!, n, cell.width, cell.height);
            cell.addEventListener("click", () => {
              playing = false;
              play.textContent = "Play";
              at = tag.frames.indexOf(n);
              draw();
            });
            return cell;
          }),
      );
      draw();
    };

    const fillTags = () => {
      tagSelect.replaceChildren(...sheet.tags.map((t, i) => new Option(`${t.name} (${t.frames.length})`, String(i))));
      tint.closest("label")!.hidden = sheet.id !== "flamingo";
    };

    const pickSheet = (id: string) => {
      sheet = all.find((s) => s.id === id) ?? all[0];
      tag = sheet.tags[0];
      at = 0;
      root.querySelectorAll<HTMLElement>("[data-sheet]").forEach((b) => b.classList.toggle("is-current", b.dataset.sheet === sheet.id));
      fillTags();
      buildStrip();
    };

    root.querySelectorAll<HTMLElement>("[data-sheet]").forEach((b) => {
      b.hidden = !all.some((s) => s.id === b.dataset.sheet);
      b.addEventListener("click", () => pickSheet(b.dataset.sheet!));
    });
    tint.replaceChildren(new Option("As painted", ""), ...data.colors.map((c) => new Option(c, c)));
    tagSelect.addEventListener("change", () => {
      tag = sheet.tags[Number(tagSelect.value)];
      at = 0;
      buildStrip();
    });
    scrub.addEventListener("input", () => {
      playing = false;
      play.textContent = "Play";
      at = Number(scrub.value);
      draw();
    });
    play.addEventListener("click", () => {
      playing = !playing;
      play.textContent = playing ? "Pause" : "Play";
    });
    for (const el of [zoom, onion, flip, bg]) el.addEventListener("input", draw);
    tint.addEventListener("change", buildStrip);

    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);
      if (!playing || tag.frames.length < 2) {
        last = now;
        return;
      }
      if (now - last >= 1000 / Number(fps.value)) {
        last = now;
        at = (at + 1) % tag.frames.length;
        draw();
      }
    };
    rafId = requestAnimationFrame(tick);
    pickSheet(all[0].id);
    this.cleanup = () => cancelAnimationFrame(rafId);
  },
  destroyed(this: Hook) {
    this.cleanup?.();
  },
};

export default SpriteScrubber;
