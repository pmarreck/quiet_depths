// The browser checks play the built site in headless Chromium and run in the
// site's own build (flake.nix), so ./test and CI run them. These tests pin
// that wiring, that every check is found, and that the checks wait for what
// they expect rather than for fixed times.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync, readFileSync} from 'node:fs';
import {browserChecks, CHECK_NAME} from '../scripts/browser-check-list.mjs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const flake = read('flake.nix'), runner = read('scripts/browser-checks.mjs');

test('the site build runs the browser checks on Linux and says so where it cannot', () => {
  assert.ok(flake.includes('BROWSER_CHECK_LOGS="$TMPDIR/browser-logs" CHROMIUM=${pkgs.chromium}/bin/chromium node scripts/browser-checks.mjs "$out"'));
  assert.match(flake, /\$\{if pkgs\.stdenv\.hostPlatform\.isLinux then ''[\s\S]*?node scripts\/browser-checks\.mjs "\$out"[\s\S]*?'' else ''\n\s+echo "Browser checks: NOT RUN on \$\{system\}/);
  assert.ok(flake.includes('FONTCONFIG_FILE=${pkgs.makeFontsConf { fontDirectories = [ pkgs.dejavu_fonts ]; }}'), 'the browser has fonts, so text has widths');
  assert.ok(runner.includes("import {browserChecks} from './browser-check-list.mjs';"), 'the runner runs the checks found by name');
});

test('every browser check in scripts is found by name, and nothing else is', () => {
  const found = browserChecks().map(c => c.script);
  assert.deepEqual(found, ['browser-check.mjs', 'browser-panels-check.mjs', 'browser-station-tools-check.mjs']);
  const scripts = readdirSync(new URL('../scripts/', import.meta.url));
  for (const name of scripts) if (/^browser.*check.*\.mjs$/.test(name) && !found.includes(name)) assert.match(name, /^browser-checks?\.mjs$|^browser-check-list\.mjs$/, name + ' looks like a check but is not run');
  assert.ok(!CHECK_NAME.test('browser-checks.mjs') && !CHECK_NAME.test('browser-frame-bench.mjs'), 'the runner and the frame bench are not checks');
});

test('the interface checks wait for what they expect, never a fixed time', () => {
  for (const script of ['browser-panels-check.mjs', 'browser-station-tools-check.mjs']) {
    const source = read('scripts/' + script);
    assert.doesNotMatch(source, /\bpause\(/, script + ' waits a fixed time');
    assert.match(source, /import \{[^}]*\beventually\b[^}]*\} from '\.\/cdp\.mjs'/);
  }
  assert.doesNotMatch(read('scripts/cdp.mjs').match(/export async function beginPatrol[\s\S]*?\n\}/)[0], /\bpause\(/, 'beginning a patrol waits for the chosen mission');
});
