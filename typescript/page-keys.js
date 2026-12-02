import {renderMath} from './render-math-elm.js';

/** @typedef {{action:string,label:string,key:string}} ShortcutRow */
/** @typedef {Record<string,string>} Bindings */
/** @typedef {{bindings:Bindings,sub:Bindings,rov:Bindings,shortcuts:ShortcutRow[],normalHint:string,invertedHint:string}} ShortcutTables */
/** @typedef {{active:ShortcutTables,defaults:ShortcutTables}} ShortcutSetup */
/** @typedef {{action:string,key:string,bindings:{action:string,key:string}[]}} ShortcutAssignment */
/** @typedef {{changed:ShortcutTables|null,status:string}} ShortcutChoice */
/** @typedef {{shortcutSettings:(preferences:unknown)=>Promise<ShortcutSetup>,shortcutAssignment:(assignment:ShortcutAssignment)=>Promise<ShortcutChoice>}} ShortcutWorker */
/** @typedef {Awaited<ReturnType<typeof shortcutSettings>>} ShortcutSettings */
/** @typedef {'KeyP'|'KeyF'|'KeyG'|'KeyR'} ToolKey */
/** @typedef {{kind:'exitReplay'|'focusReplayExit'|'changeOrbit'|'togglePause'} | {kind:'followDigit',digit:number} | {kind:'setView',view:string} | {kind:'pilot',action:string,first:boolean,all:boolean} | {kind:'tool',action:ToolKey}} KeyCommand */
/** @typedef {{preventDefault:boolean,command:KeyCommand|null}} Decision */

/** @param {string} mode @param {object} facts */
const shortcutInput = (mode,facts) => renderMath({operation:'shortcutInput',mode,...facts});

const shortcutsKey = 'quiet-depths-shortcuts-v1', inversionKey = 'quiet-depths-invert-rov-pitch';

// Load the raw preferences and hold the tables Elm resolves for DOM key events.
/** @param {Storage} storage @param {ShortcutWorker} worker */
export async function shortcutSettings(storage, worker) {
  /** @type {unknown} */
  let raw = null;
  let inverted = false;
  try { inverted = storage.getItem(inversionKey) === 'true'; } catch { /* Storage may be unavailable. */ }
  try { raw = JSON.parse(storage.getItem(shortcutsKey) ?? 'null'); } catch { /* Defaults stand. */ }
  const {active, defaults} = await worker.shortcutSettings(raw);
  let tables = active, rows = new Map(tables.shortcuts.map(row => [row.action, row]));
  /** @param {ShortcutTables} next */
  const replace = next => { tables = next; rows = new Map(next.shortcuts.map(row => [row.action, row])); };
  return {
    inverted: () => inverted,
    bindings: () => tables.bindings,
    /** @param {string} action */
    label: action => rows.get(action)?.key ?? '',
    /** @param {string} action */
    shortcut: action => rows.get(action),
    rows: () => tables.shortcuts,
    rovKeyHint: () => inverted ? tables.invertedHint : tables.normalHint,
    /** @param {string} code @param {string} view */
    actionForKey(code, view) {
      const routes = view === 'drone' ? tables.rov : tables.sub;
      return Object.hasOwn(routes, code) ? routes[code] : undefined;
    },
    /** @param {boolean} on */
    setInversion(on) {
      inverted = on;
      try { storage.setItem(inversionKey, String(on)); } catch { /* Storage may be unavailable. */ }
    },
    /** @param {string} action @param {string} key */
    propose(action, key) {
      const bindings = Object.entries(tables.bindings).map(([name, current]) => ({action: name, key: current}));
      return worker.shortcutAssignment({action, key, bindings});
    },
    replace,
    reset() { replace(defaults); },
    save() { try { storage.setItem(shortcutsKey, JSON.stringify(tables.bindings)); } catch { /* Storage may be unavailable. */ } },
  };
}
/**
 * @typedef {Object} KeysPage
 * @property {ShortcutSettings} shortcuts
 * @property {{
 *  settingsReading:{send:(value:{invert:boolean,status:string,shortcuts:ShortcutRow[]})=>void},
 *  settingsOrder:{subscribe:(listener:(value:{kind:string,action:string,on:boolean})=>void)=>void},
 *  showPauseKey:{send:(value:string)=>void}
 * }} ports
 * @property {HTMLDialogElement} settingsDialog
 * @property {{press:(source:string,key:string)=>void,release:(source:string)=>void,clear:()=>void,keys:Set<string>}} held
 * @property {()=>boolean} replaying
 * @property {()=>void} exitReplay
 * @property {()=>void} focusReplayExit
 * @property {()=>boolean} patrolStarted
 * @property {()=>boolean} modal
 * @property {()=>boolean} underWay
 * @property {()=>string} view
 * @property {()=>boolean} canIssue
 * @property {()=>boolean} pilotEnabled
 * @property {(paused:boolean)=>void} setPaused
 * @property {()=>void} togglePause
 * @property {()=>void} changeOrbit
 * @property {()=>boolean} torpedoCam
 * @property {(digit:number)=>void} followDigit
 * @property {(view:string)=>void} setView
 * @property {(keys:Set<string>)=>void} applyHelmKeys
 * @property {Record<ToolKey,()=>void>} commands
 * @property {()=>void} updateUI
 * @property {()=>void} persist
 */

