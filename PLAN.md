# PLAN

Completed work and QA evidence are in the [plan log](docs/PLAN_LOG.md).
Measured performance baselines are preapproved; keep correctness, validity and growth controls as acceptance gates (context: docs/plan_context/simulation-to-elm.md, "Standing baseline approval").
Elm owns the patrol engine and rule-derived page readings. Keep paired frontend geometry, settings and worker protocol contracts aligned (context: docs/plan_context/simulation-to-elm.md).

## Fast, deterministic checks (owner, 2026-11-29)



## Playtest fixes (owner feedback 2026-11-27)

- [x] Fix torpedo-follow camera save round trips, preserve legacy close-camera imports, reset transient follow targets across patrols, reject the previous entry/validator with three regressions and pass 994 Node tests plus all eight browser checks (context: docs/plan_context/simulation-to-elm.md, "Torpedo-follow station save round trips"; done 2026-12-01 06:47 EST; commit 6153c27).



## Elm migration

- [x] Retire the final five unused TypeScript rule exports, port wake/replay fixtures to canonical interfaces, retain beam boundaries and renderer comparisons, preserve the saved-world type, reject direct and aliased reintroductions, and pass 994 Node tests plus all eight browser checks (context: docs/plan_context/simulation-to-elm.md, "Final unused rule retirement and engine boundary audit"; done 2026-12-01 07:05 EST; commit 8f31b1e).

- [x] Check dynamic DOM controls and restored station/paper types, reject coerced names with regressions that fail on the old validators, and pass 990 Node tests plus all eight browser checks (context: docs/plan_context/simulation-to-elm.md, "Checked DOM and station restore boundaries"; done 2026-12-01 06:05 EST; commit 43ad539).

- [x] Preserve normalized constructor, restore and save callback types, validate real worker snapshots and legacy photo/settings defaults, reject an out-of-order null restore control, and pass 985 Node tests plus all eight browser checks (context: docs/plan_context/simulation-to-elm.md, "Normalized constructor and save callback types"; done 2026-12-01 05:56 EST; commit 6d3123e).

- [x] Extract strict panel orchestration and live page inputs, preserve 578,448 original messages and DOM/cache behavior across 2,472 contexts, retain 179 tests and 1,061 assertions while moving source checks, and pass 981 Node tests plus all eight browser checks (context: docs/plan_context/simulation-to-elm.md, "Typed panel orchestration"; done 2026-12-01 05:33 EST; commit bd818a8).

- [x] Derive TypeScript browser bindings from 51 Elm modules and 109 aliases, type 11 view builders against them, check compiled modules/ports independently, reject omission and direction controls, and pass 981 Node tests plus all eight browser checks (context: docs/plan_context/simulation-to-elm.md, "Elm-derived browser port bindings"; done 2026-12-01 05:07 EST; commit 13d3734).

- [x] Extract the strict TypeScript animation loop and settle replay pictures as distinct from live worlds; preserve 12 original frame traces, replace clock source checks with deterministic behavior checks, reject five broken controls, and pass 974 Node tests plus all eight browser checks (context: docs/plan_context/simulation-to-elm.md, "Typed animation loop and replay pictures"; done 2026-12-01 04:51 EST; commit fa3b625).



































