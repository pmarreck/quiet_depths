import {pageSource} from './page-source.mjs';
// The settings dialog's contents are drawn by elm/SettingsPanel.elm;
// typescript/page-keys.ts keeps the status line's wording, listens for the
// replacement key while a shortcut is chosen, and sends each shortcut with its
// key (worked in tests/page-keys.test.mjs).
// scripts/browser-settings-check.mjs works it in a real browser.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const read = path => readFile(new URL('../' + path, import.meta.url), 'utf8');
const [page, app, elm, flake, keys] = await Promise.all(['src/index.html', 'src/app.js', 'elm/SettingsPanel.elm', 'flake.nix', 'typescript/page-keys.ts'].map(path=>path==="src/app.js"?pageSource():read(path)));

test('the dialog is a mount for its Elm view, and the page no longer builds its contents', () => {
  assert.match(page, /<dialog id="settings-dialog" aria-labelledby="settings-title"><div id="settings-root"><\/div><\/dialog>/);
  assert.ok(flake.includes('elm/SettingsPanel.elm'));
  assert.doesNotMatch(app, /\$\('(shortcut-status|shortcut-list|reset-shortcuts|invert-rov-pitch|close-settings)'\)/);
  assert.ok(!app.includes('button.dataset.shortcut=action'), 'the shortcut list is drawn by the view');
});

test('each shortcut is sent with its label and its key as the player sees it', () => {
  assert.ok(keys.includes("    ports.settingsReading.send({invert: shortcuts.inverted(), status: shortcutStatus,\n      shortcuts: Object.entries(shortcutActions).map(([action, label]) => ({action, label, key: shortcuts.label(action)}))});"));
  assert.ok(app.includes("ports:{settingsReading:settingsPanel.ports.settingsReading,settingsOrder:settingsPanel.ports.settingsOrder,"), 'the page hands the view\'s ports over');
  assert.match(elm, /button \[ type_ "button", attribute "data-shortcut" s\.action, onClick \(Give \{ kind = "choose", action = s\.action, on = False \}\) \] \[ span \[\] \[ text s\.label \], kbd \[\] \[ text s\.key \] \]/);
});

test('the view\'s orders do what the dialog\'s controls did', () => {
  assert.ok(keys.includes("if (kind === 'choose' && shortcutActions[action as Action]) { remapping = action as Action; setShortcutStatus('Press a key for ' + shortcutActions[action as Action] + '.'); }"));
  assert.ok(keys.includes("else if (kind === 'invert') { shortcuts.setInversion(on); showShortcuts(); page.updateUI(); }"));
  assert.ok(keys.includes("else if (kind === 'reset') { remapping = null; shortcuts.reset(); shortcuts.setInversion(false); saveShortcuts(); setShortcutStatus('Default shortcuts restored.'); page.updateUI(); }"));
  assert.ok(keys.includes("else if (kind === 'close') page.settingsDialog.close();"));
});

test('every status the remap listener words reaches the view', () => {
  const start = keys.indexOf("page.settingsDialog.addEventListener('keydown'"), listener = keys.slice(start, keys.indexOf('\n  });', start));
  assert.ok(listener.length > 0);
  assert.doesNotMatch(listener, /textContent/, 'the status line is the view\'s');
  for (const status of ["setShortcutStatus('Choose a letter, number, arrow, Space, Esc, bracket, minus or equals.')", "setShortcutStatus(keyLabel(key) + ' is already assigned to ' + shortcutActions[other as Action] + '.')", "setShortcutStatus(shortcutActions[action] + ' set to ' + keyLabel(key) + '.')"])
    assert.ok(listener.includes(status), status);
  assert.ok(listener.includes('(document.querySelector(`#shortcut-list [data-shortcut="${action}"]`) as HTMLElement).focus();'), 'focus returns to the shortcut just set');
});

test('the inversion checkbox keeps its new state while the page\'s reading is on its way', () => {
  assert.match(elm, /\( if order\.kind == "invert" then\n\s+\{ model \| invert = order\.on \}/);
});
