import {surveyedShelfDepth} from './chart-depth-frames.js';
import {compileSailLoad} from './sail-load-frame.js';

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

// Keep the worker's existing refusal path for an uncertified finite angle.
function certifiedBearing(program, uncertified) {
  return (...args) => {
    try {
      return program(...args);
    } catch (error) {
      if (error?.code !== 'unresolved_rounding') throw error;
      uncertified();
      return NaN;
    }
  };
}

export function compileSinCos(batch) {
  return batch.compileDirect('$0 sincos f. f.', ['f64'], ['f64', 'f64']);
}

export function compileHullAxes(batch) {
  return batch.compileDirect('$0 pi fmul 180.0 fdiv sincos f. f. $1 sincos f. f. $2 sincos f. f.',
    ['f64', 'f64', 'f64'], ['f64', 'f64', 'f64', 'f64', 'f64', 'f64']);
}

export function compilePatrolExpressions(batch, programs, validate = false) {
  const calls = programs.map(({code, inputs, relation}, index) => {
    const compile = () => batch.compileDirect(relation ? 'i32 f64 stacktypes ' + code : code,
      Array(inputs).fill('f64'), [relation ? 'i32' : 'f64']);
    const bind = () => {
      const wasm = compile();
      return relation ? (...args) => wasm(...args) !== 0 : wasm;
    };
    if (validate) return bind();
    let run;
    return (...args) => {
      // Calls from generated expressions use the index directly. After the
      // first call they reach the compiled function without this lazy stub.
      if (!run) calls[index] = run = bind();
      return run(...args);
    };
  });
  return calls;
}

