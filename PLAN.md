# PLAN

Completed work and QA evidence are in the [plan log](docs/PLAN_LOG.md).
Measured performance baselines are preapproved; keep correctness, validity and growth controls as acceptance gates (context: docs/plan_context/simulation-to-elm.md, "Standing baseline approval").
Elm now owns the patrol engine. Until page readings move into worker replies, changes to rules still called by the page must update both their TypeScript and Elm copies; presentation geometry stays paired (context: docs/plan_context/simulation-to-elm.md).

## Fast, deterministic checks (owner, 2026-11-29)



## Playtest fixes (owner feedback 2026-11-27)



## Elm migration

- [x] Check dynamic DOM controls and restored station/paper types, reject coerced names with regressions that fail on the old validators, and pass 990 Node tests plus all eight browser checks (context: docs/plan_context/simulation-to-elm.md, "Checked DOM and station restore boundaries"; done 2026-12-01 06:05 EST; commit 43ad539).

- [x] Preserve normalized constructor, restore and save callback types, validate real worker snapshots and legacy photo/settings defaults, reject an out-of-order null restore control, and pass 985 Node tests plus all eight browser checks (context: docs/plan_context/simulation-to-elm.md, "Normalized constructor and save callback types"; done 2026-12-01 05:56 EST; commit 6d3123e).

- [x] Extract strict panel orchestration and live page inputs, preserve 578,448 original messages and DOM/cache behavior across 2,472 contexts, retain 179 tests and 1,061 assertions while moving source checks, and pass 981 Node tests plus all eight browser checks (context: docs/plan_context/simulation-to-elm.md, "Typed panel orchestration"; done 2026-12-01 05:33 EST; commit bd818a8).

- [x] Derive TypeScript browser bindings from 51 Elm modules and 109 aliases, type 11 view builders against them, check compiled modules/ports independently, reject omission and direction controls, and pass 981 Node tests plus all eight browser checks (context: docs/plan_context/simulation-to-elm.md, "Elm-derived browser port bindings"; done 2026-12-01 05:07 EST; commit 13d3734).

- [x] Extract the strict TypeScript animation loop and settle replay pictures as distinct from live worlds; preserve 12 original frame traces, replace clock source checks with deterministic behavior checks, reject five broken controls, and pass 974 Node tests plus all eight browser checks (context: docs/plan_context/simulation-to-elm.md, "Typed animation loop and replay pictures"; done 2026-12-01 04:51 EST; commit fa3b625).

- [x] Extract strict TypeScript builders for station tools, sonar, mobile helm/vitals and ROV displays; preserve 11,280 original readings across patrol, equipment and ROV states, retain command/view assertions, and pass 974 Node tests plus all eight browser checks (context: docs/plan_context/simulation-to-elm.md, "Station tools and mobile readings in strict TypeScript"; done 2026-12-01 04:35 EST; commit 8ca2184).

- [x] Extract view headers, hints, ship clock and watch-strip readings into strict TypeScript; preserve 2,760 original outputs, retain view structure assertions, and pass 974 Node tests plus all eight browser checks (context: docs/plan_context/simulation-to-elm.md, "View headers, hints and watch readings in strict TypeScript"; done 2026-12-01 04:24 EST; commit a66096a).

- [x] Read chart selection and finite affiliation labels from worker snapshots, retire unused observation bias, replace quadratic membership with sets, preserve 189 worlds and original chart/label/bias answers plus saved types, accept four preapproved bounds, and pass 974 Node tests plus all eight browser checks (context: docs/plan_context/simulation-to-elm.md, "Chart selection and contact affiliations from the worker"; done 2026-12-01 04:07 EST; commit 8ba4b93).

- [x] Read patrol reports, credited sinkings and fleet survivors from worker snapshots; preserve 900 independent worlds, 3,540 reports, 15 errors, 973 fleet answers, persistence and saved types, accept three preapproved linear baselines, and pass 961 Node tests plus all eight browser checks (context: docs/plan_context/simulation-to-elm.md, "Patrol reports and sinking credits from the worker"; done 2026-12-01 03:31 EST; commit 74d2989).

- [x] Read patrol notice facts from worker snapshots; preserve 2,946 independent context answers, held report expiry, notice types and behavior assertions, accept three preapproved linear baselines, and pass 950 Node tests plus all eight browser checks (context: docs/plan_context/simulation-to-elm.md, "Patrol notice facts from the worker"; done 2026-12-01 02:58 EST; commit bb612e5).






























