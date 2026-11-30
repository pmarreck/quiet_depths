// Count lookup predicates and List.length steps in the actual optimized Elm
// reading function. Other work is outside this metric. Input construction and
// decoding are outside its active interval. Separate VM instances hold controls.
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {compiledElm} from './sim-harness.mjs';
import {synchronousPorts, createGame, heardContact} from './elm-sim.mjs';

const SHIP_LOOKUP = '$author$project$Sim$EarlyEnd$shipById';
const FIRING_BEARING = '$author$project$Sim$Combat$firingBearing';
function rewrite(source, name, change) {
  const declaration = 'var ' + name + ' =', start = source.indexOf(declaration);
  const end = source.indexOf('\nvar ', start + 1);
  assert.ok(start >= 0 && end > start, 'the compiled function exists: ' + name);
  assert.equal(source.indexOf(declaration, start + 1), -1, 'one declaration: ' + name);
  return source.slice(0, start) + change(source.slice(start, end)) + source.slice(end);
}
function replaceOnce(source, needle, replacement) {
  assert.equal(source.split(needle).length, 2, 'one instrumentation point: ' + needle);
  return source.replace(needle, replacement);
}

export function createReadingProbe({quadraticControl = false} = {}) {
  const transform = js => {
    let source = js;
    for (const reading of ['extraction', 'combat']) source = rewrite(source, '$author$project$Sim$PageReadings$' + reading, block => {
      let instrumented = replaceOnce(block, 'function (s) {', `function (s) {
        const measured = {shipKeys: 0, lengthNodes: 0, bearingCalls: 0, active: true};
        scope.Elm.__readingWork = measured;
        try {`);
      assert.match(instrumented, /\n};\s*$/, 'the reading function has its expected end');
      return instrumented.replace(/\n};\s*$/, '\n} finally { measured.active = false; }\n};\n');
    });
    source = rewrite(source, SHIP_LOOKUP, block => replaceOnce(block, 'function (v) {', `function (v) {
      if (scope.Elm?.__readingWork?.active) scope.Elm.__readingWork.shipKeys++;`));
    source = rewrite(source, '$elm$core$List$length', block => replaceOnce(block, 'function (_v0, i) {', `function (_v0, i) {
      if (scope.Elm?.__readingWork?.active) scope.Elm.__readingWork.lengthNodes++;`));
    source = rewrite(source, FIRING_BEARING, block => replaceOnce(block, 'function (s, contact) {', `function (s, contact) {
      if (scope.Elm?.__readingWork?.active) scope.Elm.__readingWork.bearingCalls++;`));
    if (quadraticControl) source = rewrite(source, SHIP_LOOKUP, block => block + `
      var originalLookupForControl = ${SHIP_LOOKUP};
      ${SHIP_LOOKUP} = F2(function (id, ships) {
        for (let rest = ships; rest.b; rest = rest.b) A2(originalLookupForControl, id, ships);
        return A2(originalLookupForControl, id, ships);
      });\n`);
    if (quadraticControl) source = rewrite(source, FIRING_BEARING, block => block + `
      var originalBearingForControl = ${FIRING_BEARING};
      ${FIRING_BEARING} = F2(function (s, contact) {
        for (let i = 1; i < scope.Elm.__readingSize; i++) A2(originalBearingForControl, s, contact);
        return A2(originalBearingForControl, s, contact);
      });\n`);
    return synchronousPorts(source);
  };
  const elm = compiledElm('elm/SimHarness.elm', transform), app = elm.SimHarness.init();
  let answer, nextId = 0;
  app.ports.results.subscribe(reply => { answer = reply; });
  return (size, seed, axis) => {
    assert.ok(Number.isSafeInteger(size) && size >= 3 && size <= 4096, 'bounded input size');
    assert.ok(['ships', 'photos', 'contacts'].includes(axis), 'a declared input axis');
    const s = createGame(axis === 'ships' ? 'seek-and-destroy' : 'recon', seed);
    if (axis === 'ships') {
      const base = s.ships.find(v => v.kind === 'merchant');
      // The targets are last, so an early-exit lookup still has to traverse N.
      s.ships = Array.from({length: size}, (_, i) => ({...base,
        id: ['cobalt', 'meridian', 'alder'][i - size + 3] ?? 'other-' + seed + '-' + i,
        hull: i === size - 3 ? 0 : 100,
      }));
    } else if (axis === 'photos') s.photos = Array.from({length: size}, (_, i) => 'photo-' + i);
    else s.contacts = Array.from({length: size}, (_, i) => heardContact({id: 'contact-' + i, bearing: (seed + i * 13) % 360}));
    answer = null;
    const id = nextId++;
    elm.__readingSize = size;
    app.ports.calls.send({id, fn: axis === 'contacts' ? 'sim.readings' : 'earlyEnd.readings', batch: [[s]]});
    assert.ok(answer && answer.id === id && !answer.error, answer?.error ?? 'a synchronous reply');
    if (axis === 'contacts') {
      assert.deepEqual(answer.results[0].combat, {maxRun: 4320, armingTime: 4,
        firingBearings: s.contacts.map(({id, bearing}) => ({id, bearing}))});
    } else {
      assert.equal(answer.results[0].partialCredit, true);
      assert.equal(answer.results[0].partialSummary, axis === 'ships'
        ? '1 of 3 military transports sank before you withdrew.'
        : `${size} of ${s.patrol.photoGoal} merchant photographs came home.`);
    }
    const {shipKeys, lengthNodes, bearingCalls} = elm.__readingWork, operations = shipKeys + lengthNodes + bearingCalls;
    assert.ok(Number.isSafeInteger(operations) && operations > 0, 'actual work was measured');
    return operations;
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [axis, sizesText, seedText] = process.argv.slice(2), seed = Number(seedText);
  const measure = createReadingProbe();
  const rows = sizesText.split(',').map(Number).map(size => ({size, samples: {
    operations: Array.from({length: 5}, () => measure(size, seed, axis)),
  }}));
  console.log(JSON.stringify({schema: 'performance-measurement/v1', correct: true,
    build_mode: 'optimized', runtime: process.version, seed, rows}));
}
