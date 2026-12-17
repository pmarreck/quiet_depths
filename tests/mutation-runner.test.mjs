// Validate campaigns before counting any failure as a caught mutant.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {readFileSync, readdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
const root = fileURLToPath(new URL('..', import.meta.url));
const run = (...args) => spawnSync('bash', ['scripts/mutate.sh', ...args], {cwd: root, encoding: 'utf8'});
const fixture = name => 'tests/fixtures/mutation-runner/' + name + '.mutants';

test('dry mutation validation rejects a missing test even after a valid first target', () => {
  const before = readFileSync(new URL('../elm/Sim/PageReadings.elm', import.meta.url), 'utf8');
  const result = run('--dry', fixture('missing-target'));
  assert.equal(result.status, 2, result.stdout + result.stderr);
  assert.match(result.stderr, /Invalid mutation test target: tests\/does-not-exist\.test\.mjs/);
  assert.equal(readFileSync(new URL('../elm/Sim/PageReadings.elm', import.meta.url), 'utf8'), before);
});

test('target validation accepts existing tests without changing the mutation source', () => {
  const before = readFileSync(new URL('../elm/Sim/PageReadings.elm', import.meta.url), 'utf8');
  const result = run('--check-targets', fixture('valid-targets'));
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.equal(result.stdout, '');
  assert.equal(readFileSync(new URL('../elm/Sim/PageReadings.elm', import.meta.url), 'utf8'), before);
});

test('a mutation cannot silently fall back to the whole suite with an empty target list', () => {
  const result = run('--check-targets', fixture('empty-targets'));
  assert.equal(result.status, 2, result.stdout + result.stderr);
  assert.match(result.stderr, /must name at least one test file/);
});

test('every recorded mutation campaign names existing test files', () => {
  const lists = readdirSync(new URL('./mutants/', import.meta.url)).filter(n => n.endsWith('.mutants')).sort();
  assert.ok(lists.length > 50, 'the complete recorded campaign inventory');
  const result = run('--check-targets', ...lists.map(n => 'tests/mutants/' + n));
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.equal(result.stdout, '');
});

test('campaigns follow the patrol cases split out of their original files', () => {
  const groups = [
    ['elm-simulation', 'elm-patrol-page', 'elm-patrol-worker', 'worker-numeric-inputs'],
    ['exploration', 'exploration-fleets'],
  ];
  const folder = new URL('./mutants/', import.meta.url);
  for (const name of readdirSync(folder).filter(n => n.endsWith('.mutants'))) {
    const source = readFileSync(new URL(name, folder), 'utf8');
    for (const [original, ...parts] of groups) {
      for (const line of source.split('\n')) {
        if (!line.includes('tests/' + original + '.test.mjs')) continue;
        for (const part of parts) assert.ok(line.includes('tests/' + part + '.test.mjs'), name + ' lost ' + part);
      }
    }
  }
});

test('weapon and recon mutations resolve to their actual Elm source files', () => {
  const lists = ['combat','combat2','torp','torp2','torp3','recon','recon2'];
  const result = run('--check-files', ...lists.map(name => 'tests/mutants/' + name + '.mutants'));
  assert.equal(result.status, 0, result.stdout + result.stderr);
  for (const mode of ['--dry', '--check-files']) {
    const invalid = run(mode, fixture('misquoted-source'));
    assert.equal(invalid.status, 1);
    assert.match(invalid.stderr, /wrong-expansion: SOURCE MISSING/);
  }
});
