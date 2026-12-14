import { layer } from "./office";
import type { World } from "./protocol";
import type { Position } from "./rules";

const SCALE = 4;
const BLUR = 6;
const PAD = BLUR * SCALE * 3;

export const FOG_BRIGHTNESS = 0.51;
export const FOG_CONTRAST = 0.9;

export const createFogMask = () => {
  const sight = layer(1, 1);
  const fade = layer(1, 1);
  const backdrop = layer(1, 1);
  let last: Position[][] | undefined;
  let offset = { x: 0, y: 0 };
  let lastStrength = 1;

  const capture = (ctx: CanvasRenderingContext2D, polygons: Position[][], camera: Position & World["view"], strength: number) => {
    const { width, height, x, y } = camera;

    if (backdrop.canvas.width !== ctx.canvas.width || backdrop.canvas.height !== ctx.canvas.height) {
      backdrop.canvas.width = ctx.canvas.width;
      backdrop.canvas.height = ctx.canvas.height;
    }

    if (sight.canvas.width !== width + PAD * 2 || sight.canvas.height !== height + PAD * 2) {
      sight.canvas.width = width + PAD * 2;
      sight.canvas.height = height + PAD * 2;
      fade.canvas.width = Math.ceil(width / SCALE);
      fade.canvas.height = Math.ceil(height / SCALE);
      last = undefined;
    }

    backdrop.drawImage(ctx.canvas, 0, 0);

    if (polygons !== last || x !== offset.x || y !== offset.y || strength !== lastStrength) {
      last = polygons;
      offset = camera;
      lastStrength = strength;

      sight.setTransform(1, 0, 0, 1, PAD - x, PAD - y);
      sight.globalCompositeOperation = "copy";
      sight.globalAlpha = 1 - strength;
      sight.fillRect(x - PAD, y - PAD, sight.canvas.width, sight.canvas.height);
      sight.globalCompositeOperation = "source-over";
      sight.globalAlpha = 1;

      for (const polygon of polygons) {
        sight.beginPath();
        for (const point of polygon) sight.lineTo(point.x, point.y);
        sight.fill();
      }

      fade.setTransform(fade.canvas.width / width, 0, 0, fade.canvas.height / height, 0, 0);
      fade.globalCompositeOperation = "copy";
      fade.filter = `blur(${BLUR}px)`;
      fade.drawImage(sight.canvas, -PAD, -PAD);
    }
    return fade.canvas;
  };

  const mask = (ctx: CanvasRenderingContext2D, impact: boolean) => {
    ctx.save();
    ctx.globalCompositeOperation = "destination-in";
    ctx.drawImage(sight.canvas, offset.x - PAD, offset.y - PAD);
    ctx.resetTransform();
    ctx.globalCompositeOperation = "destination-over";
    if (impact) {
      ctx.fillStyle = "#120919";
      ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    } else {
      ctx.drawImage(backdrop.canvas, 0, 0);
    }
    ctx.restore();
  };

  const shade = (ctx: CanvasRenderingContext2D) => {
    const { width, height } = ctx.canvas;
    backdrop.save();
    backdrop.filter = `grayscale(1) brightness(${FOG_BRIGHTNESS}) contrast(${FOG_CONTRAST})`;
    backdrop.drawImage(ctx.canvas, 0, 0);
    backdrop.restore();

    ctx.save();
    ctx.globalCompositeOperation = "destination-in";
    ctx.drawImage(fade.canvas, 0, 0, width, height);
    ctx.globalCompositeOperation = "destination-over";
    ctx.drawImage(backdrop.canvas, 0, 0);
    ctx.restore();
  };

  return { capture, mask, shade };
};
