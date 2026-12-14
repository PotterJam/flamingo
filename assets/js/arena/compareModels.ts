import { drawCharacter, markBody, type Motion } from "./characters";
import type { DrawModel } from "./blender";
import { layer, type Lighting } from "./office";
import type { Player, World } from "./protocol";

export const compareModels = (ctx: CanvasRenderingContext2D, world: World, lighting: Lighting) => {
  const pair = layer(576, 288);
  const motions = new Map<number, Motion>();
  pair.scale(3, 3);

  return {
    capture(player: Player, angle: number, time: number, step: number, model: DrawModel) {
      const transform = ctx.getTransform();
      const { x, y } = transform.transformPoint({ x: player.x - 48, y: player.y - 48 });
      pair.clearRect(0, 0, 192, 96);

      for (const left of [0, 96]) {
        let motion = motions.get(left);
        if (!motion || time - motion.time > 0.25 || !player.alive) {
          motion = { x: player.x, y: player.y, angle, time };
          motions.set(left, motion);
        }
        const marked = !left && !player.alive;
        pair.save();
        pair.drawImage(ctx.canvas, x, y, 96 * transform.a, 96 * transform.d, left, 0, 96, 96);
        pair.translate(left + 48 - player.x, 48 - player.y);
        if (marked) pair.globalAlpha = 0.52;
        drawCharacter(pair, player, angle, time, world, lighting, motion, step, left ? model : undefined);
        motion.time = time;
        if (marked) markBody(pair, player, true);
        pair.restore();
      }
    },

    show() {
      const size = Math.min(192, Math.floor(ctx.canvas.width / 5));
      ctx.save();
      ctx.translate(16, 64);
      ctx.fillStyle = "#131326";
      ctx.fillRect(0, 0, size * 2, size + 26);
      ctx.drawImage(pair.canvas, 0, 26, size * 2, size);
      ctx.fillRect(size - 1, 26, 2, size);
      ctx.fillStyle = "#fff1cd";
      ctx.font = "italic 900 14px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("CURRENT", size / 2, 18);
      ctx.fillText("BLENDER", size * 1.5, 18);
      ctx.restore();
    },
  };
};
