// Keyboard input: the player's shortcut bindings and the drone's pitch inversion, kept in local
// storage; remapping a shortcut in the settings dialog; and the window's keys: stations, pause,
// the orbit camera, held helm keys and one-shot commands. Moved from app.js (stage 3 of "app.js
// to strict TypeScript, in stages", docs/plan_context/simulation-to-elm.md). The page hands in
// what these read and do (KeysPage).
import {actionForKey, allowedShortcut, keyLabel, shortcutActions, shortcutBindings, shortcutConflict} from './shortcuts.ts';

type Bindings = ReturnType<typeof shortcutBindings>;
// A shortcut action's id, a key of shortcutActions.
type Action = string;
const shortcutsKey = 'quiet-depths-shortcuts-v1', inversionKey = 'quiet-depths-invert-rov-pitch';

// The bindings and the inversion, read from storage when the page starts.
export function shortcutSettings(storage: Storage) {
  let bindings: Bindings = shortcutBindings(), inverted = false;
  try { inverted = storage.getItem(inversionKey) === 'true'; } catch { /* Storage may be unavailable. */ }
  try { bindings = shortcutBindings(JSON.parse(storage.getItem(shortcutsKey) as string)); } catch { /* Defaults stand. */ }
  const label = (action: string) => keyLabel(bindings[action as Action]);
  return {
    bindings: () => bindings,
    inverted: () => inverted,
    // The key bound to an action, as the player sees it.
    label,
    rovKeyHint() {
      const up = inverted ? 'rovPitchDown' : 'rovPitchUp', down = inverted ? 'rovPitchUp' : 'rovPitchDown';
      return label(up) + '/' + label(down) + ' nose up/down · ' + label('rovLeft') + '/' + label('rovRight') + ' turn · ' + label('rovFaster') + '/' + label('rovSlower') + ' thrust · ' + label('rovStop') + ' all stop';
    },
    setInversion(on: boolean) {
      inverted = on;
      try { storage.setItem(inversionKey, String(on)); } catch { /* Storage may be unavailable. */ }
    },
    assign(action: Action, key: string) { bindings[action] = key; },
    reset() { bindings = shortcutBindings(); },
    save() { try { storage.setItem(shortcutsKey, JSON.stringify(bindings)); } catch { /* Storage may be unavailable. */ } },
  };
}
export type ShortcutSettings = ReturnType<typeof shortcutSettings>;

interface Send<T> { send(value: T): void }
interface Subscribe<T> { subscribe(listener: (value: T) => void): void }
export interface KeysPage {
  shortcuts: ShortcutSettings;
  // The settings view's ports, and the mission picker's, which shows the pause key.
  ports: {
    settingsReading: Send<{invert: boolean; status: string; shortcuts: {action: string; label: string; key: string}[]}>;
    settingsOrder: Subscribe<{kind: string; action: string; on: boolean}>;
    showPauseKey: Send<string>;
  };
  settingsDialog: HTMLDialogElement;
  held: {press(source: string, key: string): void; release(source: string): void; clear(): void; keys: Set<string>};
  replaying(): boolean;
  exitReplay(): void;
  focusReplayExit(): void;
  patrolStarted(): boolean;
  // Whether a dialog is open.
  modal(): boolean;
  // Whether the patrol is still under way.
  underWay(): boolean;
  view(): string;
  canIssue(): boolean;
  pilotEnabled(): boolean;
  paused(): boolean;
  setPaused(paused: boolean): void;
  changeOrbit(): void;
  torpedoCam(): boolean;
  followDigit(digit: number): void;
  setView(view: string): void;
  applyHelmKeys(keys: Set<string>): void;
  commands: {KeyP(): void; KeyF(): void; KeyG(): void; KeyR(): void};
  updateUI(): void;
  persist(): void;
}

const helmKeys = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'KeyC', 'KeyJ', 'rovPitchUp', 'rovPitchDown', 'rovLeft', 'rovRight', 'rovFaster', 'rovSlower', 'rovStop']);
const stations: Record<string, string> = {Digit1: 'scope', Digit2: 'sonar', Digit3: 'chart', Digit4: 'drone', Digit5: 'tower', Digit6: 'gun', Digit7: 'photos'};