- [ ] Finish the Elm migration’s numeric and deterministic-math work; the active patrol engine, restoration, actions and rule-derived readings are now Elm, with frontend geometry and protocol contracts retained (context: docs/plan_context/simulation-to-elm.md, "Final unused rule retirement and engine boundary audit").
	- [ ] Build the owner's number rules as types in both languages, for the partial operations (division, sqrt, acos, asin, log, powers) and stored world fields while +, - and * stay on Float (owner, 2026-11-28) (non-negative, unit-range and non-zero types with total operations, saturation to ±MAX and ±MIN, no negative zero, saves rejecting saturated values), piloted on one module, then the mirrored modules, with a check rejecting raw partial operations in simulation code, and multiplicative fades ending by an explicit threshold rather than by underflow reaching zero (context: docs/plan_context/numerics.md); taken up once the TypeScript is deleted, so the rules are written once rather than in both languages (agent's sequencing, 2026-11-28).
		- [ ] Once the number rules make NaN and negative zero impossible, remove the simulation's emulations of JavaScript's NaN and signed-zero handling (Sim.Math's notLess, isZero, max, min, abs, truthy and their uses), returning to Elm's operators (owner 2026-11-29: "remove our workarounds"; the fork's fixes cover none of them; context: docs/plan_context/numerics.md, "Pinning the fork's 0.19.4 beta").
	- [ ] The cutover (owner 2026-11-30 13:04 EST: "Let's do the cutover"; tests ported too), in five stages (context: docs/plan_context/simulation-to-elm.md, "The cutover"):
		- [x] Read rule-derived page facts from worker snapshots, covering extraction, weapons, ROV, operations, pressure, recon, objectives, tubes, lamps, weather, alerts, feeds, equipment, watch, crew, audio eligibility, transmissions, notices, reports, contacts and power (context: docs/plan_context/simulation-to-elm.md, "Final unused rule retirement and engine boundary audit"; done 2026-12-01 07:05 EST; commit 8f31b1e).
		- [x] Delete unused TypeScript simulation rules and their original comparisons, retire the engine/fallback mode and blanket dual-change rule, and retain paired frontend geometry, settings and protocol contracts plus the allowed page-order boundary (context: docs/plan_context/simulation-to-elm.md, "Final unused rule retirement and engine boundary audit"; done 2026-12-01 07:05 EST; commit 8f31b1e).
		- [ ] Deterministic math functions for the simulation, so every engine plays a seed identically: core_math_wasm assessment found correct browser-worker f64 batching but no game-sized single-CPU speedup and incomplete f64 transcendental coverage; revisit when kernels or a measured larger batch justify integration, retaining the own-functions fallback and numeric-type sequencing (owner, 2026-12-01) (context: docs/plan_context/core-math-wasm.md; docs/plan_context/numerics.md, "What math functions of our own would cost").
- [x] Migrate the final browser entry, command controller and Elm view setup to strict TypeScript, preserve original commands/messages through actual wiring, reject stale-state and omission controls, retain existing assertions and pass 991 Node tests plus all eight browser checks (context: docs/plan_context/simulation-to-elm.md, "Strict browser entry and station controllers"; done 2026-12-01 06:34 EST; commit 64ad920).


## Optional follow-ups, independent of the Elm migration


## New gameplay

- [ ] After the Elm cutover, not started (owner playtest 2026-11-30): the ROV routes around wrecks and boats when it returns to the sub on its own; in the playtest it stuck behind the wreck it had just photographed (context: docs/plan_context/rov-line.md).
- [ ] After the Elm cutover, not started (owner playtest 2026-11-30): simulate the ROV line's tension; past a limit the line parts and the ROV is lost, staying in the world and sinking to the bottom, gently tumbling with its line trailing, then the line settles to the bottom and nothing more is animated (context: docs/plan_context/rov-line.md).
- [ ] After the Elm cutover (owner, 2026-11-27 23:50 EST): aircraft spot a submerged hull from the air down to a depth somewhat below periscope depth, and nothing deeper; today they see only a surfaced boat (2 m or shallower) or a raised periscope within 400 m at 15 m or shallower (elm/Sim/AircraftFlight.elm `pursue`, typescript/aircraft-flight.ts), so the cutoff depth and how visibility, light and sea state shrink the range are to be chosen then.


## Future features

- [ ] Deferred, not near-term (owner, 2026-11-30): Roc + Joy research, followed possibly by yet another rewrite; evaluate determinism, speed, platform fit and migration cost before deciding (context: docs/plan_context/roc-joy.md).

- [ ] Once the cutover is complete, delete branch cutover-goldens and its worktree (owner 2026-11-30 16:02 EST): its recorded TypeScript answers depend on this Node's Math results, which the owner's core_math_wasm will change, and with the TypeScript gone they could only be re-recorded from Elm itself (context: docs/plan_context/simulation-to-elm.md, "The goldens stay on their branch").
- [ ] When the mechatron-prime agent provides a public-project cache GitHub-hosted runners can read (requested 2026-11-29 at the owner's ask; acknowledged: the fleet Attic is private and its publication is off pending a CPU-portability review), add it to the Pages workflow as a substituter, so deploys stop rebuilding what Mechatron built; its measured benefit is small: with the fork pinned (34847e5), a hosted run builds the compiler from source in about 70 s of a 9-minute run, and the audit at b3520eb found nixpkgs' 0.19.2 compiler and its whole closure on cache.nixos.org, fetched by GitHub; a separate compiler target was proposed and then withdrawn at mechatron-prime's ask until the fork is pinned, reviewed and needs one (context: docs/plan_context/numerics.md, "Pinning the fork's 0.19.4 beta" and "The compiler's cache audit").
- [ ] Future optimization (owner, 2026-11-29): the main browser check plays each mission for a fixed 2 s at 1x and 4 s at 20x, about 72 s; replace the fixed play with waits for an amount of patrol time once the higher-risk phase is over (context: docs/plan_context/simulation-to-elm.md, "The toast's timing, proved in milliseconds").

- [ ] Explore co-op patrols across devices, including shared crew roles and who hosts the mission.
