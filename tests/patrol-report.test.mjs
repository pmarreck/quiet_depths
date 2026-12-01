import {pageSource} from './page-source.mjs';
import {createGame,restore,step,endPatrolEarly} from './elm-sim.mjs';
// The patrol report (typescript/patrol-report.ts), from patrols ended the
// ways a player ends them: early at the pickup (the scenario saves), by
// running out the clock, and by diving past the hull's limit.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {patrolReport} from './report-reading-fixture.mjs';
import {readFile} from 'node:fs/promises';

const saved = name => restore(readFileSync(new URL(`./saves/${name}.json`, import.meta.url), 'utf8'));
const played = (s, limit = 4000) => {
  for (let t = 0; s.status === 'patrol'; t++) { assert.ok(t < limit, 'the patrol ended'); step(s, 1, {timeRate: 4, observation: null}); }
  return s;
};
const clock = s => `${Math.floor(s.time / 60)}m ${Math.floor(s.time % 60)}s`;

test('a patrol ended early at the pickup reports what it brought home', () => {
  for (const name of ['recon-at-pickup', 'shadow-at-pickup']) {
    const s = saved(name), outcome = endPatrolEarly(s), report = patrolReport(s, 'Captain Mabel Haddock');
    assert.equal(s.status, outcome);
    if (outcome === 'withdrawn') {
      assert.equal(report.title, 'Home, empty-handed.', name);
      assert.equal(report.body, 'You ended the patrol at extraction before any part of the objective was met. The crew is safe.');
    } else {
      assert.equal(report.title, 'Home, short of the goal.', name);
      assert.match(report.body, / The crew is safe\. Recorded as a partial success\.$/);
    }
    assert.equal(report.captain, 'Captain Mabel Haddock');
    assert.deepEqual(report.stats, [{label: 'PATROL', value: clock(s)}, {label: 'HULL', value: Math.round(s.hull) + '%'}, {label: 'PHOTOS', value: String(s.photos.length)}, {label: 'SUNK', value: '0 ships · 0 subs'}]);
    assert.equal(report.medal, null, 'no submarine sunk, no commendation');
    assert.deepEqual(report.debrief, s.debrief.map(e => `${Math.floor(e.time / 60)}m ${Math.floor(e.time % 60)}s · ${e.text}`));
  }
});

test('a patrol that runs out its window reports the recall', () => {
  // Deep and silent, as a captain hides; left at periscope depth the boat is hunted down.
  const s = createGame('recon', 71);
  Object.assign(s, {targetDepth: 60, silent: true, targetSpeed: 2});
  played(s);
  assert.equal(s.status, 'expired');
  const report = patrolReport(s, 'Captain Pip Puddles');
  assert.equal(report.title, 'The window has closed.');
  assert.equal(report.body, 'Command has recalled the patrol after 30 simulated minutes. Time compression is useful, but keep an eye on the clock.');
});

test('a boat driven past its depth limit reports where the hull gave way', () => {
  const s = createGame('recon', 72);
  Object.assign(s, {targetDepth: 2000, targetSpeed: 6});
  played(s);
  assert.equal(s.status, 'lost');
  assert.ok(s.imploded, 'the hull collapsed');
  const report = patrolReport(s, 'Captain Otis Flounder');
  assert.equal(report.title, 'The sea falls silent.');
  assert.equal(report.body, `Your pressure hull collapsed at ${Math.round(s.depth)} m.`);
});

test('a boat hunted down at periscope depth reports its loss', () => {
  const s = played(createGame('recon', 71));
  assert.ok(s.status === 'lost' && !s.imploded && !s.cookoff, 'sunk by the hunters');
  const report = patrolReport(s, 'Captain Nell Keelhaul');
  assert.equal(report.title, 'The sea falls silent.');
  assert.equal(report.body, 'Your sub could take no more. A quieter speed, a little more water under the keel, or one fewer look might change the next patrol.');
  assert.ok(report.debrief.length > 0 && report.debrief.every(line => /^\d+m \d+s · /.test(line)), 'the debrief tells how it went');
});

test('the report is drawn by its Elm view inside the dialog the page opens after the draw', async () => {
  const read = path => readFile(new URL('../' + path, import.meta.url), 'utf8');
  const [page, app, elm, flake] = await Promise.all(['src/index.html', 'src/app.js', 'elm/PatrolReport.elm', 'flake.nix'].map(path=>path==="src/app.js"?pageSource():read(path)));
  assert.match(page, /<dialog id="result-dialog" aria-labelledby="result-title"><div id="patrol-report-root"><\/div><\/dialog>/);
  assert.match(elm, /button \[ id "another-patrol", class "start-button", onClick AnotherPatrol \] \[ text "ANOTHER PATROL " \]/);
  assert.ok(app.includes("patrolReportView.ports.reportOrder.subscribe(()=>{$('result-dialog').close();page.openBriefing();});"));
  assert.doesNotMatch(page, /id="(result-title|result-body|result-stats|result-captain|patrol-medals|discipline-stamp|debrief-entries)"/);
  assert.ok(!/\$\('(result-title|result-body|result-stats|result-captain|patrol-medals|discipline-stamp|debrief-entries|patrol-debrief)'\)/.test(app) && !app.includes('function patrolVictory'));
  assert.ok(flake.includes('elm/PatrolReport.elm'));
  assert.ok(app.includes("patrolReportView.ports.reportReading.send(patrolReport(state,['Captain '+captain,stars].filter(Boolean).join(' · ')));\n // Elm draws on the next animation frame; this opens the dialog after that draw, on this report.\n requestAnimationFrame(()=>$('result-dialog').showModal());"));
  assert.match(elm, /div \[ class "report-heading", tabindex -1, autofocus True \]/);
  assert.match(elm, /strong \[ id "discipline-stamp", attribute "style" \("--stamp-angle:" \+\+ String\.fromFloat s\.angle \+\+ "deg"\) \]/);
  assert.match(elm, /strong \[ id "discipline-stamp", hidden True \] \[\]/, 'the stamp is there, hidden, without a finding');
  assert.match(elm, /div \[ id "result-stats" \] \(List\.map \(\\s -> span \[\] \[ text s\.label, br \[\] \[\], text s\.value \]\) r\.stats\)/);
});
