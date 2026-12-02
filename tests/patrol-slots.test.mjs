import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readSlotEntry, writeSlot} from '../src/patrol-slots.js';

function database(entry) {
  const writes = [];
  return {
    writes,
    open() {
      const request = {result:{
        close() {},
        transaction() {
          let aborted = false;
          const transaction = {
            abort() {
              aborted = true;
              queueMicrotask(() => transaction.onabort());
            },
            objectStore() {
              return {
                get() {
                  const reading = {result:entry};
                  queueMicrotask(() => {
                    reading.onsuccess();
                    if (!aborted) transaction.oncomplete();
                  });
                  return reading;
                },
                put(record) { writes.push(record); },
              };
            },
          };
          return transaction;
        },
      }};
      queueMicrotask(() => request.onsuccess());
      return request;
    },
  };
}

test('slot writes preserve the current record when the reviewed revision differs', async t => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'indexedDB');
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'indexedDB', original);
    else Reflect.deleteProperty(globalThis, 'indexedDB');
  });
  const use = value => Object.defineProperty(globalThis, 'indexedDB', {value, configurable:true});
  const active = {status:'patrol'};
  for (const revision of ['changed', 17]) {
    const storage = database({id:1, revision});
    use(storage);
    await assert.rejects(writeSlot(1, '', active, '', 'Patrol'), /Review it before saving/);
    await assert.rejects(readSlotEntry(1, ''), /Select it again/);
    assert.deepEqual(storage.writes, []);
  }
  const storage = database(undefined);
  use(storage);
  await writeSlot(1, '', active, '', 'Patrol');
  assert.equal(storage.writes.length, 1);
  const [record] = storage.writes;
  assert.equal(record.version, 1);
  assert.deepEqual(JSON.parse(record.snapshot), active);
});
