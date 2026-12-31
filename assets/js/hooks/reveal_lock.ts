interface RevealLockHook {
  updated: () => void;
  el: HTMLButtonElement;
  entry?: string;
  opensAt: number;
  timer?: number;
  focused: boolean;
  refresh: () => void;
}

const RevealLock = {
  mounted(this: RevealLockHook) {
    this.updated();
    this.el.addEventListener("click", () =>
      setTimeout(() => {
        this.opensAt = Math.max(this.opensAt, performance.now() + 500);
        this.refresh();
      })
    );
  },

  updated(this: RevealLockHook) {
    if (this.entry !== this.el.dataset.entry) {
      this.entry = this.el.dataset.entry;
      const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
      this.opensAt = performance.now() + (still ? 500 : Number(this.el.dataset.lockMs));
    }
    this.refresh();
  },

  destroyed(this: RevealLockHook) {
    clearTimeout(this.timer);
  },

  refresh(this: RevealLockHook) {
    clearTimeout(this.timer);
    const drawing = document.querySelector("#revealed-entries li:last-child canvas[data-replaying]");
    if (drawing) this.opensAt = performance.now() + Number(this.el.dataset.lockMs);

    const wait = this.opensAt - performance.now();
    this.focused ||= document.activeElement === this.el;
    this.el.disabled = wait > 0;

    if (wait > 0) {
      this.timer = setTimeout(() => this.refresh(), drawing ? 50 : wait);
      return;
    }

    if (this.focused && document.activeElement === document.body) this.el.focus();
    this.focused = false;
  },
};

export default RevealLock;
