import {renderMath} from './render-math-elm.js';

const codec = input => renderMath({operation: 'replayCodec', ...input});
const {marker} = codec({kind: 'metadata'});

/** @param {unknown} value */
export function exactJson(value) {
  return JSON.stringify(value, (_key, part) => {
    if (typeof part === 'string' && part.startsWith(marker)) return marker + part;
    if (typeof part === 'number' && (Object.is(part, -0) || !Number.isFinite(part)))
      return codec({kind: 'number', value: part});
    return part;
  });
}

/** @param {string} json */
export function fromExactJson(json) {
  return JSON.parse(json, (_key, part) =>
    typeof part === 'string' && part.startsWith(marker) ? codec({kind: 'parse', text: part}) : part);
}
