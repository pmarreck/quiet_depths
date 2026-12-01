# PLAN

Completed work and QA evidence are in the [plan log](docs/PLAN_LOG.md).
Measured performance baselines are preapproved; keep correctness, validity and growth controls as acceptance gates (context: docs/plan_context/simulation-to-elm.md, "Standing baseline approval").
Elm now owns the patrol engine. Until page readings move into worker replies, changes to rules still called by the page must update both their TypeScript and Elm copies; presentation geometry stays paired (context: docs/plan_context/simulation-to-elm.md).

## Fast, deterministic checks (owner, 2026-11-29)



## Playtest fixes (owner feedback 2026-11-27)



## Elm migration

- [x] Read hush, sleep clearance and audio clock bands from worker snapshots; preserve independent world/scalar answers and audio APIs, accept the preapproved constant-work baseline and pass 933 Node tests plus all eight browser checks (context: docs/plan_context/simulation-to-elm.md, "Audio eligibility and clock bands from the worker"; done 2026-12-01 02:05 EST; commit 0814c3a).

- [x] Read crew alert eligibility from worker snapshots with one shared scan; preserve independent trigger/world/launch/opponent answers, audio assertions and saved types, accept four preapproved linear baselines, and pass 925 Node tests plus all eight browser checks (context: docs/plan_context/simulation-to-elm.md, "Crew alert eligibility from the worker"; done 2026-12-01 01:24 EST; commit 50d8535).

- [x] Read detection labels and incoming torpedo fixes from worker snapshots; preserve the independent answer corpus, held replies, stale-fix and type contracts, accept both preapproved linear baselines, and pass 911 Node tests plus all eight browser checks (context: docs/plan_context/simulation-to-elm.md, "Detection and torpedo watch readings from the worker"; done 2026-12-01 00:54 EST; commit 1edba37).

- [x] Read equipment outputs, repair-limit captions and optical availability from worker snapshots; preserve 68 independent worlds, held repairs, render assertions and type contracts, and pass 903 Node tests plus all eight browser checks (context: docs/plan_context/simulation-to-elm.md, "Equipment condition readings from the worker"; done 2026-12-01 00:40 EST; commit 2f291a6).

- [x] Read offline-station explanations from worker snapshots; preserve 6,648 independent message/context answers, rebound keys, touch/keyboard markup, repair transitions and type contracts, and pass 899 Node tests plus all eight browser checks (context: docs/plan_context/simulation-to-elm.md, "Offline station explanations from the worker"; done 2026-12-01 00:12 EST; commit f8505b6).

- [x] Read camera-feed eligibility from worker snapshots; preserve 93 independent combinations, six narrow boundary/default checks, held mast orders, pointer and rule assertions and type contracts, and pass 894 Node tests plus all eight browser checks (context: docs/plan_context/simulation-to-elm.md, "Camera feed eligibility from the worker"; done 2026-11-30 23:49 EST; commit ce819b7).

- [x] Read power-source status and available speed from worker snapshots; preserve 570 independent numeric/text answers, held routing/silent orders, resource formatting and type contracts, and pass 888 Node tests plus all eight browser checks (context: docs/plan_context/simulation-to-elm.md, "Power-source status and available speed from the worker"; done 2026-11-30 23:35 EST; commit e1f4c4e).

- [x] Retire the inactive TypeScript fleet engine; retain captured layout, transition, classification and validation answers, preserve battle types and behavior assertions, pass 883 Node tests plus all eight browser checks, and reject every non-equivalent fleet mutant (context: docs/plan_context/simulation-to-elm.md, "Retiring the inactive fleet engine"; done 2026-11-30 23:24 EST; commit ad217d5).

- [x] Read serious repair alerts from worker snapshots; preserve 988 independent answers, repair-boundary behavior, audio synthesis and type contracts, and pass 883 Node tests plus all eight browser checks (context: docs/plan_context/simulation-to-elm.md, "Repair alerts from the worker"; done 2026-11-30 23:01 EST; commit 5ea5799).

- [x] Retire inactive TypeScript sound, clue and torpedo mutation/validation helpers; preserve explicit saved types, live-query and geometry comparisons and gameplay assertions, and pass 878 Node tests plus all eight browser checks (context: docs/plan_context/simulation-to-elm.md, "Retiring inactive sound, clue and torpedo mutations"; done 2026-11-30 22:52 EST; commit 15eebf3).



















