---
description: "Optimized Elm can rename record fields; instrument verified semantic boundaries and fail when the compiled shape changes."
datetime: 2026-11-30T17:12:47-05:00 # EST
tags: [elm, compiler, optimization, instrumentation, performance, testing, mfic]
---

The pinned Elm 0.19.4 compiler renames record fields in optimized output.
JavaScript instrumentation that assumes a source field such as ships still
has that name can fail even though the Elm program is correct. Field names
may also shift when the compiled program's module graph changes.

The extraction-reading probe instruments ship-lookup predicates and
List.length fold callbacks. It verifies that every compiled declaration and
insertion point occurs exactly once, counts only while the reading runs,
and fails if a compiler change makes the instrumentation unsupported.
A separate VM's quadratic lookup still produces correct readings but is
rejected by the growth check.

See tests/extraction-reading-probe.mjs and
tests/extraction-reading-growth.test.mjs. The measurement covers those
lookup and traversal steps, not decoding, all computation, or wall time.
