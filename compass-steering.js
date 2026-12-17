import {pointerHeading} from './station-geometry.js';

export {pointerHeading};

// Capture the pointer so a drag keeps steering after leaving the compass.
/**
 * @param {HTMLElement} element
 * @param {() => number} actualHeading
 * @param {(heading: number) => void} steer
 */
export function attachCompassSteering(element, actualHeading, steer) {
  /** @type {number | null} */
  let pointer = null;
  /** @param {PointerEvent} event */
  const headingAt = event => {
    const box = element.getBoundingClientRect();
    return pointerHeading(event.clientX - box.left, event.clientY - box.top, box.width, box.height, actualHeading());
  };
  element.addEventListener('pointerdown', event => {
    const heading = headingAt(event);
    if (heading === null || pointer !== null) return;
    pointer = event.pointerId;
    element.setPointerCapture(event.pointerId);
    event.preventDefault();
    steer(heading);
  });
  element.addEventListener('pointermove', event => {
    if (event.pointerId !== pointer) return;
    const heading = headingAt(event);
    if (heading !== null) steer(heading);
  });
  /** @param {PointerEvent} event */
  const release = event => {
    if (event.pointerId === pointer) pointer = null;
  };
  element.addEventListener('pointerup', release);
  element.addEventListener('pointercancel', release);
}
