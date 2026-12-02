import {createHash} from 'node:crypto';
import {cp, readFile, writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {instantiateCoreMath} from '../src/core-math-runtime.js';
import {linkCoreMath} from './link-core-math.mjs';
import {workerScript} from './sim-worker-script.mjs';

const [site, pkg, stockWorker, coreRenderer] = process.argv.slice(2);
const bytes = await readFile(join(pkg,'lib/core-math.wasm'));
const digest = createHash('sha256').update(bytes).digest('hex');
const provider = 'core-math-wasm/sha256:' + digest;
const math = instantiateCoreMath(bytes, () => { throw new Error('Uncertified angle in the package check'); });
if (math.hypot(3,4) !== 5 || math.sqrt(9) !== 3) throw new Error('The packaged math kernels failed their startup check');
const metadata = join(pkg,'share/core-math');
const inventory = JSON.parse(await readFile(join(metadata,'kernels.json'),'utf8'));
const origin = JSON.parse(await readFile(join(metadata,'provenance.json'),'utf8'));
if (!origin.commit || origin.target !== 'wasm32-freestanding') throw new Error('Unpinned or unexpected CoreMath package');

const elmWorker = await readFile(stockWorker,'utf8');
const elmUi = await readFile(join(site,'mission-picker.js'),'utf8');
const runtime = `import {instantiateCoreMath} from './core-math-runtime.js';
export const defaultMathProvider = '${provider}';
const url = new URL('./core-math.wasm', import.meta.url);
const response = await fetch(url);
if (!response.ok) throw new Error('Could not load CoreMath Wasm');
const bytes = await response.arrayBuffer();
const digest = [...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(byte=>byte.toString(16).padStart(2,'0')).join('');
if ('core-math-wasm/sha256:' + digest !== defaultMathProvider) throw new Error('CoreMath Wasm does not match the game build');
let unresolved = false;
export const mathUncertified = () => unresolved;
export const gameMath = instantiateCoreMath(bytes, () => {
  unresolved = true;
  if (typeof document !== 'undefined') throw new Error('Could not certify a compass angle');
});
`;
const worker = `(() => {
  const pending = [];
  self.onmessage = event => pending.push(event);
  import('./game-math.js').then(({gameMath:Math,mathUncertified}) => {
    (function() {
${linkCoreMath(elmWorker,true)}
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
await Promise.all([
  writeFile(join(site,'core-math.wasm'), bytes, {flag:'wx'}),
  writeFile(join(site,'core-math-provenance.json'), JSON.stringify({...origin, provider, sha256:digest, kernels:inventory})+'\n', {flag:'wx'}),
  writeFile(join(site,'game-math.js'), runtime),
  writeFile(join(site,'sim-worker-core-math.js'), worker, {flag:'wx'}),
  writeFile(join(site,'mission-picker.js'), page),
  cp(coreRenderer,join(site,'render-math-elm.js')),
  cp(join(metadata,'licenses'),join(site,'licenses','core-math'),{recursive:true}),
]);
