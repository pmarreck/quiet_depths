import {compileHullAxes,compilePatrolExpressions,compilePatrolMath,compileSinCos,instantiateCoreMath} from './core-math-runtime.js';
import {compileShelfPredicate,createChartDepthSamplers} from './chart-depth-frames.js';
import {createHullWaveSums} from './hull-wave-frame.js';
import {compileSurfaceHeight,createWakeCutSampler} from './wake-cut-frame.js';
import {Batch} from './core-math/batch.mjs';
export const defaultMathProvider = 'core-math-wasm/sha256:080848da7320694f4cc66c5ef2538211074e6e56d2b532be510c4356be4e1dcb';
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
