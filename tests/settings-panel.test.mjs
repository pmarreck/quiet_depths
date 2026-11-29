// The settings dialog's contents are drawn by elm/SettingsPanel.elm; the page
// keeps the status line's wording, listens for the replacement key while a
// shortcut is chosen, and sends each shortcut with its key.
// scripts/browser-settings-check.mjs works it in a real browser.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const read = path => readFile(new URL('../' + path, import.meta.url), 'utf8');
const [page, app, elm, flake] = await Promise.all(['src/index.html', 'src/app.js', 'elm/SettingsPanel.elm', 'flake.nix'].map(read));

test('the dialog is a mount for its Elm view, and the page no longer builds its contents', () => {
  assert.match(page, /<dialog id="settings-dialog" aria-labelledby="settings-title"><div id="settings-root"><\/div><\/dialog>/);
  assert.ok(flake.includes('elm/SettingsPanel.elm'));
  assert.doesNotMatch(app, /\$\('(shortcut-status|shortcut-list|reset-shortcuts|invert-rov-pitch|close-settings)'\)/);
  assert.ok(!app.includes('button.dataset.shortcut=action'), 'the shortcut list is drawn by the view');
});

test('each shortcut is sent with its label and its key as the player sees it', () => {
  assert.ok(app.includes("function showShortcuts(){settingsPanel.ports.settingsReading.send({invert:invertRovPitch,status:shortcutStatus,shortcuts:Object.entries(shortcutActions).map(([action,label])=>({action,label,key:keyLabel(bindings[action])}))});}"));
  assert.match(elm, /button \[ type_ "button", attribute "data-shortcut" s\.action, onClick \(Give \{ kind = "choose", action = s\.action, on = False \}\) \] \[ span \[\] \[ text s\.label \], kbd \[\] \[ text s\.key \] \]/);
});

test('the view\'s orders do what the dialog\'s controls did', () => {
  assert.ok(app.includes("if(kind==='choose'&&shortcutActions[action]){remapping=action;setShortcutStatus('Press a key for '+shortcutActions[action]+'.');}"));
  assert.ok(app.includes("else if(kind==='invert'){setPitchInversion(on);showShortcuts();updateUI();}"));
  assert.ok(app.includes("else if(kind==='reset'){remapping=null;bindings=shortcutBindings();setPitchInversion(false);saveShortcuts();setShortcutStatus('Default shortcuts restored.');updateUI();}"));
  assert.ok(app.includes("else if(kind==='close')$('settings-dialog').close();"));
});

test('every status the remap listener words reaches the view', () => {
  const listener = app.slice(app.indexOf("$('settings-dialog').addEventListener('keydown'"), app.indexOf('\n});', app.indexOf("$('settings-dialog').addEventListener('keydown'")));
  assert.ok(listener.length > 0);
  assert.doesNotMatch(listener, /textContent/, 'the status line is the view\'s');
  for (const status of ["setShortcutStatus('Choose a letter, number, arrow, Space, Esc, bracket, minus or equals.')", "setShortcutStatus(keyLabel(key)+' is already assigned to '+shortcutActions[other]+'.')", "setShortcutStatus(shortcutActions[action]+' set to '+keyLabel(key)+'.')"])
    assert.ok(listener.includes(status), status);
  assert.ok(listener.includes('document.querySelector(`#shortcut-list [data-shortcut="${action}"]`).focus();'), 'focus returns to the shortcut just set');
});

test('the inversion checkbox keeps its new state while the page\'s reading is on its way', () => {
  assert.match(elm, /\( if order\.kind == "invert" then\n\s+\{ model \| invert = order\.on \}/);
});
