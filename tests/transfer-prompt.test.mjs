import {pageSource} from './page-source.mjs';
// The save transfer's notice and replace question in the briefing: drawn by
// elm/TransferPrompt.elm, worded by Elm and enacted by the browser's file adapter.
// scripts/browser-briefing-check.mjs works them in a real browser, importing
// a patrol it exported.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {call} from './elm-sim.mjs';

const read = path => readFile(new URL('../' + path, import.meta.url), 'utf8');
const [page, app, elm, flake, saves, presentation] = await Promise.all(['src/index.html', 'src/app.js', 'elm/TransferPrompt.elm', 'flake.nix', 'typescript/page-saves.js', 'elm/TransferPresentation.elm'].map(path=>path==="src/app.js"?pageSource():read(path)));

test('the notice and the question are drawn by their Elm view where the page drew them', () => {
  assert.match(page, /<input id="transfer-input" type="file" hidden>\n<div id="transfer-root"><\/div>\n<div id="seed-root"><\/div><button id="start"/);
  assert.doesNotMatch(page, /id="(transfer-notice|transfer-confirm|transfer-question|apply-transfer|cancel-transfer)"/);
  assert.ok(flake.includes('elm/TransferPrompt.elm'));
  assert.doesNotMatch(app, /\$\('(transfer-notice|transfer-confirm|transfer-question|apply-transfer|cancel-transfer)'\)/);
  assert.doesNotMatch(saves, /getElementById\('(transfer-notice|transfer-confirm|transfer-question|apply-transfer)'\)/);
  assert.ok(app.includes('transferReading:transferPrompt.ports.transferReading,transferOrder:transferPrompt.ports.transferOrder}'), 'the page hands the view\'s ports to the saves');
  assert.match(elm, /div \[ style "display" "contents" \]/, 'the two parts stand where they were, the root taking no box');
  assert.match(elm, /p \[ id "transfer-notice", attribute "role" "status", hidden \(r\.notice == ""\) \] \[ text r\.notice \]/);
  assert.match(elm, /div \[ id "transfer-confirm", class "transfer-actions", hidden \(not r\.asking\) \]/);
});

test('the answer replaces or cancels, and asking puts focus on Cancel once the question is drawn', () => {
  assert.ok(saves.includes("if(kind==='cancel'){cancelTransfer();showTransferNotice(message('canceled'));}\n    else if(kind==='apply')applyTransfer();"));
  assert.ok(saves.includes('  async function applyTransfer() {\n    if (!pendingTransfer) return;'));
  assert.match(presentation, /"ask" ->\n\s+\{ notice = "", question = text, asking = True \}/);
  assert.ok(saves.includes("    sendPanel('ask',question);"));
  assert.ok(saves.includes("    requestAnimationFrame(() => document.getElementById('cancel-transfer')?.focus());"));
  assert.ok(saves.includes("function cancelTransfer() { pendingTransfer=null;sendPanel('dismiss'); }"));
  assert.match(presentation, /"dismiss" ->\n\s+\{ before \| asking = False \}/);
});

test('Elm labels a slot with its elapsed minutes, padded seconds and unsigned seed', () => {
  const facts = {mission: 'recon', captain: 'Ahab', time: 65.875, seed: 4294967295};
  const label = call('transferSave.labels', facts);
  assert.equal(label.patrol, 'Captain Ahab · ' + label.mission);
  assert.equal(label.slot, label.patrol + ' · 1:05 · Seed 4294967295');
  const wide = call('transferSave.labels', {...facts, time: 4294967296 * 60 + 59.75});
  assert.equal(wide.slot, label.patrol + ' · 4294967296:59 · Seed 4294967295');
  assert.deepEqual(call('transferSave.labels', {...facts, time: null}), {...label, slot: null});
  assert.equal(call('transferSave.labels', {...facts, mission: 'unknown-mission'}), null);
});
