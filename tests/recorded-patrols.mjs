// Recorded browser play reaches the pinned results and current patrol-rule
// digests through each Elm worker transport.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync, readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as page from '../src/simulation.js';
import {elmSimulation} from '../src/elm-simulation.js';
import {checkReplay, mathFingerprint, fromExactJson} from '../src/play-recording.js';
import {transport, SOURCES, strict} from './elm-simulation-harness.mjs';
import {validate} from '../src/page-shape.js';
import {pageWorldShape} from '../src/page-world.js';

const DIR = new URL('./recordings/', import.meta.url);
export const read = name => fromExactJson(gunzipSync(readFileSync(new URL(name, DIR))).toString());
export const recordings = readdirSync(DIR).filter(f => f.endsWith('.json.gz')).sort();

// Node can run the two transports in independent test files. Both use the
// whole recording catalog and every transport is assigned by its wire format.
export function checkRecordings(shipped) {
  const sources = SOURCES.filter(([,via]) => Boolean(via.shipped) === shipped);
  assert.ok(sources.length && recordings.length);
  for (const [how, via] of sources) for (const name of recordings) test('real play reaches its recorded oracle: ' + name + ', ' + how, async () => {
    const recording = read(name), shape = {problems: [], seen: new Set()};
    page.useElmSimulation(await elmSimulation(transport(via), strict));
    try {
      // Validate the exact worlds whose results and digests we check,
      // including every unsampled tick. The transports still run separately.
      let inspected = 0;
      const parted = await checkReplay(recording, page, (i, world) => {
        assert.equal(i, inspected++, how + ' observer order');
        const call = recording.calls[i];
        assert.equal(!!world, call.made !== undefined || call.patrol !== undefined, how + ' world at call ' + i);
        if (world) validate(pageWorldShape, world, shape);
      });
      assert.notEqual(parted, undefined, `no oracle for this engine's math (${mathFingerprint()})`);
      assert.equal(parted, null, 'the recorded results and digests, ' + how + ': ' + JSON.stringify(parted));
      assert.equal(inspected, recording.calls.length, how + ' observed the entire recording');
    } finally { page.useElmSimulation(null); }
    assert.deepEqual([...new Set(shape.problems)], [], 'every world fits the page world shape');
  });
}