/** @param {KeysPage} page */
export function pageKeys(page) {
  const {shortcuts, ports, held} = page;
  /** @type {string | null} */
  let remapping = null;
  let change = 0;
  let writing = Promise.resolve();
  function clearRemap() { remapping = null; change++; writing = Promise.resolve(); }
  function saveShortcuts() { ports.showPauseKey.send(shortcuts.label('Escape')); shortcuts.save(); }

  // The settings dialog's contents are an Elm view; these keep the status, listen for the
  // replacement key while a shortcut is chosen, and send each shortcut with its key.
  let shortcutStatus = shortcutInput('settingsPrompt', {});
  function showShortcuts() {
    ports.settingsReading.send({invert: shortcuts.inverted(), status: shortcutStatus, shortcuts: shortcuts.rows()});
  }
  /** @param {string} text */
  function setShortcutStatus(text) { shortcutStatus = text; showShortcuts(); }
  ports.settingsOrder.subscribe(({kind, action, on}) => {
    const row = shortcuts.shortcut(action);
    if (kind === 'choose' && row) { clearRemap(); remapping = action; setShortcutStatus(shortcutInput('remapPrompt', {label:row.label})); }
    else if (kind === 'invert') { shortcuts.setInversion(on); showShortcuts(); page.updateUI(); }
    else if (kind === 'reset') { clearRemap(); shortcuts.reset(); shortcuts.setInversion(false); saveShortcuts(); setShortcutStatus(shortcutInput('resetPrompt', {})); page.updateUI(); }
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
        /** @type {HTMLElement | null} */ (document.querySelector(`#shortcut-list [data-shortcut="${action}"]`))?.focus();
        setShortcutStatus(answer.status);
      } catch { if (request === change) setShortcutStatus('Could not change the shortcut.'); }
    });
    await writing;
  });

  /** @param {KeyboardEvent} event @param {Decision} decision */
  function dispatch(event,decision){
    if(decision.preventDefault)event.preventDefault();
    const {command}=decision;
    if(!command)return;
    switch(command.kind){
      case 'exitReplay':page.exitReplay();break;
      case 'focusReplayExit':page.focusReplayExit();break;
      case 'changeOrbit':page.changeOrbit();break;
      case 'togglePause':page.togglePause();break;
      case 'followDigit':page.followDigit(command.digit);break;
      case 'setView':page.setView(command.view);break;
      case 'tool':page.commands[command.action]();break;
      case 'pilot':
        held.press('keyboard:'+event.code,command.action);
        if(command.first){page.applyHelmKeys(command.all ? held.keys : new Set([command.action]));page.updateUI();}
        break;
    }
  }
  window.addEventListener('keydown',event=>{
    const key={code:event.code,action:'',repeat:!!event.repeat};
    if(page.replaying()){dispatch(event,shortcutInput('replay',{key}));return;}
    const target=/** @type {Element | null} */ (event.target);
    if(event.ctrlKey || event.metaKey || event.altKey || typeof target?.matches!=='function' ||
       target.matches('select,textarea,input:not([type="range"]),[contenteditable="true"]'))return;
    if(!page.patrolStarted() || page.modal())return;
    const view=page.view();
    key.action=shortcuts.actionForKey(event.code,view) ?? '';
    const patrol={view,canIssue:page.canIssue(),pilotEnabled:page.pilotEnabled(),torpedoCam:page.torpedoCam(),stopHeld:held.keys.has('rovStop')};
    dispatch(event,shortcutInput('key',{key,patrol}));
  });
  window.addEventListener('keyup',event=>held.release('keyboard:'+event.code));
  window.addEventListener('blur',()=>{
    held.clear();
    if(shortcutInput('blur',{started:page.patrolStarted(),modal:page.modal(),underWay:page.underWay()}))page.setPaused(true);
  });
  document.addEventListener('visibilitychange',()=>{
    if(shortcutInput('hide',{started:page.patrolStarted(),hidden:document.hidden})){held.clear();page.setPaused(true);}
  });
  window.addEventListener('pagehide',page.persist);

  return {openSettings};
}
