type TimerPayload = { start_time?: string | null; end_time?: string | null };

interface TurnDrainHook {
  el: HTMLElement;
  handleEvent: <T>(event: string, callback: (payload: T) => void) => void;
}

const TurnDrain = {
  mounted(this: TurnDrainHook) {
    const bar = this.el.firstElementChild as HTMLElement;

    const moveTo = (progress: number) => {
      bar.style.left = `${progress * 100}%`;
    };

    const place = (startTime?: string | null, endTime?: string | null) => {
      const start = Date.parse(startTime ?? "");
      const end = Date.parse(endTime ?? "");
      const now = Date.now();
      const running = Number.isFinite(start) && Number.isFinite(end) && end > now;

      bar.style.transition = "none";
      moveTo(running ? Math.max(0, (now - start) / (end - start)) : Number.isFinite(end) ? 1 : 0);
      if (!running) return;

      bar.getBoundingClientRect();
      const pace = matchMedia("(prefers-reduced-motion: reduce)").matches ? `steps(${Math.ceil((end - now) / 1000)})` : "linear";
      bar.style.transition = `left ${end - now}ms ${pace}`;
      moveTo(1);
    };

    place(this.el.dataset.startTime, this.el.dataset.endTime);
    this.handleEvent<TimerPayload>("set_timer", ({ start_time, end_time }) => place(start_time, end_time));
  },
};

export default TurnDrain;
