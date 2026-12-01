// Convert the optimized Elm catalog to typed data; no patrol waits on a port.
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
if (process.argv.length !== 3) throw new Error('Usage: export-environment.mjs COMPILED_EXPORTER');
const context = {setTimeout, clearTimeout};
runInNewContext(await readFile(process.argv[2], 'utf8'), context);
const app = context.Elm.ExportEnvironment.init({flags: null});
const payload = await new Promise(resolve => app.ports.environmentCatalog.subscribe(resolve));
for (const [id, preset] of Object.entries(payload.weatherPresets)) {
  if (!preset || typeof preset.name !== 'string' ||
    !['cloud', 'rain', 'storm', 'waveScale', 'waveSpeed', 'wind', 'visibility'].every(k => typeof preset[k] === 'number' && Number.isFinite(preset[k])))
    throw new Error('Invalid canonical weather preset: ' + id);
}
for (const [id, preset] of Object.entries(payload.timePresets)) {
  if (!preset || typeof preset.name !== 'string' || typeof preset.hour !== 'number' || !Number.isFinite(preset.hour))
    throw new Error('Invalid canonical time preset: ' + id);
}
if (typeof payload.daySeconds !== 'number' || !Number.isFinite(payload.daySeconds) || payload.daySeconds <= 0)
  throw new Error('Invalid canonical patrol clock period');
for (const name of ['surfaceKnots', 'electricKnots'])
  if (typeof payload[name] !== 'number' || !Number.isFinite(payload[name]) || payload[name] <= 0)
    throw new Error('Invalid canonical plant rating: ' + name);
console.log('// Generated from Elm page preset definitions by the Nix build.');
for (const name of ['weatherPresets', 'timePresets']) {
  // Entries preserve arbitrary own keys, including __proto__, without object-
  // literal prototype semantics. The generated type describes the same data.
  const value = payload[name];
  console.log('export const ' + name + ' = Object.freeze(Object.fromEntries(' + JSON.stringify(Object.entries(value)) + ')) as ' + JSON.stringify(value) + ';');
}
console.log('export const daySeconds = ' + JSON.stringify(payload.daySeconds) + ';');
for (const name of ['surfaceKnots', 'electricKnots']) console.log('export const ' + name + ' = ' + JSON.stringify(payload[name]) + ';');
