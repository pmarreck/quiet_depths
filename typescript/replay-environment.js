import {environmentReading, hasEnvironment, rememberEnvironment} from './environment-readings.js';
import {renderMath} from './render-math-elm.js';

/**
 * @param {object} a
 * @param {object} b
 * @param {{time: number, wavePhase?: number}} out
 * @param {number} fraction
 */
export function interpolateEnvironment(a, b, out, fraction) {
  if (!hasEnvironment(a) && !hasEnvironment(b)) return;
  const left = environmentReading(a), right = environmentReading(b);
  const clock = {time: out.time, wavePhase: out.wavePhase};
  rememberEnvironment(out, renderMath({operation: 'replayEnvironment', left, right, clock, fraction}));
}
