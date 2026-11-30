---
description: "Structured clone and JSON preserve data but lose WeakMap metadata and worker ownership; restore runtime adoption before using the copied record."
datetime: 2026-11-30T17:56:03-05:00 # EST
tags: [web-workers, indexeddb, structured-clone, weakmap, identity, saves, replays]
---

Worker readings live outside patrol data in a WeakMap keyed by object identity.
IndexedDB, JSON and structuredClone produce new objects. A checked save can
therefore retain all its fields while losing both its readings and the
adapter's record of which worker owns it.

Reopen a persisted patrol through the normal worker restore path before
handing it to page readers or continuing play. Revalidating before storage
does not establish the identity of the object retrieved after a reload.
Keep the stored session and its token when restoration fails.

The whole-game backup round trip exposed this during the ROV reading
cutover. tests/imported-session.test.mjs exercises cloned storage through
the real page-saves path and both worker transports, then steps each
reopened patrol. Four cases fail without rehydration and pass with it.

When moving more readings into the worker, audit rendering and replay
snapshots too. A deliberately partial picture needs an explicit way to
carry its readings; ordinary object copying does not carry a WeakMap entry.
