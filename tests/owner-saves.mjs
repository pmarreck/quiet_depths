// Patrols the owner saved while playtesting the Elm simulation (2026-11-30),
// resumed through the page's own import (typescript/patrol-transfer.ts) and
// played on for two minutes with no orders. Each ten seconds of play is
// pinned by a digest of the world. tests/playtest-saves/digests.json holds the
// digests the TypeScript simulation produced, which the Elm simulation
// matched before the TypeScript was deleted; tests/owner-saves.test.mjs
// holds the Elm simulation to them since.
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {decodeFile} from '../src/patrol-transfer.js';
import {validPhoto} from '../src/photos.js';
import {call} from './elm-sim.mjs';

export const SAVES = ['survey-start', 'survey-drone-returning'];
const read = name => readFileSync(new URL(`./playtest-saves/${name}.qdsave.json`, import.meta.url), 'utf8');

// The world as a canonical string: keys sorted, undefined values and a
// ship's null tracking left out (the two simulations write absence those
// two ways), the page's own fields left out, and -0, NaN and the
// infinities kept apart from 0 and null.
const PAGE = new Set(['photoArchive', 'photoSequence', 'captain']);
function canonical(value, top = true) {
  if (typeof value === 'number') return Object.is(value, -0) ? '"-0"' : Number.isFinite(value) ? JSON.stringify(value) : `"${value}"`;
  if (Array.isArray(value)) return '[' + value.map(v => canonical(v, false)).join(',') + ']';
  if (value && typeof value === 'object') {
    const keys = Object.keys(value).filter(k => value[k] !== undefined && !(top && PAGE.has(k)) && !(k === 'tracking' && value[k] === null)).sort();
    return '{' + keys.map(k => JSON.stringify(k) + ':' + canonical(value[k], false)).join(',') + '}';
  }
  return JSON.stringify(value);
}
export const digest = world => createHash('sha256').update(canonical(world)).digest('hex');

// Resumes a save with the given simulation's restore and steps it, returning
// the digest of the world as resumed and after each ten seconds.
export async function trajectory(name, {restore, step}) {
  const {patrol} = await decodeFile(read(name), 'patrol', async raw => restore(raw), () => true, validPhoto,
    (stage,value) => call('transferSave.problem',stage,value));
  if (!patrol) throw new Error(name + ' did not resume');
  const digests = [digest(patrol)];
  for (let i = 0; i < 12; i++) { step(patrol, 10); digests.push(digest(patrol)); }
  return digests;
}
