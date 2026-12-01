---
description: "ESM source and emitted modules are distinct instances; route identity-sensitive test facades through the same public module as the built app."
datetime: 2026-11-30T19:30:56-05:00 # EST
tags: [typescript, esm, javascript, module-identity, generated-code, public-interface, testing, nix]
---

A direct TypeScript import can share a catalog with source stubs while loading
a separate instance from the compiled JavaScript module used in a Nix build.
Equal records then fail reference equality only in the built test suite.

Have identity-sensitive facades traverse the same public module as consumers.
Do not replace a strict identity assertion with a structural comparison: the
former proves that one canonical catalog supplies the shared object.

The survey-criteria assertion exposed this after source-focused checks passed.
The facade imported the TypeScript catalog; the built page imported its emitted
module. Routing the facade through the public missions module unifies both
paths. Keep the built full gate as well as source-focused checks.
