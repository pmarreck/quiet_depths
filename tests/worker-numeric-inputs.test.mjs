import assert from 'node:assert/strict';
import {test} from 'node:test';
import {elmSimulation} from '../src/elm-simulation.js';
import {SOURCES, pageless, strict, transport} from './elm-simulation-harness.mjs';

const invalid = [Infinity, -Infinity, NaN, Number.MAX_VALUE, -Number.MAX_VALUE,
  2 ** -1022, -(2 ** -1022), Number.MIN_VALUE, -Number.MIN_VALUE];

function numbers(record, path = []) {
  return Object.entries(record).flatMap(([key, value]) => {
    if (typeof value === 'number') return [[...path, key]];
    if (value && typeof value === 'object') return numbers(value, [...path, key]);
    return [];
  });
}

// Change the serialized command, so a rejected write cannot be hidden
// by the page merging its next set of orders into the same object.
function instrument(via) {
  const tr = transport(via);
  const send = tr.send;
  let inject = null;
  tr.send = command => {
    const change = inject;
    inject = null;
    send(change ? change(structuredClone(command)) : command);
  };
  return {
    tr,
    async refused(call, change, label) {
      inject = change;
      await assert.rejects(call(), /refused a command/, label);
      assert.equal(inject, null);
      assert.deepEqual(Object.keys(tr.received.at(-1)), ['error']);
    },
  };
}

for (const [how, via] of SOURCES) {
  test('every numeric order is checked before stepping or acting, ' + how, async () => {
    const {tr, refused} = instrument(via);
    const sim = await elmSimulation(tr, strict);
    const s = await sim.create('survey', 29);
    s.route = {x: 0, y: 10, radius: 60};
    s.scopeSteerBearing = 45;
    s.newYearWatch = 1;
    s.drone.nosePitch = -15;
    await sim.step(s, 0);
    const paths = numbers(tr.sent.at(-1).orders);
    const names = paths.map(path => path.join('.'));
    for (const key of ['targetDepth', 'scopeSteerBearing', 'route.radius', 'gun.elevation', 'drone.nosePitch', 'newYearWatch'])
      assert.ok(names.includes(key), key);
    const start = pageless(s);
    for (const [i, path] of paths.entries()) {
      const call = i % 2 ? () => sim.act(s, {kind: 'ping'}) : () => sim.step(s, 0.25);
      for (const value of invalid) {
        await refused(call, command => {
          const target = path.slice(0, -1).reduce((parent, key) => parent[key], command.orders);
          target[path.at(-1)] = value;
          return command;
        }, path.join('.') + ' = ' + String(value));
      }
    }
    assert.deepEqual(pageless(s), start);
    await sim.step(s, 0.25);
    assert.equal(s.time, start.time + 0.25);
    assert.equal(s.pingCooldown, 0);
  });

  test('recon archive and watch counters are exact nonnegative integers, ' + how, async () => {
    const {tr, refused} = instrument(via);
    const sim = await elmSimulation(tr, strict);
    const s = await sim.create('survey', 29);
    for (const field of ['reconArchivedSequence', 'newYearWatch']) {
      for (const value of [-1, 0.25, Number.MAX_SAFE_INTEGER + 1]) {
        await refused(() => sim.step(s, 0.25), command => {
          command.orders[field] = value;
          return command;
        }, field + ' = ' + String(value));
      }
      s[field] = Number.MAX_SAFE_INTEGER;
      await sim.step(s, 0);
      assert.equal(s[field], Number.MAX_SAFE_INTEGER);
    }
    assert.equal(s.time, 0);
  });

  test('an invalid nested reading cannot replace the held world, ' + how, async () => {
    const {tr, refused} = instrument(via);
    const sim = await elmSimulation(tr, strict);
    const previous = await sim.create('survey', 29);
    const current = await sim.create('recon', 30);
    for (const value of invalid) {
      await refused(() => sim.step(previous, 0.25), command => {
        assert.equal(command.kind, 'load');
        command.world.ships[0].x = value;
        return command;
      }, String(value));
    }
    await sim.step(current, 0.25);
    assert.equal(tr.sent.at(-2).kind, 'load');
    assert.equal(current.mission, 'recon');
    assert.equal(current.time, 0.25);
    await sim.step(previous, 0.25);
    assert.equal(previous.mission, 'survey');
    assert.equal(previous.time, 0.25);
  });

  test('bad frame and creation numbers leave the active patrol in place, ' + how, async () => {
    const {tr, refused} = instrument(via);
    const sim = await elmSimulation(tr, strict);
    const s = await sim.create('survey', 39);
    for (const value of invalid) {
      for (const field of ['dt', 'timeRate', 'look']) {
        await refused(() => sim.step(s, 0.25), command => {
          (field === 'dt' ? command : command.input)[field] = value;
          return command;
        }, field + ' = ' + String(value));
      }
      await refused(() => sim.create('recon', 1), command => ({...command, seed: value}), String(value));
      await refused(() => sim.create('recon', 1), command =>
        ({...command, options: {difficulty: {pursuit: value}}}), String(value));
    }
    await sim.step(s, 0.25);
    assert.equal(s.mission, 'survey');
    assert.equal(s.time, 0.25);
  });
}
