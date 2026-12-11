type TimerPayload = { start_time?: string | null; end_time?: string | null };

interface SleighTimerHook {
  el: HTMLElement;
  handleEvent: <T>(event: string, callback: (payload: T) => void) => void;
}

const SleighTimer = {
  mounted(this: SleighTimerHook) {
    const sleigh = this.el.firstElementChild as HTMLElement;

    const moveTo = (progress: number) => {
      sleigh.style.left = `${progress * 100}%`;
      sleigh.style.transform = `translateX(${-progress * 100}%)`;
    };

    const place = (startTime?: string | null, endTime?: string | null) => {
      const start = Date.parse(startTime ?? "");
      const end = Date.parse(endTime ?? "");
      const now = Date.now();
      const running = Number.isFinite(start) && Number.isFinite(end) && end > now;

      sleigh.style.transition = "none";
      moveTo(running ? Math.max(0, (now - start) / (end - start)) : Number.isFinite(end) ? 1 : 0);
      if (!running) return;

      sleigh.getBoundingClientRect();
      sleigh.style.transition = `left ${end - now}ms linear, transform ${end - now}ms linear`;
      moveTo(1);
    };

    place(this.el.dataset.startTime, this.el.dataset.endTime);
    this.handleEvent<TimerPayload>("set_timer", ({ start_time, end_time }) => place(start_time, end_time));
  },
};

export default SleighTimer;
