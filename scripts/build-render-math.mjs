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
if (!/^\(function\(scope\)\{/.test(source) ||
  !source.endsWith(compilerWrapper) ||
  source.split(exportStart).length !== 2 ||
  !source.includes('var ' + calculate + ' = function (') ||
  !source.includes('function _Json_wrap(') ||
  !source.includes('function _Json_unwrap(')) {
  throw new Error('Unexpected optimized Elm format for the render calculation');
}

const body = source.slice(0, source.indexOf(exportStart));
writeFileSync(output, 'const render = {};\n' + body + `
scope.calculate = input => _Json_unwrap(${calculate}(_Json_wrap(input)));
}(render));
export function renderMath(input) {
  const result = render.calculate(input);
  if (Object.hasOwn(result, 'problem')) throw new Error(result.problem);
  return result.answer;
}
`);
