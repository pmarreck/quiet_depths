// The browser checks play the built site in headless Chromium and run in the
// site's own build (flake.nix), so ./test and CI run them. These tests pin
// that wiring, that every check is found, and that the checks wait for what
// they expect rather than for fixed times.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync, readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {browserChecks, browserGroups, CHECK_NAME, slowestWaits} from '../scripts/browser-check-list.mjs';
import {observePatrol, nextMilestone} from '../scripts/patrol-progress.mjs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const flake = read('flake.nix'), runner = read('scripts/browser-checks.mjs');

test('site verification requires both suites on serial and parallel builders', () => {
  assert.match(flake, /checkPatrols\(\) \([\s\S]*?node --test tests\/\*\.test\.mjs/);
  assert.match(flake, /checkBrowser\(\) \([\s\S]*?source nix\/site-checks\.bash\s+runSiteChecks\s+runHook postInstallCheck/);
  for (const cores of [1, 8]) for (const patrol of [0, 17]) for (const browser of [0, 23]) {
    const result = spawnSync('bash', ['-euc', `
      source nix/site-checks.bash
      checkPatrols() { echo patrols; return ${patrol}; }
      checkBrowser() { echo browser; return ${browser}; }
      NIX_BUILD_CORES=${cores} runSiteChecks
      echo verified
    `], {cwd: new URL('../', import.meta.url), encoding: 'utf8'});
    const failed = !!(patrol || browser);
    assert.equal(result.status, failed ? 1 : 0, result.stderr);
    assert.deepEqual(result.stdout.trim().split('\n').sort(),
      failed ? ['browser', 'patrols'] : ['browser', 'patrols', 'verified']);
    if (failed) assert.ok(result.stderr.includes(`patrols ${patrol}, browser ${browser}`));
  }
});

test('the site build runs the browser checks on Linux and says so where it cannot', () => {
  assert.ok(flake.includes('BROWSER_CHECK_LOGS="$TMPDIR/browser-logs" CHROMIUM=${pkgs.chromium}/bin/chromium node scripts/browser-checks.mjs "$out"'));
  assert.match(flake, /\$\{if pkgs\.stdenv\.hostPlatform\.isLinux then ''[\s\S]*?node scripts\/browser-checks\.mjs "\$out"[\s\S]*?'' else ''\n\s+echo "Browser checks: NOT RUN on \$\{system\}/);
  assert.ok(flake.includes('FONTCONFIG_FILE=${pkgs.makeFontsConf { fontDirectories = [ pkgs.dejavu_fonts ]; }}'), 'the browser has fonts, so text has widths');
  assert.ok(runner.includes("import {browserChecks, browserGroups, slowestWaits} from './browser-check-list.mjs';"), 'the runner runs the checks found by name');
  assert.ok(runner.includes("'--password-store=basic'") && runner.includes('--user-data-dir=${profile}'),
    'the temporary browser profile is independent of the desktop keyring');
  assert.match(runner, /Promise\.allSettled\(groups\.map\(runGroup\)\)/);
  assert.match(runner, /results\.every\(result => result\.status === 'fulfilled' && !result\.value\.length\)/);
});

test('serial and parallel browser groups cover every mission and interface check exactly once', () => {
  const checks = browserChecks();
  const smoke = c => c.script === 'browser-check.mjs';
  for (const cores of [1, 8]) for (const size of [1, 12, 13, 14]) {
    const ids = Array.from({length: size}, (_, i) => 'patrol-' + i);
    const groups = browserGroups(checks, ids, cores);
    assert.equal(groups.length, cores === 1 ? 1 : 2);
    const work = groups.flat();
    assert.deepEqual(work.filter(c => !smoke(c)).map(c => c.script).sort(), checks.filter(c => !smoke(c)).map(c => c.script).sort());
    const played = work.filter(smoke).flatMap(({args}) => {
      assert.deepEqual(args.slice(0, -1), ['', '2', '4']);
      const missions = args.at(-1).split(',');
      assert.ok(missions.length <= Math.ceil(size / 2));
      return missions;
    });
    assert.deepEqual(played.sort(), ids.sort());
  }
  for (const ids of [[], ['twice', 'twice'], [''], ['a,b']])
    assert.throws(() => browserGroups(checks, ids, 8), /unique mission/);
  const focused = checks.filter(c => c.script === 'browser-briefing-check.mjs');
  assert.deepEqual(browserGroups(focused, [], 8), [focused]);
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
  for (const script of ['browser-check.mjs', 'browser-briefing-check.mjs', 'browser-orbit-check.mjs', 'browser-panels-check.mjs', 'browser-recon-check.mjs', 'browser-settings-check.mjs', 'browser-station-tools-check.mjs', 'browser-status-check.mjs']) {
    const source = read('scripts/' + script);
    assert.doesNotMatch(source, /\bpause\(/, script + ' waits a fixed time');
    assert.match(source, /import \{[^}]*\beventually\b[^}]*\} from '\.\/cdp\.mjs'/);
  }
  assert.doesNotMatch(read('scripts/cdp.mjs').match(/export async function beginPatrol[\s\S]*?\n\}/)[0], /\bpause\(/, 'beginning a patrol waits for the chosen mission');
});

test('patrol smoke check credits only completed steps at their actual rate', async () => {
  let observer;
  const world = {time: 10};
  const progress = observePatrol(r => { observer = r; });
  const step = (timeRate, seconds) => observer.callAsync('step', world, [99, {timeRate}], async () => {
    world.time += seconds;
    return 'landed';
  });
  assert.equal(await step(1, 2), 'landed');
  await step(20, 0);
  await observer.callAsync('ping', world, [], async () => true);
  await assert.rejects(observer.callAsync('step', world, [1, {timeRate: 20}], async () => { throw Error('refused'); }), /refused/);
  assert.deepEqual(progress, {normal: 2, accelerated: 0, slowdowns: 0});
  await step(20, 42);
  await step(1, 4);
  await step(1, 1);
  await step(20, 38);
  assert.deepEqual(progress, {normal: 7, accelerated: 80, slowdowns: 1});
});

test('each rate needs its own progress and the displayed patrol clock must catch up', () => {
  const [, one, twenty] = browserChecks().find(c => c.script === 'browser-check.mjs').args;
  const goals = {normal: Number(one), accelerated: Number(twenty) * 20};
  assert.deepEqual(goals, {normal: 2, accelerated: 80});
  const next = (state, resumed = 0) => nextMilestone(
    {clock: '01:22', normal: 2, accelerated: 0, slowdowns: 0, ...state}, goals, resumed);
  assert.equal(next({normal: 1.99}, -1), 'wait');
  assert.equal(next({clock: '00:01'}, -1), 'wait');
  assert.equal(next({clock: '00:02'}, -1), 'accelerate');
  assert.equal(next({normal: 82}), 'wait', 'a missed click cannot pass on normal time');
  assert.equal(next({accelerated: 40, slowdowns: 1}), 'accelerate');
  assert.equal(next({accelerated: 40, slowdowns: 1}, 1), 'wait', 'one command per slowdown');
  assert.equal(next({accelerated: 80, clock: '01:21'}), 'wait');
  assert.equal(next({accelerated: 80, clock: '00:82'}), 'wait');
  assert.equal(next({accelerated: 80}), 'done');
  assert.throws(() => next({result: 'ended'}), /before both rates ran/);
  assert.equal(next({accelerated: 1, result: 'ended'}), 'done');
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
