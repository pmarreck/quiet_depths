# PLAN

Completed work and QA evidence are in the [plan log](docs/PLAN_LOG.md).
Measured performance baselines are preapproved; keep correctness, validity and growth controls as acceptance gates (context: docs/plan_context/simulation-to-elm.md, "Standing baseline approval").
Elm owns the patrol engine and rule-derived page readings. Keep paired frontend geometry, settings and worker protocol contracts aligned (context: docs/plan_context/simulation-to-elm.md).


## Playtest fixes

- [ ] Keep OpenAI Sites publication on hold. GitHub Pages is authorized after the CoreMath build passes verification (owner 2026-12-02, context: docs/plan_context/december-2-playtest.md).
- [x] Let enemy escorts ram surfaced submarines, circle submerged fixes, and resupply their eight depth charges at Greybank Naval Base. Give each new player patrol eight torpedoes (owner 2026-12-04, done 2026-12-04 02:38 EST, commit 3b20004).
- [x] Add neutral tankers, sailboats, motorboats and occasional 50 mph speedboats, with less traffic in rough weather and during combat patrols. Sailboats carry directional running lights and all-round mast lights, and civilian strikes count against the patrol (owner 2026-12-04, done 2026-12-04 02:38 EST, commit 3b20004).
- [x] Reduce Firefox Chart hitches on cold tile boundaries with batched CoreMath depth sampling, batched Elm pixel shading and background preparation. In two 240-frame pans, gaps above 25 ms dropped from 19–33 to 13–15 (owner 2026-12-03, done 2026-12-04 00:39 EST, commit a3ceb5f).
- [x] Switch a powered dive from diesel to electric below 14 m and show a toast and log entry. Preserve emergency diesel recovery on ascent after a blackout (owner 2026-12-04, done 2026-12-04 00:39 EST, commit 975aff7).
- [x] Fix Firefox Chart stutter by retaining the terrain layer and drawing tactical marks over it. At 2× display scaling the 95th-percentile frame interval went from 34–50 ms to 17 ms for a running patrol and from 50 ms to 33 ms while panning in the multicore Firefox checks (owner 2026-12-03, done 2026-12-03 22:42 EST, commit 600102b).


## Elm migration

- [ ] Delete the separate owner-only OpenAI Sites publication when the Sites sidebar is available, then review the tracked `dist/` snapshot. GitHub Pages is the sole release channel (owner, 2026-12-02).



