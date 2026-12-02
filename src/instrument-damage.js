import {renderMath} from './render-math-elm.js';
export {signalOpacity, lensFilter} from './render-math-elm.js';

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} width
 * @param {number} height
 * @param {number} health
 */
export function drawSonarGlass(ctx, width, height, health) {
  const glass = renderMath({operation: 'sonarGlass', health});
  if (glass === null) return;
  ctx.save();
  ctx.globalAlpha = glass.alpha;
  ctx.lineWidth = 1;
  ctx.strokeStyle = '#a4b9af';
  ctx.beginPath();
  for (const [[startX, startY], ...points] of glass.paths) {
    ctx.moveTo(startX * width, startY * height);
    for (const [x, y] of points) ctx.lineTo(x * width, y * height);
  }
  ctx.stroke();
  ctx.restore();
}