export function compilePatrolMath(batch, uncertified) {
  const inputs = ['f64', 'f64', 'f64', 'f64', 'f64'];
  const coordinates = ['f64', 'f64'];
  const bearing = 'atan2 180.0 fmul pi fdiv 360.0 fadd 360.0 fmod f.';
  const hullLimit = '0.15 0.35 $0 fmul 100.0 fdiv fadd 0.5 $1 fmul 100.0 fdiv fadd 220.0 fmul fround';
  return Object.freeze({
    // Sim.Finite.ratio in one call. Clamp the divisor magnitude before
    // division, restore the signs separately even under complete underflow,
    // and reserve MAX for Nothing. A zero numerator gives positive zero.
    checkedRatio: batch.compileDirect(`
      $1 0.0 f<> $1 fabs 1.7976931348623157e308 f<
      $0 0.0 f= 0.0
        $0 fabs $1 fabs 2.2250738585072014e-308 fmax fdiv
        fdup 1.7976931348623157e308 f<
          2.2250738585072014e-308 fmax
          $0 0.0 f< -1.0 1.0 fselect fmul
          $1 0.0 f< -1.0 1.0 fselect fmul
        1.7976931348623157e308 fselect
      fselect
      1.7976931348623157e308 fselect 1.7976931348623157e308 fselect f.
    `, coordinates, ['f64']),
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
    // Vertical speed, depth, through-water speed, pitch, buoyancy, and dt.
    // As in Sim.Finite.endFade, settle both readings at the normal floor.
    diveTravel: batch.compileDirect(`
      $3 sincos
      $2 fneg fmul $0 fsub 0.8 fmul
      $4 fswap fadd $5 fmul $0 fswap fadd 3.2 fmin -2.8 fmax
      fdup fabs 2.2250738585072014e-308 f<= 0.0 fswap fselect
      fdup f. $5 fmul $1 fadd 330.0 fmin 0.0 fmax
      fdup 2.2250738585072014e-308 f<= 0.0 fswap fselect f.
      $2 fmul f.
    `, ['f64', 'f64', 'f64', 'f64', 'f64', 'f64'], ['f64', 'f64', 'f64']),
    // Speed in knots, depth, operating fraction, and propeller radius.
    // Zero denotes a missing (strictly positive) pressure ratio. Select
    // the divisor first so a stopped shaft never divides by zero.
    propellerSample: batch.compileDirect(`
      $0 13.0 fmul $2 fmul fdup f.
      fdup pi fmul 30.0 fdiv $3 fmul fdup fmul
      $0 0.514444 fmul fdup fmul fswap fadd 512.5 fmul
      fdup 0.0 f> fdup 0.0 f> 1.0 fselect
      101325.0 1025.0 9.81 fmul 0.0 $1 $3 fsub fmax fmul fadd 2300.0 fsub fswap fdiv
      0.0 fselect fdup 1.7976931348623157e308 f< 0.0 fselect fdup f.
      fdup 0.0 f> fswap 0.0 f<>
      1.25 fswap fsub 1.25 fdiv 1.0 fmin 0.0 fmax 0.0 fselect 0.0 fselect f.
    `, ['f64', 'f64', 'f64', 'f64'], ['f64', 'f64', 'f64']),
    combinedPropulsionSpeed: batch.compileDirect(
      '$0 3.0 pow $1 $2 fmul 3.0 pow fadd cbrt f.',
      ['f64', 'f64', 'f64'], ['f64'],
    ),
    bearingFrom: certifiedBearing(
      batch.compileDirect('$0 $1 ' + bearing, coordinates, ['f64']), uncertified,
    ),
    bearingOfPoints: certifiedBearing(
      batch.compileDirect('$2 $0 fsub $3 $1 fsub ' + bearing, ['f64', 'f64', 'f64', 'f64'], ['f64']),
      uncertified,
    ),
    turnDelta: batch.compileDirect('$0 $1 fsub 540.0 fadd 360.0 fmod 180.0 fsub f.', coordinates, ['f64']),
    wrapHeading: batch.compileDirect('$0 360.0 fmod 360.0 fadd 360.0 fmod f.', ['f64'], ['f64']),
    hullLimit: batch.compileDirect(hullLimit + ' f.', coordinates, ['f64']),
    pressureAt: batch.compileDirect(
      '2 1 0 ' + hullLimit + ' fdup $2 f< select 1.12 fmul $2 f< select .',
      ['f64', 'f64', 'f64'], ['i64'],
    ),
    leakOccurs: batch.compileDirect(
      '$2 $0 fneg 0.012 0.075 $1 fmul fadd fmul expm1 fneg f< .',
      ['f64', 'f64', 'f64'], ['i64'],
    ),
    implosionOccurs: batch.compileDirect(
      '$2 $0 fneg $1 0.12 fsub fmul 0.035 fmul expm1 fneg f< .',
      ['f64', 'f64', 'f64'], ['i64'],
    ),
    energyRates: batch.compileDirect(
      '0.009 0.18 $0 fabs $3 fdiv 3.0 pow fmul fadd f. ' +
      '0.004 0.032 0.0 $0 fabs $4 fdiv 3.0 pow $2 0.2 fdiv $3 $4 fdiv 3.0 pow fmul fsub fmax fmul fadd 0.1 $1 fmul fadd f.',
      inputs, coordinates,
    ),
    waveDisplacedPose: batch.compileDirect(
      '$0 $2 $3 2.0 fdiv $4 fsub fmul fadd f. $1 $2 $5 atan fmul fadd f. $2 0.45 fmul $6 atan fmul f.',
      ['f64', 'f64', 'f64', 'f64', 'f64', 'f64', 'f64'], ['f64', 'f64', 'f64'],
    ),
    randomUnit: batch.compileDirect(
      'u32 f64 stacktypes $0 to_float 4294967296.0 fdiv f.',
      ['u32'], ['f64'],
    ),
    innerShelfDepth: batch.compileDirect(
      surveyedShelfDepth('$0', '$1') + ' f.', coordinates, ['f64'],
    ),
    sailLoad: compileSailLoad(batch, uncertified),
    min: batch.compileDirect('$0 $1 fmin f.', coordinates, ['f64']),
    max: batch.compileDirect('$0 $1 fmax f.', coordinates, ['f64']),
    clamp: batch.compileDirect('$0 $1 $2 fmin fmax f.', ['f64', 'f64', 'f64'], ['f64']),
    abs: batch.compileDirect('$0 fabs f.', ['f64'], ['f64']),
    sign: batch.compileDirect('$0 0.0 f< -1.0 $0 0.0 f> 1.0 $0 fselect fselect f.', ['f64'], ['f64']),
    remainder: batch.compileDirect('$0 $1 fmod f.', coordinates, ['f64']),
    equalNumbers: batch.compileDirect('i32 f64 stacktypes $0 $1 f= .', coordinates, ['i32']),
    compareNumbers: batch.compileDirect('i32 f64 stacktypes 0 -1 1 $0 $1 f< select $0 $1 f= select .', coordinates, ['i32']),
    isNaN: batch.compileDirect('i32 f64 stacktypes $0 fisnan .', ['f64'], ['i32']),
    isInfinite: batch.compileDirect('i32 f64 stacktypes $0 fabs 1.0 0.0 fdiv f= .', ['f64'], ['i32']),
    // ECMAScript ToInt32 truncates, wraps, and maps nonfinite numbers to zero.
    toInt32: batch.compileDirect(`
      i32 f64 stacktypes
      $0 4294967296.0 fmod ftrunc
      fdup 2147483648.0 f>= fdup 4294967296.0 fsub fswap fselect
      fdup -2147483648.0 f< fdup 4294967296.0 fadd fswap fselect
      $0 fisfinite 0.0 fselect to_int .
    `, ['f64'], ['i32']),
  });
}