- [ ] Move the simulation to Elm leaf-first, each module proven against the TypeScript by differential tests, then switch the game loop and saves (context: docs/plan_context/simulation-to-elm.md). Ported: exact arithmetic, equipment, watch warnings, debrief, seabed rest, torpedo tubes, hull design, acoustics, foundering, torpedo watch, difficulty, sonar transmitters, recon photos, convoy tracking, wreck survey, periscope, power plant, rescue operation, carrier rules, surface motion, patrol calendar, coast, ROV flight, contact readings, patrol search, surface wake, mechanics, seafloor, combat geometry, vehicle status, pressure, suspicion, environment, signal lamp, patrol reports, track estimates, hull contacts, systems, replay events, fleet action, mess watch, mission objectives, hostile tracks, cold watch, early end, air support, torpedo runs, combat, orbital reconnaissance, contact reports, convoy and allied lamp watch, rescues and surveys, missions (85.2% of simulation code lines at 8dc0920).
	- [ ] Build the owner's number rules as types in both languages, for the partial operations (division, sqrt, acos, asin, log, powers) and stored world fields while +, - and * stay on Float (owner, 2026-11-28) (non-negative, unit-range and non-zero types with total operations, saturation to ±MAX and ±MIN, no negative zero, saves rejecting saturated values), piloted on one module, then the mirrored modules, with a check rejecting raw partial operations in simulation code, and multiplicative fades ending by an explicit threshold rather than by underflow reaching zero (context: docs/plan_context/numerics.md); taken up once the TypeScript is deleted, so the rules are written once rather than in both languages (agent's sequencing, 2026-11-28).
		- [ ] Once the number rules make NaN and negative zero impossible, remove the simulation's emulations of JavaScript's NaN and signed-zero handling (Sim.Math's notLess, isZero, max, min, abs, truthy and their uses), returning to Elm's operators (owner 2026-11-29: "remove our workarounds"; the fork's fixes cover none of them; context: docs/plan_context/numerics.md, "Pinning the fork's 0.19.4 beta").
	- [ ] The cutover (owner 2026-11-30 13:04 EST: "Let's do the cutover"; tests ported too), in five stages (context: docs/plan_context/simulation-to-elm.md, "The cutover"):
		- [ ] Page readings from the worker: remove the page's calls into simulation rules; extraction, weapon, ROV launch/status, operation, pressure, reconnaissance, mission-objective, bow-tube, lamp, periscope-wash, weather, disciplinary, repair-alert, camera-feed, offline-station, equipment-condition, detection/watch, crew-alert, audio-eligibility and power-plant readings now use worker snapshots, checked against captured TypeScript answers (context: docs/plan_context/simulation-to-elm.md, "Extraction readings from the worker").
		- [ ] Finish deleting unused TypeScript rules and their original comparison tests as page readings move; the patrol engine and adapter fallback are removed. Delete the rest of the TypeScript simulation, the adapter's TypeScript mode and the dual-change rule; the owner's playtest recording joins the corpus first if they kept one.
		- [ ] Deterministic math functions for the simulation, so every engine plays a seed identically: assess the owner's now-available core_math_wasm, qualify binary64 coverage and game-sized batching before integration (owner, 2026-12-01); keep the own-functions fallback and numeric-type sequencing documented (context: docs/plan_context/core-math-wasm.md; docs/plan_context/numerics.md, "What math functions of our own would cost").
- [ ] Migrate app.js, the last first-party browser script, to strict TypeScript as its UI moves to Elm; its replay frames must then satisfy the scene's World parameter, which today they meet only at run time (context: docs/plan_context/simulation-to-elm.md, "app.js to strict TypeScript, in stages").
	- [ ] The rest of updateUI's readings (view header and hints, station and watch strips, gun, torpedo and periscope tools, chart tools, boat actions), then the frame loop, leaving a small typed entry module; settle the replay frames' World shape. The prerequisite scopeWashed, stationLamp, copyPercent, environmentAt and objectiveState readings now arrive in worker replies; continue their page assembly under answer A.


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
