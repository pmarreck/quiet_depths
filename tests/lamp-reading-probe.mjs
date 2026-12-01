// Count actual ship-lookup and bearing-association predicates inside the
// optimized Elm lamp projection. Construction, decoding and other work are
// outside this metric. Controls run in independent private VM instances.
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {compiledElm} from './sim-harness.mjs';
import {synchronousPorts, createGame, heardContact} from './elm-sim.mjs';

function rewrite(source, name, change) {
  const declaration = 'var ' + name + ' =', start = source.indexOf(declaration), end = source.indexOf('\nvar ', start + 1);
  assert.ok(start >= 0 && end > start, 'the compiled function exists: ' + name);
  assert.equal(source.indexOf(declaration, start + 1), -1, 'one declaration: ' + name);
  return source.slice(0, start) + change(source.slice(start, end)) + source.slice(end);
}
function once(source, needle, replacement) {
  assert.equal(source.split(needle).length, 2, 'one instrumentation point: ' + needle);
  return source.replace(needle, () => replacement);
}

export function createLampReadingProbe({quadraticControl = false} = {}) {
  const transform = js => {
    let source = rewrite(js, '$author$project$Sim$LampReadings$encode', block => {
      let measured = once(block, 'function (environment, s) {', `function (environment, s) {
        const measured = {shipKeys: 0, contactPredicates: 0, active: true};
        scope.Elm.__lampWork = measured;
        try {`);
      const callback = /(\$elm\$core\$List\$filter,\s*function \(ship\) \{)/g;
      assert.equal([...measured.matchAll(callback)].length, 1, 'one ship lookup predicate');
      measured = measured.replace(callback, (_, prefix) => prefix + '\nif (scope.Elm?.__lampWork?.active) scope.Elm.__lampWork.shipKeys++;');
      assert.match(measured, /\n\t\}\);\s*$/, 'the curried lamp projection has its expected end');
      return measured.replace(/\n\t\}\);\s*$/, '\n} finally { measured.active = false; }\n\t});\n');
    });
    source = rewrite(source, '$author$project$Sim$SignalLamp$matchingBearing', block => once(block, 'function (c) {', `function (c) {
      if (scope.Elm?.__lampWork?.active) scope.Elm.__lampWork.contactPredicates++;`));
    if (quadraticControl) source = rewrite(source, '$elm$core$List$filter', block => block + `
      var originalLampFilterForControl = $elm$core$List$filter;
      $elm$core$List$filter = F2(function (predicate, values) {
        if (scope.Elm?.__lampWork?.active)
          for (let i = 1; i < scope.Elm.__lampSize; i++) A2(originalLampFilterForControl, predicate, values);
        return A2(originalLampFilterForControl, predicate, values);
      });\n`);
    return synchronousPorts(source);
  };
  const elm = compiledElm('elm/SimHarness.elm', transform), app = elm.SimHarness.init();
  let answer, nextId = 0;
  app.ports.results.subscribe(reply => answer = reply);
  return (size, seed, axis) => {
    assert.ok(Number.isSafeInteger(size) && size >= 3 && size <= 4096);
    assert.ok(['ships', 'contacts'].includes(axis));
    const s = createGame('wolf-in-the-henhouse', seed, {weather: 'clear', timeOfDay: 'day', changing: false});
    let expected;
    if (axis === 'ships') {
      const ship = s.ships[0], sender = 'signal-last';
      s.ships = Array.from({length: size}, (_, i) => ({...ship, id: i === size - 1 ? sender : 'other-' + i, name: i === size - 1 ? 'Probe signal' : 'Other ' + i}));
      s.convoy.message = {estimate: {text: 'SUB N 2 KM', x: 0, y: 4000, radius: 1400, time: 0, sender, number: 1},
        elapsed: 0, since: null, copied: 0, delivered: false, completedAt: null};
      expected = {selected: 'convoy', lit: true, copyPercent: 0, range: 2300, pin: null,
        hail: 'Probe signal hails us. Hold her lamp in your scope or tower binoculars within 2.3 km.'};
    } else {
      Object.assign(s, {x: 0, y: 0});
      s.convoy.pin = {text: 'SUB E 4 KM', x: 4000, y: 0, radius: 800, time: 0, sender: 'wren', number: 1};
      s.contacts = Array.from({length: size}, (_, i) => heardContact({id: 'contact-' + i, bearing: i === size - 1 ? 90 : 270,
        passiveBearing: i === size - 1 ? 90 : 270, passiveAt: 0, passiveX: 0, passiveY: 0}));
      expected = {selected: null, lit: false, copyPercent: 0, range: 2300, hail: null,
        pin: {radius: 800, contact: 'contact-' + (size - 1)}};
    }
    answer = null;
    const id = nextId++;
    elm.__lampSize = size;
    app.ports.calls.send({id, fn: 'sim.readings', batch: [[s]]});
    assert.ok(answer && answer.id === id && !answer.error, answer?.error ?? 'a synchronous reply');
    assert.deepEqual(answer.results[0].lamp, expected);
    const {shipKeys, contactPredicates} = elm.__lampWork, operations = shipKeys + contactPredicates;
    assert.equal(axis === 'ships' ? contactPredicates : shipKeys, 0, 'the independent axis stays fixed');
    assert.ok(Number.isSafeInteger(operations) && operations > 0);
    return operations;
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [axis, sizesText, seedText] = process.argv.slice(2), seed = Number(seedText), measure = createLampReadingProbe();
  const rows = sizesText.split(',').map(Number).map(size => ({size, samples: {
    operations: Array.from({length: 5}, () => measure(size, seed, axis)),
  }}));
  console.log(JSON.stringify({schema: 'performance-measurement/v1', correct: true,
    build_mode: 'optimized', runtime: process.version, seed, rows}));
}
