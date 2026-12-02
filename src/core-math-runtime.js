// ECMAScript's elementary operations that depend on the host math library.
export const kernelNames = Object.freeze([
  'acos','asin','atan','atan2','cbrt','cos','exp','expm1','hypot','log','log2','log10',
  'pow','sin','tan','tanh',
]);

// An import-free module exporting f64.sqrt. It is an IEEE 754 operation
// rather than a CORE-MATH libm kernel. See scripts/package-core-math.mjs.
const sqrtInstruction = Uint8Array.of(
  0,97,115,109,1,0,0,0,1,6,1,96,1,124,1,124,3,2,1,0,
  7,8,1,4,115,113,114,116,0,0,10,7,1,5,0,32,0,159,11,
);

export function instantiateCoreMath(bytes, uncertified) {
  const binary = new WebAssembly.Module(bytes);
  if (WebAssembly.Module.imports(binary).length) throw new Error('Unexpected CoreMath imports');
  const kernels = new WebAssembly.Instance(binary).exports;
  const math = Object.create(globalThis.Math);
  for (const name of kernelNames) {
    const kernel = kernels['cr_' + name];
    if (typeof kernel !== 'function') throw new Error('Missing CoreMath kernel: ' + name);
    math[name] = kernel;
  }
  math.sqrt = new WebAssembly.Instance(new WebAssembly.Module(sqrtInstruction)).exports.sqrt;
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
