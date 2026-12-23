const FORWARD_LIMIT = 1.85;
const REVERSE_LIMIT = 1.3;

export type Hips = { angle: number; reversed: boolean };

const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));

export const turnHips = (hips: Hips, across: number, forward: number, dt: number) => {
  const moving = Math.hypot(across, forward) > 0.25;
  const travel = Math.atan2(-across, forward);

  const reversed = moving ? Math.abs(travel) > (hips.reversed ? REVERSE_LIMIT : FORWARD_LIMIT) : hips.reversed;
  const target = !moving ? 0 : reversed ? travel + Math.PI : travel;

  if (reversed !== hips.reversed && Math.abs(wrap(target - hips.angle)) > Math.PI / 2) {
    hips.angle = wrap(hips.angle + Math.PI);
  }

  hips.reversed = reversed;
  hips.angle += wrap(target - hips.angle) * (1 - Math.exp(-dt * 18));
};
