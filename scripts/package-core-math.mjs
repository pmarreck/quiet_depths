import {createHash} from 'node:crypto';
import {cp, mkdir, readFile, readdir, writeFile} from 'node:fs/promises';
import {join, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {compileShelfPredicate} from '../src/chart-depth-frames.js';
import {compilePatrolExpressions, compilePatrolMath, instantiateCoreMath} from '../src/core-math-runtime.js';
import {linkCoreMath} from './link-core-math.mjs';
import {linkNumericKernels, lowerPatrolArithmetic} from './patrol-arithmetic.mjs';
import {workerScript} from './sim-worker-script.mjs';

const [site, pkg, stockWorker, coreRenderer] = process.argv.slice(2);
const bytes = await readFile(join(pkg,'lib/core-math.wasm'));
const digest = createHash('sha256').update(bytes).digest('hex');
const provider = 'core-math-wasm/sha256:' + digest;
const metadata = join(pkg,'share/core-math');
const batchHost = join(metadata, 'batch.mjs');
const batchModules = (await readdir(metadata)).filter(name => /^batch(?:-.+)?\.mjs$/.test(name));
const {Batch} = await import(pathToFileURL(resolve(batchHost)));
const module = new WebAssembly.Module(bytes);
const uncertified = () => { throw new Error('Uncertified angle in the package check'); };
const math = instantiateCoreMath(module, uncertified);
const batch = new Batch(module);
const projected = compilePatrolMath(batch, uncertified).project(4, 3, 0, 2, 5);
const shelfPredicate = compileShelfPredicate(batch);
if (math.hypot(3,4) !== 5 || math.sqrt(9) !== 3 || projected[0] !== 4 || projected[1] !== 13 ||
    !shelfPredicate(0,0) || shelfPredicate(4500,0) || shelfPredicate(0,-4500) || shelfPredicate(0,5600))
  throw new Error('The packaged math kernels failed their startup check');
const inventory = JSON.parse(await readFile(join(metadata,'kernels.json'),'utf8'));
const origin = JSON.parse(await readFile(join(metadata,'provenance.json'),'utf8'));
if (!origin.commit || origin.target !== 'wasm32-freestanding') throw new Error('Unpinned or unexpected CoreMath package');

const elmWorker = await readFile(stockWorker,'utf8');
const elmUi = await readFile(join(site,'mission-picker.js'),'utf8');
const linked = lowerPatrolArithmetic(linkNumericKernels(linkCoreMath(elmWorker,'patrol')));
compilePatrolExpressions(batch,linked.programs,true);
console.log('Compiled and audited '+linked.programs.length+' distinct patrol arithmetic programs');
const runtime = `import {compileHullAxes,compilePatrolExpressions,compilePatrolMath,compileSinCos,instantiateCoreMath} from './core-math-runtime.js';
import {compileShelfPredicate,createChartDepthSamplers} from './chart-depth-frames.js';
import {createHullWaveSums} from './hull-wave-frame.js';
import {compileSurfaceHeight,createWakeCutSampler} from './wake-cut-frame.js';
import {Batch} from './core-math/batch.mjs';
export const defaultMathProvider = '${provider}';
const url = new URL('./core-math.wasm', import.meta.url);
const response = await fetch(url);
if (!response.ok) throw new Error('Could not load CoreMath Wasm');
const bytes = await response.arrayBuffer();
const digest = [...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(byte=>byte.toString(16).padStart(2,'0')).join('');
if ('core-math-wasm/sha256:' + digest !== defaultMathProvider) throw new Error('CoreMath Wasm does not match the game build');
let unresolved = false;
export const mathUncertified = () => unresolved;
const module = new WebAssembly.Module(bytes);
const uncertified = () => {
  unresolved = true;
  if (typeof document !== 'undefined') throw new Error('Could not certify a compass angle');
};
export const gameMath = instantiateCoreMath(module, uncertified);
let batch;
const batchMath = () => batch ??= new Batch(module);
export const registerFrame = options => batchMath().registerFrame(options);
let shelf;
const withinShelf = (x,y) => (shelf ??= compileShelfPredicate(batchMath()))(x,y);
export const {sampleOffshoreDepth,sampleChartTriple} = createChartDepthSamplers(registerFrame, withinShelf);
let sineCosine, hullAxes;
export const sinCos = radians => (sineCosine ??= compileSinCos(batchMath()))(radians);
export const sampleHullAxes = (heading, pitch, roll) => (hullAxes ??= compileHullAxes(batchMath()))(heading, pitch, roll);
let hullWaveSums;
export const sampleHullWaves = (geometry, unwrap, x, y, angle, phase, speed, scale) =>
  (hullWaveSums ??= createHullWaveSums(registerFrame, sinCos, unwrap(geometry)))(x, y, angle, phase, speed, scale);
let waveHeight, wakeCuts;
export const sampleWaveHeight = (waves, unwrap, x, y, phase, scale) =>
  (waveHeight ??= compileSurfaceHeight(batchMath(), unwrap(waves)))(x, y, phase, scale);
export const sampleWakeCuts = (waves, unwrap, origin, angles, sea, columns) =>
  (wakeCuts ??= createWakeCutSampler(registerFrame, sampleHullAxes, unwrap(waves)))(origin, angles, sea, columns);
export async function preparePatrolMath() {
  return compilePatrolMath(batchMath(), uncertified);
}
export const preparePatrolExpressions = programs => compilePatrolExpressions(batchMath(), programs);
`;
const worker = `(() => {
  const pending = [];
  self.onmessage = event => pending.push(event);
  import('./game-math.js').then(async ({gameMath:Math,mathUncertified,preparePatrolMath,preparePatrolExpressions,sampleOffshoreDepth,sampleChartTriple,sampleHullWaves,sampleWaveHeight,sampleWakeCuts,sampleHullAxes}) => {
    const patrolMath = await preparePatrolMath();
    const patrolExpressions = preparePatrolExpressions(${JSON.stringify(linked.programs)});
    (function() {
${linked.source}
    }).call(self);
${workerScript('',provider,'mathUncertified')}
    for (const event of pending) self.onmessage(event);
  }).catch(error => {
    const refuse = () => self.postMessage({error: 'CoreMath worker startup failed: ' + error.message});
    self.onmessage = refuse;
    for (const event of pending) refuse(event);
  });
})();
`;
const page = `globalThis.quietDepthsElmReady = import('./game-math.js').then(({gameMath:Math}) => {
(function() {
${linkCoreMath(elmUi)}
}).call(globalThis);
});
`;
const browserBatch = join(site, 'core-math');
await mkdir(browserBatch);
await Promise.all([
  writeFile(join(site,'core-math.wasm'), bytes, {flag:'wx'}),
  ...batchModules.map(name => cp(join(metadata,name),join(browserBatch,name))),
  writeFile(join(site,'core-math-provenance.json'), JSON.stringify({...origin, provider, sha256:digest, kernels:inventory})+'\n', {flag:'wx'}),
  writeFile(join(site,'game-math.js'), runtime),
  writeFile(join(site,'sim-worker-core-math.js'), worker, {flag:'wx'}),
  writeFile(join(site,'mission-picker.js'), page),
  cp(coreRenderer,join(site,'render-math-elm.js')),
  cp(join(metadata,'licenses'),join(site,'licenses','core-math'),{recursive:true}),
]);
