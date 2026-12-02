import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const [output, raw] = process.argv.slice(2);
if (!output || !raw) throw new Error('Usage: build-render-math.mjs MODULE.js COMPILER-OUTPUT.js');
execFileSync('elm', ['make', 'elm/RenderMath.elm', '--optimize', '--output=' + raw], {stdio: 'inherit'});

// The browser draws and photographs a frame synchronously. Link the compiled
// pure calculation at build time so it can use the renderer's current frame,
// with no Elm runtime or port scheduler changes. Fail if the pinned compiler
// changes the wrapper, JSON functions or symbol this adapter depends on.
const source = readFileSync(raw, 'utf8').trimEnd();
const exportStart = "\n_Platform_export({'RenderMath':";
const compilerWrapper = '}(this));';
const calculate = '$author$project$RenderMath$calculate';
const scalar = {
  exp: '$author$project$Sim$Math$exp',
  expm1: '$author$project$Sim$Math$expm1',
  tanh: '$author$project$Sim$Math$tanh',
  cbrt: '$author$project$Sim$Math$cbrt',
  savable: '$author$project$Sim$Finite$savable',
  lensFilter: '$author$project$InstrumentDamage$lensFilter',
};
const opacity = '$author$project$InstrumentDamage$signalOpacity';
if (!/^\(function\(scope\)\{/.test(source) ||
  !source.endsWith(compilerWrapper) ||
  source.split(exportStart).length !== 2 ||
  !source.includes('var ' + calculate + ' = function (') ||
  !source.includes('var ' + opacity + ' = F4(') ||
  !source.includes('function _Json_wrap(') ||
  !source.includes('function _Json_unwrap(')) {
  throw new Error('Unexpected optimized Elm format for the render calculation');
}

// Unary functions accept the native number directly, including -0 and
// nonfinite inputs, and need no request object on each render or save call.
for (const [name, symbol] of Object.entries(scalar)) {
  if (!source.includes('var ' + symbol + ' = function ('))
    throw new Error('Missing optimized Elm scalar function ' + name);
}
const assignments = Object.entries(scalar).map(([name, symbol]) => `scope.${name} = ${symbol};`).join('\n');
const body = source.slice(0, source.indexOf(exportStart));
writeFileSync(output, 'const render = {};\n' + body + `
scope.calculate = input => _Json_unwrap(${calculate}(_Json_wrap(input)));
${assignments}
scope.signalOpacity = (health, phase, seconds, reducedMotion) => A4(${opacity}, health, phase, seconds, reducedMotion);
}(render));
export const {exp, expm1, tanh, cbrt, savable, lensFilter, signalOpacity} = render;
export function renderMath(input) {
  const result = render.calculate(input);
  if (Object.hasOwn(result, 'problem')) throw new Error(result.problem);
  return result.answer;
}
`);