- [ ] Finish the Elm migration’s numeric and deterministic-math work; the active patrol engine, restoration, actions and rule-derived readings are now Elm, with frontend geometry and protocol contracts retained (context: docs/plan_context/simulation-to-elm.md, "Final unused rule retirement and engine boundary audit").
	- [ ] Build the owner's number rules as types in both languages, for the partial operations (division, sqrt, acos, asin, log, powers) and stored world fields while +, - and * stay on Float (owner, 2026-11-28) (non-negative, unit-range and non-zero types with total operations, saturation to ±MAX and ±MIN, no negative zero, saves rejecting saturated values), piloted on one module, then the mirrored modules, with a check rejecting raw partial operations in simulation code, and multiplicative fades ending by an explicit threshold rather than by underflow reaching zero (context: docs/plan_context/numerics.md); taken up once the TypeScript is deleted, so the rules are written once rather than in both languages (agent's sequencing, 2026-11-28).
		- [ ] Once the number rules make NaN and negative zero impossible, remove the simulation's emulations of JavaScript's NaN and signed-zero handling (Sim.Math's notLess, isZero, max, min, abs, truthy and their uses), returning to Elm's operators (owner 2026-11-29: "remove our workarounds"; the fork's fixes cover none of them; context: docs/plan_context/numerics.md, "Pinning the fork's 0.19.4 beta").
	- [ ] The cutover (owner 2026-11-30 13:04 EST: "Let's do the cutover"; tests ported too), in five stages (context: docs/plan_context/simulation-to-elm.md, "The cutover"):
		- [ ] Confirm packaged CoreMath startup and offline resume in Safari on Apple hardware. Linux WebKit passed (context: docs/plan_context/core-math-wasm.md).
		- [ ] Move authoritative float calculations into reusable Worth programs and qualify them with exact cross-runtime replays. Prioritize multi-point calculations and sequential stages that share intermediates. Keep headings floating point (owner, 2026-12-03, context: docs/plan_context/core-math-wasm.md).
			- [x] Qualify every packaged CPU trig path against CoreMath and finish the migration catalog with timings, replay and save results, and the Three.js rendering exception (owner, 2026-12-03, context: docs/plan_context/trig-port-catalog.md, done 2026-12-03 21:28 EST, commit 84f13c6).
			- [x] Fuse dive travel and propeller state in compiled Worth programs and verify the replay archive (context: docs/plan_context/core-math-wasm.md, done 2026-12-03 21:04 EST, commit 3592b92).
			- [x] Adopt CoreMath aaef564's ordered hull-wave reduction after the bit-exact pilot, replay comparison, and full gate. Send the measurements and packaging results to CoreMath (context: docs/plan_context/core-math-wasm.md, done 2026-12-03 20:10 EST, commit deb9305).
		- [x] Batch wake geometry and waterline sampling in f64 register lanes and compile the shared single-point wave height (context: docs/plan_context/core-math-wasm.md, done 2026-12-03 19:57 EST, commit 3c1e1b0).
		- [x] Qualify CoreMath db2109b3 and use paired wave-phase and forward-lever trig in the shared five-wave hull calculation (context: docs/plan_context/core-math-wasm.md, done 2026-12-03 17:53 EST, commit fa9cf05).



## New gameplay

- [ ] After the Elm cutover, not started (owner playtest 2026-11-30): the ROV routes around wrecks and boats when it returns to the sub on its own; in the playtest it stuck behind the wreck it had just photographed (context: docs/plan_context/rov-line.md).
- [ ] After the Elm cutover, not started (owner playtest 2026-11-30): simulate the ROV line's tension; past a limit the line parts and the ROV is lost, staying in the world and sinking to the bottom, gently tumbling with its line trailing, then the line settles to the bottom and nothing more is animated (context: docs/plan_context/rov-line.md).
- [ ] After the Elm cutover (owner, 2026-11-27 23:50 EST): aircraft spot a submerged hull from the air down to a depth somewhat below periscope depth, and nothing deeper; today they see only a surfaced boat (2 m or shallower) or a raised periscope within 400 m at 15 m or shallower (elm/Sim/AircraftFlight.elm `pursue`), so the cutoff depth and how visibility, light and sea state shrink the range are to be chosen then.

## Future features

- [ ] Deferred until requested: Roc + Joy research, followed possibly by yet another rewrite. Evaluate determinism, speed, platform fit and migration cost before deciding (context: docs/plan_context/roc-joy.md).

- [ ] When the mechatron-prime agent provides a public-project cache GitHub-hosted runners can read (requested 2026-11-29 at the owner's ask; acknowledged: the fleet Attic is private and its publication is off pending a CPU-portability review), add it to the Pages workflow as a substituter, so deploys stop rebuilding what Mechatron built; its measured benefit is small: with the fork pinned (34847e5), a hosted run builds the compiler from source in about 70 s of a 9-minute run, and the audit at b3520eb found nixpkgs' 0.19.2 compiler and its whole closure on cache.nixos.org, fetched by GitHub; a separate compiler target was proposed and then withdrawn at mechatron-prime's ask until the fork is pinned, reviewed and needs one (context: docs/plan_context/numerics.md, "Pinning the fork's 0.19.4 beta" and "The compiler's cache audit").
- [ ] Future optimization (owner, 2026-11-29): the main browser check plays each mission for a fixed 2 s at 1x and 4 s at 20x, about 72 s; replace the fixed play with waits for an amount of patrol time once the higher-risk phase is over (context: docs/plan_context/simulation-to-elm.md, "The toast's timing, proved in milliseconds").

- [ ] Explore co-op patrols across devices, including shared crew roles and who hosts the mission.
