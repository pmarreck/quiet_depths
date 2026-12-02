import {renderMath} from './render-math-elm.js';
import {readingsOf, transmissionNotice} from './worker-readings.ts';
export {sonarRangeFraction, hydrophoneStrength, hydrophoneTrace} from './render-math-elm.js';
export {sonarRanges as SONAR_RANGES} from './station-input.js';

/**
 * @param {import('./patrol-world.ts').World} patrol
 * @param {boolean} opticalActive
 * @param {boolean} soundOn
 * @returns {import('./elm-ports.ts').StatusTicker_Reading}
 */
export function noticeInput(patrol, opticalActive, soundOn, view = '', rate = 1, paused = false, blackout = false) {
  const {notices, watch, lamp} = readingsOf(patrol);
  return renderMath({
    operation: 'noticeInput', patrol, opticalActive, soundOn, view, rate, paused, blackout,
    notices, watch, lamp, transmission: transmissionNotice(patrol),
  });
}

/** @param {number} width @param {number} height */
export function sonarLayout(width, height, mini = false) {
  return renderMath({operation: 'sonarLayout', width, height, mini});
}

// Keep native interactive row elements alive while telemetry changes underneath a press.
/**
 * @template T
 * @param {HTMLElement} container
 * @param {T[]} items
 * @param {(item: T) => unknown} keyOf
 * @param {(item: T) => HTMLElement} create
 * @param {(node: HTMLElement, item: T) => void} update
 */
export function reconcileKeyedChildren(container, items, keyOf, create, update) {
  const old = new Map(Array.from(container.children, element => {
    const node = /** @type {HTMLElement} */ (element);
    return [node.dataset.rowKey, node];
  }));
  const keep = new Set();
  items.forEach((item, index) => {
    const key = String(keyOf(item));
    let node = old.get(key);
    if (!node) {
      node = create(item);
      node.dataset.rowKey = key;
    }
    update(node, item);
    keep.add(node);
    if (container.children[index] !== node) container.insertBefore(node, container.children[index] || null);
  });
  for (const node of [...container.children]) if (!keep.has(node)) node.remove();
}
