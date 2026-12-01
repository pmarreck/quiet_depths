# PLAN

Completed work and QA evidence are in the [plan log](docs/PLAN_LOG.md).
Measured performance baselines are preapproved; keep correctness, validity and growth controls as acceptance gates (context: docs/plan_context/simulation-to-elm.md, "Standing baseline approval").
Elm owns the patrol engine and rule-derived page readings. Keep paired frontend geometry, settings and worker protocol contracts aligned (context: docs/plan_context/simulation-to-elm.md).


## Playtest fixes (owner feedback 2026-11-27)


## Elm migration

- [x] Retire the final five unused TypeScript rule exports, port wake/replay fixtures to canonical interfaces, retain beam boundaries and renderer comparisons, preserve the saved-world type, reject direct and aliased reintroductions, and pass 994 Node tests plus all eight browser checks (context: docs/plan_context/simulation-to-elm.md, "Final unused rule retirement and engine boundary audit"; done 2026-12-01 07:05 EST; commit 8f31b1e).



- [ ] Finish the Elm migration’s numeric and deterministic-math work; the active patrol engine, restoration, actions and rule-derived readings are now Elm, with frontend geometry and protocol contracts retained (context: docs/plan_context/simulation-to-elm.md, "Final unused rule retirement and engine boundary audit").
	- [ ] Build the owner's number rules as types in both languages, for the partial operations (division, sqrt, acos, asin, log, powers) and stored world fields while +, - and * stay on Float (owner, 2026-11-28) (non-negative, unit-range and non-zero types with total operations, saturation to ±MAX and ±MIN, no negative zero, saves rejecting saturated values), piloted on one module, then the mirrored modules, with a check rejecting raw partial operations in simulation code, and multiplicative fades ending by an explicit threshold rather than by underflow reaching zero (context: docs/plan_context/numerics.md); taken up once the TypeScript is deleted, so the rules are written once rather than in both languages (agent's sequencing, 2026-11-28).
		- [x] Require an opaque nonzero divisor in the geometry pilot, reject three invalid consumers with the real compiler, preserve 6,000 exact geometry answers and pass 994 Node tests plus all eight browser checks (context: docs/plan_context/numerics.md, "Nonzero divisors after rule retirement"; done 2026-12-01 07:50 EST; commit 043d18d).
		- [x] Add opaque square-root inputs, preserve 4,096 scatter answers and RNG states, reject five invalid compiler consumers and 22 raw-operation bypasses, and pass 994 Node tests plus all eight browser checks (context: docs/plan_context/numerics.md, "Checked square-root domains"; done 2026-12-01 08:05 EST; commit 42527b0).
		- [x] Reject saturated and subnormal save values before restore, autosave, slot and download effects, qualify 4,211 numeric cases and old-code regressions, and pass 1,002 Node tests plus all eight browser checks (context: docs/plan_context/numerics.md, "Saturated values at the save boundary"; done 2026-12-01 08:20 EST; commit 3eeb4bf).
		- [x] Check torpedo division/root domains, preserve 4,096 actual combat updates and 200,009 square results, reject seven invalid compiler consumers and 44 bypasses, and pass 1,002 Node tests plus all eight browser checks (context: docs/plan_context/numerics.md, "Torpedo movement partial operations"; done 2026-12-01 08:35 EST; commit 5ef2c84).
		- [ ] Once the number rules make NaN and negative zero impossible, remove the simulation's emulations of JavaScript's NaN and signed-zero handling (Sim.Math's notLess, isZero, max, min, abs, truthy and their uses), returning to Elm's operators (owner 2026-11-29: "remove our workarounds"; the fork's fixes cover none of them; context: docs/plan_context/numerics.md, "Pinning the fork's 0.19.4 beta").
	- [ ] The cutover (owner 2026-11-30 13:04 EST: "Let's do the cutover"; tests ported too), in five stages (context: docs/plan_context/simulation-to-elm.md, "The cutover"):
		- [x] Read rule-derived page facts from worker snapshots, covering extraction, weapons, ROV, operations, pressure, recon, objectives, tubes, lamps, weather, alerts, feeds, equipment, watch, crew, audio eligibility, transmissions, notices, reports, contacts and power (context: docs/plan_context/simulation-to-elm.md, "Final unused rule retirement and engine boundary audit"; done 2026-12-01 07:05 EST; commit 8f31b1e).
		- [x] Delete unused TypeScript simulation rules and their original comparisons, retire the engine/fallback mode and blanket dual-change rule, and retain paired frontend geometry, settings and protocol contracts plus the allowed page-order boundary (context: docs/plan_context/simulation-to-elm.md, "Final unused rule retirement and engine boundary audit"; done 2026-12-01 07:05 EST; commit 8f31b1e).
		- [ ] Deterministic math functions for the simulation, so every engine plays a seed identically: core_math_wasm assessment found correct browser-worker f64 batching but no game-sized single-CPU speedup and incomplete f64 transcendental coverage; published binary64 sin/cos/atan2 now match all 1,962 recon replay calls across two runtimes upstream; qualify and integrate the pinned 7c0424da package with the current worker while preserving historical math oracles; revisit when a qualified packaged kernel or measured larger batch justifies integration, retaining the own-functions fallback and numeric-type sequencing (owner, 2026-12-01) (context: docs/plan_context/core-math-wasm.md; docs/plan_context/numerics.md, "What math functions of our own would cost").

- [x] Did the enhanced core_math_wasm help? Answer: yes for determinism: shared binary64 trig now matches all 1,962 current recon replay calls between Node and Chromium, with a diverging native control; production integration is next, and no whole-game speedup is claimed (context: docs/plan_context/core-math-wasm.md, "Current-worker proof repeated here"; done 2026-12-01 09:01 EST).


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
