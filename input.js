import {renderMath} from './render-math-elm.js';

// The native table retains source identity for simultaneously held inputs.
export class HeldInput {
  /** @type {Map<unknown, string>} */
  sources = new Map();
  /** @type {Set<string>} */
  keys = new Set();

  /** @param {unknown} source @param {string} key */
  press(source, key) {
    this.sources.set(source, key);
    this.sync();
  }

  /** @param {unknown} source */
  release(source) {
    this.sources.delete(source);
    this.sync();
  }

  clear() {
    this.sources.clear();
    this.keys.clear();
  }

  sync() {
    /** @type {string[]} */
    const held = renderMath({operation:'shortcutInput',mode:'held',actions:[...this.sources.values()]});
    this.keys.clear();
    for (const action of held) this.keys.add(action);
  }
}
