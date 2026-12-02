// Emit JavaScript data from the Elm catalog at build time.
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
if (process.argv.length !== 3) throw new Error('Usage: export-page-catalog.mjs COMPILED_EXPORTER');
const context = {setTimeout, clearTimeout};
runInNewContext(await readFile(process.argv[2], 'utf8'), context);
const app = context.Elm.ExportPageCatalog.init({flags: null});
const payload = await new Promise(resolve => app.ports.pageCatalog.subscribe(resolve));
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
const {subDesign, carrierSize, carrierDeck} = payload;
const {systemNames, droneParts, orderFields, tetherOffset, dieselModes} = payload;
const {messClips, messPools, instruments, transmitterProfiles} = payload;
if (!subDesign || !Array.isArray(subDesign.stations) || subDesign.stations.length < 2 ||
  !subDesign.stations.every(station => station && Number.isFinite(station.z) && Number.isFinite(station.radius)) ||
  Object.entries(subDesign).some(([key, value]) => key !== 'stations' && !Number.isFinite(value)))
  throw new Error('Invalid canonical submarine model');
if (!carrierSize || !['halfLength', 'halfBeam', 'deckHeight'].every(key => Number.isFinite(carrierSize[key]) && carrierSize[key] > 0) ||
  !Array.isArray(carrierDeck) || carrierDeck.length < 3 ||
  !carrierDeck.every(vertex => Array.isArray(vertex) && vertex.length === 2 && vertex.every(Number.isFinite)))
  throw new Error('Invalid canonical carrier model');
const names = value => Array.isArray(value) && value.length > 0 &&
  value.every(name => typeof name === 'string' && name.length > 0) && new Set(value).size === value.length;
if (!systemNames || !names(Object.keys(systemNames)) || !Object.values(systemNames).every(name => typeof name === 'string') || !names(droneParts))
  throw new Error('Invalid canonical equipment names');
if (!orderFields || !['boat', 'gun', 'drone'].every(group => names(orderFields[group])))
  throw new Error('Invalid canonical order fields');
if (!tetherOffset || !['side', 'forward', 'down'].every(axis => Number.isFinite(tetherOffset[axis])))
  throw new Error('Invalid canonical tether offset');
if (!dieselModes || !names(Object.keys(dieselModes)) || !Object.values(dieselModes).every(label => typeof label === 'string'))
  throw new Error('Invalid canonical diesel modes');
const clips = value => Array.isArray(value) && value.every(name => typeof name === 'string');
if (!names(messClips) || !messPools || !Object.values(messPools).every(pools => pools && clips(pools['']) && Object.values(pools).every(clips)))
  throw new Error('Invalid canonical mess clips');
if (!names(instruments) || !transmitterProfiles || !['survey', 'detail'].every(name => {
  const profile = transmitterProfiles[name];
  return profile && Number.isFinite(profile.range) && Number.isFinite(profile.exposure);
})) throw new Error('Invalid canonical sonar profiles');
console.log('// Generated from Elm presets and model dimensions by the Nix build.');
for (const name of ['weatherPresets', 'timePresets']) {
  // Entries preserve arbitrary own keys, including __proto__. JSDoc preserves
  // their finite set for the remaining type-checked page callers.
  const value = payload[name];
  console.log('export const ' + name + ' = Object.freeze(/** @type {' + JSON.stringify(value) + '} */ (Object.fromEntries(' + JSON.stringify(Object.entries(value)) + ')));');
}
console.log('export const daySeconds = ' + JSON.stringify(payload.daySeconds) + ';');
for (const name of ['surfaceKnots', 'electricKnots']) console.log('export const ' + name + ' = ' + JSON.stringify(payload[name]) + ';');
console.log('export const SUB_DESIGN = Object.freeze(' + JSON.stringify(subDesign, null, 2) + ');');
console.log('export const carrierSize = ' + JSON.stringify(carrierSize) + ';');
console.log('/** @type {readonly (readonly [number, number])[]} */');
console.log('export const carrierDeck = ' + JSON.stringify(carrierDeck) + ';');
console.log('export const SYSTEM_NAMES = ' + JSON.stringify(systemNames) + ';');
console.log('export const SYSTEM_KEYS = /** @type {(keyof typeof SYSTEM_NAMES)[]} */ (Object.keys(SYSTEM_NAMES));');
console.log('/** @type {readonly ' + JSON.stringify(droneParts) + '} */');
console.log('export const DRONE_PARTS = ' + JSON.stringify(droneParts) + ';');
console.log('/** @type {' + JSON.stringify(orderFields) + '} */');
console.log('export const ORDER_FIELDS = ' + JSON.stringify(orderFields) + ';');
console.log('export const tetherOffset = ' + JSON.stringify(tetherOffset) + ';');
console.log('export const dieselModes = ' + JSON.stringify(dieselModes) + ';');
console.log('export const messClips = ' + JSON.stringify(messClips) + ';');
console.log('export const messPools = ' + JSON.stringify(messPools) + ';');
console.log('/** @type {readonly ' + JSON.stringify(instruments) + '} */');
console.log('export const instruments = ' + JSON.stringify(instruments) + ';');
console.log('export const transmitterProfiles = ' + JSON.stringify(transmitterProfiles) + ';');
