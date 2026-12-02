// Save slots and transfers: the briefing's six slots; exporting and importing a patrol or the
// whole game as JSON, with the question asked before an import replaces anything; and reopening
// the session a whole-game import reloaded into. Moved from app.js (stage 2 of "app.js to strict
// TypeScript, in stages", docs/plan_context/simulation-to-elm.md). The page hands in what these
// read and do (SavesPage) rather than the module reaching for the page's globals; the station's
// settings (the view, the zooms, the sonar papers) stay the page's and come in as functions.
import {SLOT_COUNT, listSlots, writeSlot, readSlotEntry, allSlotEntries, unpackSlot, installBackup, importedSession} from './patrol-slots.js';
import {readStorage, saveDocument, stateDocument, decodeFile, downloadJson, type Backup, type PortablePatrol, type Setup, type TransferValidator} from './patrol-transfer.js';
import {captainName, patrolCaptain, transferFilename} from './captain.js';
import type {PageWorld} from './page-world.ts';
import type {TransferSave_LabelFacts,TransferSave_Labels} from './elm-ports.ts';

// A patrol as these read it: the page's world, with its captain and photo archive.
export type SavesPatrol = PageWorld & {captain?: string; photoArchive?: unknown[]};
// A patrol a slot, a file or a backup gave back, which these only hand to the page.
type Loaded = Awaited<ReturnType<typeof readSlotEntry>>['patrol'];
type Restored = Loaded | PortablePatrol['patrol'];

interface Send<T> { send(value: T): void }
interface Subscribe<T> { subscribe(listener: (value: T) => void): void }
type SlotRow = {id: number; revision: string; image: string; label: string};
type TransferCommand = {action: string; id: number; revision: string; setup: Pick<Setup, 'mission' | 'conditions'>};
// The Elm views' ports these use: the mission picker's slots and transfers, and the transfer
// prompt's notice and question.
export interface SavesPorts {
  showSlots: Send<{entries: SlotRow[]; message: string; canSave: boolean}>;
  saveSlot: Subscribe<{id: number; revision: string}>;
  readSlot: Subscribe<{id: number; revision: string}>;
  transferFile: Subscribe<TransferCommand>;
  transferReading: Send<{notice: string; question: string; asking: boolean}>;
  transferOrder: Subscribe<string>;
}
// Preserve the host's live and decoded types through callbacks. Slots use
// the canonical restore; portable containers can retain their smaller shape.
export interface SavesPage<P extends SavesPatrol = SavesPatrol, R extends Restored = Restored> {
  ports: SavesPorts;
  // The patrol the briefing shows (the live one once a patrol has started, else the one saved),
  // the live patrol, and whether a patrol has started.
  briefingPatrol(): P | null;
  live(): P;
  started(): boolean;
  // The photo library, for a patrol without photos of its own.
  library(): unknown[];
  settlePhotos(): Promise<void>;
  // The station's settings now, and their check on a file's.
  station(): unknown;
  validateStation(data: unknown): Promise<unknown>;
  validateTransfer: TransferValidator;
  labelTransfer(facts: TransferSave_LabelFacts): Promise<TransferSave_Labels | null>;
  // A slot's picture of the patrol, which may throw when the camera is unavailable.
  portrait(patrol: P): string;
  restore(raw: string): Promise<R | null>;
  briefingOpen(): boolean;
  // A count the page raises each time the briefing opens.
  briefingVisit(): number;
  start(patrol: R | Loaded, station: unknown): Promise<void>;
  openBriefing(): void;
  toast(text: string): void;
  // The briefing's seed and captain as typed, and the setup a restored backup brings back (the
  // mission picker's choices, the seed, the captain and the service records shown).
  typedSetup(): {seed: string; captain: string; defaultCaptain: string};
  restoreSetup(setup: Setup): void;
  // A backup's patrol that had not started, kept for the briefing to offer.
  keepSaved(patrol: R): void;
  transferInput(): HTMLInputElement;
}

const transferTokenKey = 'quiet-depths-import-tab-v1';
const isBackup = (data: PortablePatrol | Backup): data is Backup => 'slots' in data;

