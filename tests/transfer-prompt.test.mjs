// The save transfer's notice and replace question in the briefing: drawn by
// elm/TransferPrompt.elm, worded by the page, which acts on the answer.
// scripts/browser-briefing-check.mjs works them in a real browser, importing
// a patrol it exported.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const read = path => readFile(new URL('../' + path, import.meta.url), 'utf8');
const [page, app, elm, flake] = await Promise.all(['src/index.html', 'src/app.js', 'elm/TransferPrompt.elm', 'flake.nix'].map(read));

test('the notice and the question are drawn by their Elm view where the page drew them', () => {
  assert.match(page, /<input id="transfer-input" type="file" hidden>\n<div id="transfer-root"><\/div>\n<div id="seed-root"><\/div><button id="start"/);
  assert.doesNotMatch(page, /id="(transfer-notice|transfer-confirm|transfer-question|apply-transfer|cancel-transfer)"/);
  assert.ok(flake.includes('elm/TransferPrompt.elm'));
  assert.doesNotMatch(app, /\$\('(transfer-notice|transfer-confirm|transfer-question|apply-transfer|cancel-transfer)'\)/);
  assert.match(elm, /div \[ style "display" "contents" \]/, 'the two parts stand where they were, the root taking no box');
  assert.match(elm, /p \[ id "transfer-notice", attribute "role" "status", hidden \(r\.notice == ""\) \] \[ text r\.notice \]/);
  assert.match(elm, /div \[ id "transfer-confirm", class "transfer-actions", hidden \(not r\.asking\) \]/);
});

test('the answer replaces or cancels, and asking puts focus on Cancel once the question is drawn', () => {
  assert.ok(app.includes(" if(kind==='cancel'){cancelTransfer();showTransferNotice('Import canceled.');}\n else if(kind==='apply')applyTransfer();"));
  assert.ok(app.includes('async function applyTransfer(){\n if(!pendingTransfer)return;'));
  assert.ok(app.includes(" transferNotice='';transferQuestion=question;transferAsking=true;showTransferPrompt();"));
  assert.ok(app.includes("requestAnimationFrame(()=>document.getElementById('cancel-transfer')?.focus());"));
  assert.ok(app.includes('function cancelTransfer(){pendingTransfer=null;transferAsking=false;showTransferPrompt();}'));
});
