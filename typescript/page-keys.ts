// Keyboard input: the player's shortcut bindings and the drone's pitch inversion, kept in local
// storage; remapping a shortcut in the settings dialog; and the window's keys: stations, pause,
// the orbit camera, held helm keys and one-shot commands. Moved from app.js (stage 3 of "app.js
// to strict TypeScript, in stages", docs/plan_context/simulation-to-elm.md). The page hands in
// what these read and do (KeysPage).
type ShortcutRow = {action: string; label: string; key: string};
type Bindings = Record<string, string>;
interface ShortcutTables {
  bindings: Bindings;
  sub: Bindings;
  rov: Bindings;
  shortcuts: ShortcutRow[];
  normalHint: string;
  invertedHint: string;
}
export interface ShortcutSetup {active: ShortcutTables; defaults: ShortcutTables}
export interface ShortcutAssignment {action: string; key: string; bindings: {action: string; key: string}[]}
export interface ShortcutChoice {changed: ShortcutTables | null; status: string}
interface ShortcutWorker {
  shortcutSettings(preferences: unknown): Promise<ShortcutSetup>;
  shortcutAssignment(assignment: ShortcutAssignment): Promise<ShortcutChoice>;
}
const shortcutsKey = 'quiet-depths-shortcuts-v1', inversionKey = 'quiet-depths-invert-rov-pitch';

// Load the raw preferences and hold the tables Elm resolves for DOM key events.
export async function shortcutSettings(storage: Storage, worker: ShortcutWorker) {
  let raw: unknown = null, inverted = false;
  try { inverted = storage.getItem(inversionKey) === 'true'; } catch { /* Storage may be unavailable. */ }
  try { raw = JSON.parse(storage.getItem(shortcutsKey) as string); } catch { /* Defaults stand. */ }
  const {active, defaults} = await worker.shortcutSettings(raw);
  let tables = active, rows = new Map(tables.shortcuts.map(row => [row.action, row]));
  const replace = (next: ShortcutTables) => { tables = next; rows = new Map(next.shortcuts.map(row => [row.action, row])); };
  return {
    inverted: () => inverted,
    bindings: () => tables.bindings,
    label: (action: string) => rows.get(action)?.key ?? '',
    shortcut: (action: string) => rows.get(action),
    rows: () => tables.shortcuts,
    rovKeyHint: () => inverted ? tables.invertedHint : tables.normalHint,
    actionForKey(code: string, view: string) {
      const routes = view === 'drone' ? tables.rov : tables.sub;
      return Object.hasOwn(routes, code) ? routes[code] : undefined;
    },
    setInversion(on: boolean) {
      inverted = on;
      try { storage.setItem(inversionKey, String(on)); } catch { /* Storage may be unavailable. */ }
    },
    propose(action: string, key: string) {
      const bindings = Object.entries(tables.bindings).map(([name, current]) => ({action: name, key: current}));
      return worker.shortcutAssignment({action, key, bindings});
    },
    replace,
    reset() { replace(defaults); },
    save() { try { storage.setItem(shortcutsKey, JSON.stringify(tables.bindings)); } catch { /* Storage may be unavailable. */ } },
  };
}
export type ShortcutSettings = Awaited<ReturnType<typeof shortcutSettings>>;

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
  setPaused(paused: boolean): void;
  togglePause(): void;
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
  let remapping: string | null = null, change = 0;
  let writing = Promise.resolve();
  function clearRemap() { remapping = null; change++; writing = Promise.resolve(); }
  function saveShortcuts() { ports.showPauseKey.send(shortcuts.label('Escape')); shortcuts.save(); }

  // The settings dialog's contents are an Elm view; these keep the status, listen for the
  // replacement key while a shortcut is chosen, and send each shortcut with its key.
  let shortcutStatus = 'Select a shortcut, then press the replacement key.';
  function showShortcuts() {
    ports.settingsReading.send({invert: shortcuts.inverted(), status: shortcutStatus, shortcuts: shortcuts.rows()});
  }
  function setShortcutStatus(text: string) { shortcutStatus = text; showShortcuts(); }
  ports.settingsOrder.subscribe(({kind, action, on}) => {
    const row = shortcuts.shortcut(action);
    if (kind === 'choose' && row) { clearRemap(); remapping = action; setShortcutStatus('Press a key for ' + row.label + '.'); }
    else if (kind === 'invert') { shortcuts.setInversion(on); showShortcuts(); page.updateUI(); }
    else if (kind === 'reset') { clearRemap(); shortcuts.reset(); shortcuts.setInversion(false); saveShortcuts(); setShortcutStatus('Default shortcuts restored.'); page.updateUI(); }
    else if (kind === 'close') { clearRemap(); page.settingsDialog.close(); }
  });
  function openSettings() { held.clear(); clearRemap(); showShortcuts(); page.settingsDialog.showModal(); }
  page.settingsDialog.addEventListener('cancel', clearRemap);
  page.settingsDialog.addEventListener('close', clearRemap);
  page.settingsDialog.addEventListener('keydown', async event => {
    if (!remapping || event.repeat || event.ctrlKey || event.metaKey || event.altKey || event.code === 'Tab') return;
    event.preventDefault(); event.stopPropagation();
    const action = remapping, request = change, key = event.code;
    writing = writing.then(async () => {
      if (request !== change) return;
      try {
        const answer = await shortcuts.propose(action, key);
        if (request !== change) return;
        if (!answer.changed) { setShortcutStatus(answer.status); return; }
        shortcuts.replace(answer.changed); clearRemap(); saveShortcuts(); showShortcuts(); page.updateUI();
        document.querySelector<HTMLElement>(`#shortcut-list [data-shortcut="${action}"]`)?.focus();
        setShortcutStatus(answer.status);
      } catch { if (request === change) setShortcutStatus('Could not change the shortcut.'); }
    });
    await writing;
  });

  window.addEventListener('keydown', e => {
    if (page.replaying()) {
      if (e.code === 'Escape') { e.preventDefault(); page.exitReplay(); }
      else if (e.code === 'Tab') { e.preventDefault(); page.focusReplayExit(); }
      return;
    }
    const target = e.target as Element | null;
    if (e.ctrlKey || e.metaKey || e.altKey || typeof target?.matches !== 'function' ||
      target.matches('select,textarea,input:not([type="range"]),[contenteditable="true"]')) return;
    if (!page.patrolStarted() || page.modal()) return;
    const view = page.view(), action = shortcuts.actionForKey(e.code, view);
    if (view === 'orbit') {
      if (e.code === 'Escape' || action === 'KeyV') { e.preventDefault(); if (!e.repeat) page.changeOrbit(); }
      else if (action === 'Escape') { e.preventDefault(); if (!e.repeat) page.togglePause(); }
      else if (/^Digit[0-9]$/.test(e.code) && page.torpedoCam()) { e.preventDefault(); page.followDigit(Number(e.code.slice(5))); }
      return;
    }
    if (action === 'KeyV') { e.preventDefault(); if (!e.repeat) page.changeOrbit(); return; }
    if (action === 'Escape') { e.preventDefault(); if (!e.repeat) page.togglePause(); return; }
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
