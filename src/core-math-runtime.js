// ECMAScript's elementary operations that depend on the host math library.
export const kernelNames = Object.freeze([
  'acos','asin','atan','atan2','cbrt','cos','exp','expm1','hypot','log','log2','log10',
  'pow','sin','tan','tanh',
]);

export function instantiateCoreMath(binary, uncertified) {
  if (WebAssembly.Module.imports(binary).length) throw new Error('Unexpected CoreMath imports');
  const kernels = new WebAssembly.Instance(binary).exports;
  const math = Object.create(globalThis.Math);
  for (const name of kernelNames) {
    const kernel = kernels['cr_' + name];
    if (typeof kernel !== 'function') throw new Error('Missing CoreMath kernel: ' + name);
    math[name] = kernel;
  }
  if (typeof kernels.cm_sqrt64 !== 'function') throw new Error('Missing CoreMath square root');
  math.sqrt = kernels.cm_sqrt64;
  math.atan2 = (y, x) => {
    const angle = kernels.cr_atan2(y, x);
    if (Number.isNaN(angle) && Number.isFinite(y) && Number.isFinite(x)) uncertified();
    return angle;
  };
  // The C pow contract differs from JavaScript at these special operands.
  math.pow = (x, y) => Number.isNaN(y) || (!Number.isFinite(y) && Math.abs(x) === 1)
    ? NaN : kernels.cr_pow(x, y);
  math.hypot = (...values) => {
    if (values.length < 2) return values.length ? Math.abs(values[0]) : 0;
    let length = kernels.cr_hypot(values[0], values[1]);
    for (const value of values.slice(2)) length = kernels.cr_hypot(length, value);
    return length;
  };
  return Object.freeze(math);
}

export function compilePatrolMath(batch) {
  const inputs = ['f64', 'f64', 'f64', 'f64', 'f64'];
  const coordinates = ['f64', 'f64'];
  return Object.freeze({
    // Position, heading in degrees, speed, and elapsed seconds.
    project: batch.compileDirect(
      '$2 pi fmul 180.0 fdiv sincos $3 fmul $4 fmul $0 fadd f. $3 fmul $4 fmul $1 fadd f.',
      inputs, coordinates,
    ),
    // Fix position, east and north velocity, and fix age in seconds.
    projectContact: batch.compileDirect(
      '$2 $4 fmul $0 fadd f. $3 $4 fmul $1 fadd f.',
      inputs, coordinates,
    ),
    distance: batch.compileDirect(
      '$0 $2 fsub $1 $3 fsub hypot f.',
      ['f64', 'f64', 'f64', 'f64'], ['f64'],
    ),
    separation: batch.compileDirect(
      '$0 $3 fsub $1 $4 fsub hypot $2 $5 fsub hypot f.',
      ['f64', 'f64', 'f64', 'f64', 'f64', 'f64'], ['f64'],
    ),
    rudderYaw: batch.compileDirect(
      '3.0 $0 5.0 fdiv tanh fmul $1 fmul $2 fmul f.',
      ['f64', 'f64', 'f64'], ['f64'],
    ),
    planeFlow: batch.compileDirect(
      '$0 5.0 fdiv tanh fdup fmul f.',
      ['f64'], ['f64'],
    ),
    combinedPropulsionSpeed: batch.compileDirect(
      '$0 3.0 pow $1 $2 fmul 3.0 pow fadd cbrt f.',
      ['f64', 'f64', 'f64'], ['f64'],
    ),
  });
}