export function pageSaves<P extends SavesPatrol, R extends Restored>(page: SavesPage<P, R>) {
  const {ports} = page;
  let slotsRequest = 0, installingBackup = false;
  async function patrolLabels(patrol: PortablePatrol['patrol'], time: number | null = null) {
    const labels = await page.labelTransfer({mission: patrol.mission, captain: patrolCaptain(patrol), seed: patrol.patrol.seed, time});
    if (!labels) throw new Error('No mission ' + patrol.mission);
    return labels;
  }
  async function refreshSlots(message = '') {
    const request = ++slotsRequest;
    let entries: SlotRow[] = [];
    try {
      const stored = await listSlots();
      entries = Array.from({length: SLOT_COUNT}, (_, index) => stored.find(entry => entry.id === index + 1) ||
        {id: index + 1, revision: '', image: '', label: 'Empty'});
    } catch { message = message || 'Save slots are unavailable in this browser.'; }
    if (request === slotsRequest) ports.showSlots.send({entries, message, canSave: page.briefingPatrol()?.status === 'patrol'});
  }
  ports.saveSlot.subscribe(async ({id, revision}) => {
    const visit = page.briefingVisit();
    await page.settlePhotos();
    if (!page.briefingOpen() || visit !== page.briefingVisit()) return;
    const current = page.briefingPatrol();
    if (!current || current.status !== 'patrol') return refreshSlots('Start a patrol to save it.');
    let image = '';
    try { image = page.portrait(current); } catch { /* A camera failure leaves the patrol save usable. */ }
    try {
      const {slot} = await patrolLabels(current, current.time);
      if (!page.briefingOpen() || visit !== page.briefingVisit()) return;
      if (slot === null) throw new Error('Could not label the slot.');
      await writeSlot(id, revision, withPhotos(current), image, slot, current === page.live() ? page.station() : null);
      await refreshSlots('Saved to slot ' + id + '.');
    } catch (error) {
      if (page.briefingOpen() && visit === page.briefingVisit()) await refreshSlots(error instanceof Error && error.message || 'Could not write the slot.');
    }
  });
  ports.readSlot.subscribe(async ({id, revision}) => {
    const visit = page.briefingVisit();
    try {
      const loaded = await readSlotEntry(id, revision);
      if (page.briefingOpen() && visit === page.briefingVisit()) { await page.start(loaded.patrol, loaded.station); page.toast('Loaded slot ' + id + '.'); }
    } catch (error) { await refreshSlots(error instanceof Error && error.message || 'Could not load the slot.'); }
  });
  function withPhotos(patrol: SavesPatrol) {
    return {...patrol, captain: patrolCaptain(patrol), photoArchive: patrol.photoArchive?.length ? patrol.photoArchive : page.library()};
  }
  async function portableCurrent() {
    const current = page.briefingPatrol();
    if (!current) return null;
    const patrol = withPhotos(current), station = page.started() ? page.station() : null;
    const {mission: label} = await patrolLabels(patrol);
    return {patrol, station, image: '', label};
  }

  // The transfer's notice and its replace question are an Elm view; these word them and act on
  // the answer.
  let transferNotice = '', transferQuestion = '', transferAsking = false;
  function showTransferPrompt() { ports.transferReading.send({notice: transferNotice, question: transferQuestion, asking: transferAsking}); }
  function showTransferNotice(message: string) { transferNotice = message; showTransferPrompt(); }
  ports.transferOrder.subscribe(kind => {
    if (kind === 'cancel') { cancelTransfer(); showTransferNotice('Import canceled.'); }
    else if (kind === 'apply') applyTransfer();
  });
  let pendingTransfer: {command: TransferCommand; data: PortablePatrol | Backup} | null = null, transferRequest = 0;
  function cancelTransfer() { pendingTransfer = null; transferAsking = false; showTransferPrompt(); }
  async function importSelection(file: File, command: TransferCommand, request: number) {
    const full = command.action === 'import-state';
    const data = await decodeFile(await file.text(), full ? 'state' : 'patrol', page.restore, page.validateStation, page.validateTransfer);
    if (request !== transferRequest || !page.briefingOpen()) return;
    const description = isBackup(data) ? '' : (await patrolLabels(data.patrol)).patrol;
    if (request !== transferRequest || !page.briefingOpen()) return;
    if (!full && !command.revision && !isBackup(data)) {
      await writeSlot(command.id, '', data.patrol, data.image, data.label, data.station);
      await refreshSlots();
      if (request === transferRequest && page.briefingOpen()) showTransferNotice(description + ' imported into slot ' + command.id + '.');
      return;
    }
    pendingTransfer = {command, data};
    const question = full ? 'Replace this game’s current patrol, six slots, settings, photos and service records with this backup?' :
      'Replace slot ' + command.id + ' with ' + description + '?';
    transferNotice = ''; transferQuestion = question; transferAsking = true; showTransferPrompt();
    // Cancel takes focus once the view has drawn the question, at the next frame.
    requestAnimationFrame(() => document.getElementById('cancel-transfer')?.focus());
  }
  async function applyTransfer() {
    if (!pendingTransfer) return;
    const {command, data} = pendingTransfer; cancelTransfer();
    try {
      if (command.action === 'import-state') {
        await page.settlePhotos();
        installingBackup = true;
        const token = 'import:' + crypto.randomUUID(); sessionStorage.setItem(transferTokenKey, token);
        await installBackup(localStorage, data as Backup, token);
        location.reload(); return;
      }
      const slot = data as PortablePatrol;
      await writeSlot(command.id, command.revision, slot.patrol, slot.image, slot.label, slot.station);
      await refreshSlots(); showTransferNotice('Imported into slot ' + command.id + '.');
    } catch (error) {
      if (installingBackup) try { sessionStorage.removeItem(transferTokenKey); } catch { /* Storage may be unavailable. */ }
      installingBackup = false; showTransferNotice(error instanceof Error ? error.message : String(error));
    }
  }
  ports.transferFile.subscribe(async command => {
    const request = ++transferRequest;
    cancelTransfer(); showTransferNotice('');
    try {
      if (command.action === 'import-slot' || command.action === 'import-state') {
        const input = page.transferInput(); input.value = ''; input.accept = command.action === 'import-state' ? '.qdstate.json,.json,application/json' : '.qdsave.json,.json,application/json';
        input.onchange = async () => {
          const file = input.files?.[0];
          if (!file) return;
          try { await importSelection(file, command, request); }
          catch (error) {
            if (request === transferRequest && page.briefingOpen())
              showTransferNotice(error instanceof Error ? error.message : String(error));
          }
        };
        input.click(); return;
      }
      const visit = page.briefingVisit();
      const currentTransfer = () => request === transferRequest && visit === page.briefingVisit() && page.briefingOpen();
      await page.settlePhotos();
      if (!currentTransfer()) return;
      if (command.action === 'export-state') {
        const current = await portableCurrent(), setup: Setup = {...command.setup, ...page.typedSetup()};
        const name = current ? patrolCaptain(current.patrol) : captainName(setup.captain) || setup.defaultCaptain;
        const slots = await Promise.all((await allSlotEntries()).map(unpackSlot)), storage = readStorage(localStorage);
        if (!currentTransfer()) return;
        downloadJson(transferFilename(name), stateDocument({slots, localStorage: storage, current, started: page.started(), setup}));
      } else {
        const entry = command.action === 'export-slot' ? await readSlotEntry(command.id, command.revision) : await portableCurrent();
        if (!entry || entry.patrol.status !== 'patrol') throw new Error('Choose an active patrol to export.');
        const {patrol, image, label, station} = entry;
        const mission = command.action === 'export-slot' ? (await patrolLabels(patrol)).mission : label;
        if (!currentTransfer()) return;
        downloadJson(transferFilename(patrolCaptain(patrol), mission), saveDocument({patrol, image, label, station}));
      }
      showTransferNotice('JSON file ready to save.');
    } catch (error) {
      if (request === transferRequest && page.briefingOpen()) showTransferNotice(error instanceof Error ? error.message : String(error));
    }
  });
  async function resumeImportedBackup() {
    let token;
    try { token = sessionStorage.getItem(transferTokenKey); } catch { return; }
    if (!token?.startsWith('import:')) return;
    try {
      const backup = await importedSession(token);
      if (!backup) { sessionStorage.removeItem(transferTokenKey); return; }
      const {setup, current, started} = backup;
      if (current) {
        // IndexedDB cloned the checked patrol across a reload. Restore it again
        // so the worker adopts this object and supplies its current readings.
        const patrol = await page.restore(JSON.stringify(current.patrol));
        if (!patrol) throw new Error('The imported patrol could not be restored.');
        if (started) await page.start(patrol, current.station);
        else page.keepSaved(patrol);
        page.openBriefing();
      }
      page.restoreSetup(setup);
      showTransferNotice('Game backup restored.');
      await importedSession(token, true); sessionStorage.removeItem(transferTokenKey);
    } catch (error) { showTransferNotice('Could not reopen the imported session. ' + (error instanceof Error ? error.message : String(error))); }
  }
  return {
    refreshSlots, resumeImportedBackup, showTransferNotice,
    // Whether a whole-game backup is being installed, during which the page must not save.
    installing: () => installingBackup,
    // The briefing closed: any question in flight is dropped, with its notice.
    briefingClosed() { transferRequest++; cancelTransfer(); showTransferNotice(''); },
  };
}