export function pageKeys(page: KeysPage) {
  const {shortcuts, ports, held} = page;
  let remapping: Action | null = null;
  function saveShortcuts() { ports.showPauseKey.send(shortcuts.label('Escape')); shortcuts.save(); }

  // The settings dialog's contents are an Elm view; these keep the status, listen for the
  // replacement key while a shortcut is chosen, and send each shortcut with its key.
  let shortcutStatus = 'Select a shortcut, then press the replacement key.';
  function showShortcuts() {
    ports.settingsReading.send({invert: shortcuts.inverted(), status: shortcutStatus,
      shortcuts: Object.entries(shortcutActions).map(([action, label]) => ({action, label, key: shortcuts.label(action)}))});
  }
  function setShortcutStatus(text: string) { shortcutStatus = text; showShortcuts(); }
  ports.settingsOrder.subscribe(({kind, action, on}) => {
    if (kind === 'choose' && shortcutActions[action as Action]) { remapping = action as Action; setShortcutStatus('Press a key for ' + shortcutActions[action as Action] + '.'); }
    else if (kind === 'invert') { shortcuts.setInversion(on); showShortcuts(); page.updateUI(); }
    else if (kind === 'reset') { remapping = null; shortcuts.reset(); shortcuts.setInversion(false); saveShortcuts(); setShortcutStatus('Default shortcuts restored.'); page.updateUI(); }
    else if (kind === 'close') page.settingsDialog.close();
  });
  function openSettings() { held.clear(); remapping = null; showShortcuts(); page.settingsDialog.showModal(); }
  page.settingsDialog.addEventListener('keydown', event => {
    if (!remapping || event.repeat || event.ctrlKey || event.metaKey || event.altKey || event.code === 'Tab') return;
    event.preventDefault(); event.stopPropagation();
    const key = event.code;
    if (!allowedShortcut(key)) { setShortcutStatus('Choose a letter, number, arrow, Space, Esc, bracket, minus or equals.'); return; }
    const other = shortcutConflict(shortcuts.bindings(), remapping, key);
    if (other) { setShortcutStatus(keyLabel(key) + ' is already assigned to ' + shortcutActions[other as Action] + '.'); return; }
    const action = remapping; shortcuts.assign(action, key); remapping = null; saveShortcuts(); showShortcuts(); page.updateUI();
    (document.querySelector(`#shortcut-list [data-shortcut="${action}"]`) as HTMLElement).focus();
    setShortcutStatus(shortcutActions[action] + ' set to ' + keyLabel(key) + '.');
  });

  window.addEventListener('keydown', e => {
    if (page.replaying()) {
      if (e.code === 'Escape') { e.preventDefault(); page.exitReplay(); }
      else if (e.code === 'Tab') { e.preventDefault(); page.focusReplayExit(); }
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey || (e.target as Element).matches('select,textarea,input:not([type="range"]),[contenteditable="true"]')) return;
    if (!page.patrolStarted() || page.modal()) return;
    const view = page.view(), action = actionForKey(shortcuts.bindings(), e.code, view);
    if (view === 'orbit') {
      if (e.code === 'Escape' || action === 'KeyV') { e.preventDefault(); if (!e.repeat) page.changeOrbit(); }
      else if (action === 'Escape') { e.preventDefault(); if (!e.repeat) page.setPaused(!page.paused()); }
      else if (/^Digit[0-9]$/.test(e.code) && page.torpedoCam()) { e.preventDefault(); page.followDigit(Number(e.code.slice(5))); }
      return;
    }
    if (action === 'KeyV') { e.preventDefault(); if (!e.repeat) page.changeOrbit(); return; }
    if (action === 'Escape') { e.preventDefault(); if (!e.repeat) page.setPaused(!page.paused()); return; }
    const station = action && stations[action];
    if (station) { e.preventDefault(); if (!e.repeat) page.setView(station); return; }
    if (action && helmKeys.has(action)) {
      e.preventDefault();
      if (page.canIssue() && page.pilotEnabled()) {
        held.press('keyboard:' + e.code, action);
        if (!e.repeat) { page.applyHelmKeys(held.keys.has('rovStop') ? held.keys : new Set([action])); page.updateUI(); }
      }
      return;
    }
    if (!page.canIssue() || e.repeat) return;
    if (action === 'KeyP' || action === 'KeyF' || action === 'KeyG' || action === 'KeyR') page.commands[action]();
  });
  window.addEventListener('keyup', e => held.release('keyboard:' + e.code));
  window.addEventListener('blur', () => { held.clear(); if (page.patrolStarted() && !page.modal() && page.underWay()) page.setPaused(true); });
  document.addEventListener('visibilitychange', () => { if (page.patrolStarted() && document.hidden) { held.clear(); page.setPaused(true); } });
  window.addEventListener('pagehide', page.persist);

  return {openSettings};
}
