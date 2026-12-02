import {renderMath} from './render-math-elm.js';

/** @typedef {import('./replay-events.ts').ReplayEvent['kind']} Kind */
/** @typedef {{x: number, y: number, depth: number}} Point */
/** @typedef {{yaw: number, pitch: number, zoom: number}} Rotation */
/** @typedef {{focus: Point, yaw: number, pitch: number, distance: number}} Camera */
/** @type {{delay: Record<Kind, number>, labels: Record<Kind, string>, lead: number, aftermath: number}} */
export const replayMetadata = renderMath({operation: 'replayMetadata'});

/** @param {unknown} frame @param {unknown} event @param {Rotation} rotation @returns {Camera} */
export const replayCamera = (frame, event, rotation) => renderMath({operation: 'replayCamera', frame, event, rotation});
