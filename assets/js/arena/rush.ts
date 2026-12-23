import { layer } from "./office";
import type { Player, World } from "./protocol";
import { dashing, type Position } from "./rules";
import { LINGER, sampleStrokes, type Stroke } from "./smear";

const CEL = 1 / 12;

export type Rush = { from: Position; to: Position; heading: number; start: number; end: number; remaining: number; cel: number; strokes: Stroke[] };

export const createRushes = (world: World) => {
  const rushes = new Map<string, Rush>();
  const tile = layer(384, 384, { willReadFrequently: true });
  tile.scale(4, 4);

  const track = (player: Player, time: number, pose: (brush: CanvasRenderingContext2D) => void) => {
    let rush = rushes.get(player.id);
    if (!dashing(player, world)) return rush && time - rush.end < LINGER ? rush : undefined;

    const { x, y, heading, dash } = player;
    if (!rush || dash > rush.remaining || time - rush.end > 0.25) {
      rush = { from: { x, y }, to: { x, y }, heading, start: time, end: time, remaining: dash, cel: -1, strokes: [] };
      rushes.set(player.id, rush);
    }
    Object.assign(rush, { to: { x, y }, end: time, remaining: dash });

    const cel = Math.floor((time - rush.start) / CEL);
    if (cel === rush.cel) return rush;

    tile.clearRect(0, 0, 96, 96);
    tile.save();
    tile.translate(48, 48);
    tile.rotate(-heading);
    tile.translate(-x, -y);
    pose(tile);
    tile.restore();

    Object.assign(rush, { cel, strokes: sampleStrokes(tile) });
    return rush;
  };

  return { track, reset: () => rushes.clear() };
};
