// The browser checks play the built site in headless Chromium and run in the
// site's own build (flake.nix), so ./test and CI run them. These tests pin
// that wiring, that every check is found, and that the checks wait for what
// they expect rather than for fixed times.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync, readFileSync} from 'node:fs';
import {browserChecks, CHECK_NAME, slowestWaits} from '../scripts/browser-check-list.mjs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const flake = read('flake.nix'), runner = read('scripts/browser-checks.mjs');

test('the site build runs the browser checks on Linux and says so where it cannot', () => {
  assert.ok(flake.includes('BROWSER_CHECK_LOGS="$TMPDIR/browser-logs" CHROMIUM=${pkgs.chromium}/bin/chromium node scripts/browser-checks.mjs "$out"'));
  assert.match(flake, /\$\{if pkgs\.stdenv\.hostPlatform\.isLinux then ''[\s\S]*?node scripts\/browser-checks\.mjs "\$out"[\s\S]*?'' else ''\n\s+echo "Browser checks: NOT RUN on \$\{system\}/);
  assert.ok(flake.includes('FONTCONFIG_FILE=${pkgs.makeFontsConf { fontDirectories = [ pkgs.dejavu_fonts ]; }}'), 'the browser has fonts, so text has widths');
  assert.ok(runner.includes("import {browserChecks, slowestWaits} from './browser-check-list.mjs';"), 'the runner runs the checks found by name');
});

test('every browser check in scripts is found by name, and nothing else is', () => {
  const found = browserChecks().map(c => c.script);
  assert.deepEqual(found, [
    'browser-ambience-check.mjs', 'browser-briefing-check.mjs', 'browser-check.mjs', 'browser-core-math-check.mjs',
    'browser-home-screen-check.mjs', 'browser-moon-check.mjs', 'browser-orbit-check.mjs', 'browser-panels-check.mjs',
    'browser-recon-check.mjs', 'browser-sea-check.mjs', 'browser-settings-check.mjs', 'browser-sky-check.mjs',
    'browser-station-tools-check.mjs', 'browser-status-check.mjs',
  ]);
  const scripts = readdirSync(new URL('../scripts/', import.meta.url));
  for (const name of scripts) if (/^browser.*check.*\.mjs$/.test(name) && !found.includes(name)) assert.match(name, /^browser-checks?\.mjs$|^browser-check-list\.mjs$/, name + ' looks like a check but is not run');
  assert.ok(!CHECK_NAME.test('browser-checks.mjs') && !CHECK_NAME.test('browser-frame-bench.mjs'), 'the runner and the frame bench are not checks');
});

test('the interface checks wait for what they expect, never a fixed time', () => {
  for (const script of ['browser-briefing-check.mjs', 'browser-orbit-check.mjs', 'browser-panels-check.mjs', 'browser-recon-check.mjs', 'browser-settings-check.mjs', 'browser-station-tools-check.mjs', 'browser-status-check.mjs']) {
    const source = read('scripts/' + script);
    assert.doesNotMatch(source, /\bpause\(/, script + ' waits a fixed time');
    assert.match(source, /import \{[^}]*\beventually\b[^}]*\} from '\.\/cdp\.mjs'/);
  }
  assert.doesNotMatch(read('scripts/cdp.mjs').match(/export async function beginPatrol[\s\S]*?\n\}/)[0], /\bpause\(/, 'beginning a patrol waits for the chosen mission');
});

test('a passing check reports its longest waits, read from its own log', () => {
  const log = ['2026-11-29T06:00:00.000Z run check', '2026-11-29T06:00:01.000Z log first: {}', '  a continued line', '2026-11-29T06:00:13.500Z log slow step: {"a":1}',
    '2026-11-29T06:00:14.000Z page log info: quick', '2026-11-29T06:00:20.250Z log next: {}', '2026-11-29T06:00:40.250Z log slowest: {}', '2026-11-29T06:00:41.000Z exit 0'].join('\n');
  assert.deepEqual(slowestWaits(log), [{seconds: 20, before: 'log slowest: {}'}, {seconds: 12.5, before: 'log slow step: {"a":1}'}, {seconds: 6.25, before: 'log next: {}'}]);
  assert.deepEqual(slowestWaits(log, {top: 1}).map(w => w.seconds), [20]);
  assert.deepEqual(slowestWaits(log, {over: 15}).map(w => w.seconds), [20]);
  assert.deepEqual(slowestWaits('2026-11-29T06:00:00.000Z run\n2026-11-29T06:00:04.000Z exit 0'), [], 'nothing over 5 s, nothing said');
  assert.equal(slowestWaits('2026-11-29T06:00:00.000Z log ' + 'x'.repeat(100) + '\n2026-11-29T06:00:09.000Z log ' + 'y'.repeat(100))[0].before.length, 60);
  assert.ok(runner.includes("console.log(`${check}: passed in ${seconds} s` + (waits.length ? '; longest waits: '"), 'the runner prints them');
});