- [ ] Move the simulation to Elm leaf-first, each module proven against the TypeScript by differential tests, then switch the game loop and saves (context: docs/plan_context/simulation-to-elm.md). Ported: exact arithmetic, equipment, watch warnings, debrief, seabed rest, torpedo tubes, hull design, acoustics, foundering, torpedo watch, difficulty, sonar transmitters, recon photos, convoy tracking, wreck survey, periscope, power plant, rescue operation, carrier rules, surface motion, patrol calendar, coast, ROV flight, contact readings, patrol search, surface wake, mechanics, seafloor, combat geometry, vehicle status, pressure, suspicion, environment, signal lamp, patrol reports, track estimates, hull contacts, systems, replay events, fleet action, mess watch, mission objectives, hostile tracks, cold watch, early end, air support, torpedo runs, combat, orbital reconnaissance, contact reports, convoy and allied lamp watch, rescues and surveys, missions (85.2% of simulation code lines at 8dc0920).
	- [ ] Build the owner's number rules as types in both languages, for the partial operations (division, sqrt, acos, asin, log, powers) and stored world fields while +, - and * stay on Float (owner, 2026-11-28) (non-negative, unit-range and non-zero types with total operations, saturation to ±MAX and ±MIN, no negative zero, saves rejecting saturated values), piloted on one module, then the mirrored modules, with a check rejecting raw partial operations in simulation code, and multiplicative fades ending by an explicit threshold rather than by underflow reaching zero (context: docs/plan_context/numerics.md); taken up once the TypeScript is deleted, so the rules are written once rather than in both languages (agent's sequencing, 2026-11-28).
		- [ ] Once the number rules make NaN and negative zero impossible, remove the simulation's emulations of JavaScript's NaN and signed-zero handling (Sim.Math's notLess, isZero, max, min, abs, truthy and their uses), returning to Elm's operators (owner 2026-11-29: "remove our workarounds"; the fork's fixes cover none of them; context: docs/plan_context/numerics.md, "Pinning the fork's 0.19.4 beta").
	- [ ] The cutover (owner 2026-11-30 13:04 EST: "Let's do the cutover"; tests ported too), in five stages (context: docs/plan_context/simulation-to-elm.md, "The cutover"):
		- [ ] Page readings from the worker: remove the page's calls into simulation rules; extraction, weapon, ROV launch/status, operation, pressure, reconnaissance, mission-objective, bow-tube, lamp, periscope-wash, weather, disciplinary, repair-alert, camera-feed, offline-station, equipment-condition, detection/watch, crew-alert, audio-eligibility, sonar-transmission, patrol-notice, patrol-report, chart/contact and power-plant readings now use worker snapshots, checked against captured TypeScript answers (context: docs/plan_context/simulation-to-elm.md, "Extraction readings from the worker").
		- [ ] Finish deleting unused TypeScript rules and their original comparison tests as page readings move; the patrol engine and adapter fallback are removed. Delete the rest of the TypeScript simulation, the adapter's TypeScript mode and the dual-change rule; the owner's playtest recording joins the corpus first if they kept one.
		- [ ] Deterministic math functions for the simulation, so every engine plays a seed identically: core_math_wasm assessment found correct browser-worker f64 batching but no game-sized single-CPU speedup and incomplete f64 transcendental coverage; revisit when kernels or a measured larger batch justify integration, retaining the own-functions fallback and numeric-type sequencing (owner, 2026-12-01) (context: docs/plan_context/core-math-wasm.md; docs/plan_context/numerics.md, "What math functions of our own would cost").
- [ ] Migrate app.js, the last first-party browser script, to strict TypeScript as its UI moves to Elm; its replay frames must then satisfy the scene's World parameter, which today they meet only at run time (context: docs/plan_context/simulation-to-elm.md, "app.js to strict TypeScript, in stages").
	- [ ] Finish the strict entry and separate startup/actions into modules; DOM boundaries and constructor/save callbacks are now checked and typed. panel orchestration, gun/torpedo selection, animation and replay pictures are now strict TypeScript. View, station-tool, sonar, mobile and ROV builders are now strict TypeScript. The prerequisite scopeWashed, stationLamp, copyPercent, environmentAt and objectiveState readings now arrive in worker replies; continue their page assembly under answer A.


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
