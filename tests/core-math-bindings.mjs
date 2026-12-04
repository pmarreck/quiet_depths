import assert from 'node:assert/strict';

const trig = 'sin|cos|tan|asin|acos|atan|atan2|sinh|cosh|tanh|asinh|acosh|atanh';
const mathMember = new RegExp(String.raw`\bMath\s*(?:(?:\?\.|\.)\s*(${trig})\b|(?:\?\.)?\[\s*['"](${trig})['"]\s*\])`, 'g');
const mathDestructure = /\{([^{}]*)\}\s*=\s*Math\b/g;
const trigProperty = new RegExp(String.raw`(?:^|,)\s*(${trig})\b`, 'g');
const qualifiedMath = /\b(?:globalThis|self|window|global)\s*(?:(?:\?\.|\.)\s*Math\b|(?:\?\.)?\[\s*['"]Math['"]\s*\])/;
const gameMathImport = /\bimport\s*\{[^}\n]*\bgameMath\s+as\s+Math\b[^}\n]*\}\s*from\s*['"]\.\/game-math\.js['"]/;

// The packaging linker wraps Elm's worker and UI. The renderer and the
// authored modules import the same provider. Only the provider itself
// borrows the host's ordinary constants and operations from Math.
export function auditTrigonometry(file, source) {
  const nativeBoundary = file === 'core-math-runtime.js'
    ? source.replace('Object.create(globalThis.Math)', '') : source;
  assert.doesNotMatch(nativeBoundary, qualifiedMath, file + ' accesses the host Math namespace');

  const operations = new Set();
  for (const [, dot, bracket] of source.matchAll(mathMember)) operations.add(dot ?? bracket);
  for (const [, properties] of source.matchAll(mathDestructure)) {
    for (const [, operation] of properties.matchAll(trigProperty)) operations.add(operation);
  }
  if (operations.size === 0) return operations;

  const linked = file === 'mission-picker.js'
    ? source.startsWith("globalThis.quietDepthsElmReady = import('./game-math.js').then(({gameMath:Math}) => {")
    : file === 'sim-worker-core-math.js'
      ? /^\(\(\) => \{\n  const pending = \[\];\n  self\.onmessage = .*\n  import\('\.\/game-math\.js'\)\.then\(async \(\{gameMath:Math,/.test(source)
      : gameMathImport.test(source);
  assert.ok(linked, file + ' uses trigonometry without the packaged CoreMath binding');
  return operations;
}
