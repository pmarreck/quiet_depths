# PLAN

Completed work and QA evidence are in the [plan log](docs/PLAN_LOG.md).
Measured performance baselines are preapproved; keep correctness, validity and growth controls as acceptance gates (context: docs/plan_context/simulation-to-elm.md, "Standing baseline approval").
Elm now owns the patrol engine. Until page readings move into worker replies, changes to rules still called by the page must update both their TypeScript and Elm copies; presentation geometry stays paired (context: docs/plan_context/simulation-to-elm.md).

## Fast, deterministic checks (owner, 2026-11-29)

- [x] Accept the two extraction-reading anchors after your answer "Approve both baselines"; fresh ship and photograph runs pass their declared and historical bounds (context: docs/plan_context/simulation-to-elm.md, "Extraction reading growth"; done 2026-11-30 18:06 EST).
- [x] Approve the firing-bearing performance anchor? Answer: Approved, with standing preapproval for all measured baselines; the exact anchor is accepted and a fresh run passes declared and historical bounds (context: docs/plan_context/simulation-to-elm.md, "Weapon readings from the worker"; done 2026-11-30 19:32 EST; commit 400bf30).


## Playtest fixes (owner feedback 2026-11-27)



## Elm migration

- [x] Read lamp selection, Morse flashes, copy progress, range, hails and pin associations from worker snapshots; retire TypeScript convoy/signal engines, qualify both linear axes, accept their preapproved baselines, and pass 842 Node tests plus all eight browser checks (context: docs/plan_context/simulation-to-elm.md, "Lamp readings from the worker"; done 2026-11-30 20:14 EST; commit 5d897ad).

- [x] Read bow-tube ammunition and readiness from worker snapshots; retire unused TypeScript tube helpers, preserve firing and legacy-save assertions, and pass 840 Node tests plus all eight browser checks (context: docs/plan_context/simulation-to-elm.md, "Bow-tube readings from the worker"; done 2026-11-30 19:49 EST; commit bed2005).

- [x] Read mission-objective text and progress from worker snapshots; retire the TypeScript survey engine, preserve public catalog identity and existing gameplay assertions, and pass 836 Node tests plus all eight browser checks (context: docs/plan_context/simulation-to-elm.md, "Objective panel readings from the worker"; done 2026-11-30 19:38 EST; commit 400bf30).

- [x] Read pressure and reconnaissance status and footprint from worker snapshots; retire their TypeScript engines, preserve all gameplay assertions, and pass 832 Node tests plus all eight browser checks (context: docs/plan_context/simulation-to-elm.md, "Pressure and reconnaissance readings from the worker"; done 2026-11-30 19:20 EST; commit 3e4f3ff).

- [x] Retire the four unused photo, tracking, rescue and mission-objective TypeScript modules; keep custom-criterion behavior tests on Elm, reject incomplete records, and pass 828 Node tests plus all eight browser checks (context: docs/plan_context/simulation-to-elm.md, "Retiring objective rule leaves"; done 2026-11-30 18:52 EST; commit 4318005).

- [x] Read operation markers, station keeping and rescue criteria from worker snapshots; retire the TypeScript mission/operation engines, preserve soundings geometry parity, and pass 830 Node tests plus all eight browser checks (context: docs/plan_context/simulation-to-elm.md, "Operation readings from the worker"; done 2026-11-30 18:34 EST; commit 7f3fac5).

- [x] Retire six TypeScript modules outside the page runtime import graph, preserve their type contracts, and validate all mutation campaign test targets; full ./test passes 831 Node tests and all eight browser checks (context: docs/plan_context/simulation-to-elm.md, "Retiring rules outside the page import closure"; done 2026-11-30 18:11 EST; commit e93374c).

- [x] Move ROV launch eligibility into worker readings, retire the unused TypeScript boat and drone engine, and restore imported sessions through the worker; four backup regressions fail before the fix and pass after it, and full ./test passes 843 Node tests plus all eight browser checks (context: docs/plan_context/simulation-to-elm.md, "ROV launch readings from the worker"; done 2026-11-30 17:55 EST; commit 33dff05).


- [ ] Move the simulation to Elm leaf-first, each module proven against the TypeScript by differential tests, then switch the game loop and saves (context: docs/plan_context/simulation-to-elm.md). Ported: exact arithmetic, equipment, watch warnings, debrief, seabed rest, torpedo tubes, hull design, acoustics, foundering, torpedo watch, difficulty, sonar transmitters, recon photos, convoy tracking, wreck survey, periscope, power plant, rescue operation, carrier rules, surface motion, patrol calendar, coast, ROV flight, contact readings, patrol search, surface wake, mechanics, seafloor, combat geometry, vehicle status, pressure, suspicion, environment, signal lamp, patrol reports, track estimates, hull contacts, systems, replay events, fleet action, mess watch, mission objectives, hostile tracks, cold watch, early end, air support, torpedo runs, combat, orbital reconnaissance, contact reports, convoy and allied lamp watch, rescues and surveys, missions (85.2% of simulation code lines at 8dc0920).
	- [ ] Build the owner's number rules as types in both languages, for the partial operations (division, sqrt, acos, asin, log, powers) and stored world fields while +, - and * stay on Float (owner, 2026-11-28) (non-negative, unit-range and non-zero types with total operations, saturation to ±MAX and ±MIN, no negative zero, saves rejecting saturated values), piloted on one module, then the mirrored modules, with a check rejecting raw partial operations in simulation code, and multiplicative fades ending by an explicit threshold rather than by underflow reaching zero (context: docs/plan_context/numerics.md); taken up once the TypeScript is deleted, so the rules are written once rather than in both languages (agent's sequencing, 2026-11-28).
		- [ ] Once the number rules make NaN and negative zero impossible, remove the simulation's emulations of JavaScript's NaN and signed-zero handling (Sim.Math's notLess, isZero, max, min, abs, truthy and their uses), returning to Elm's operators (owner 2026-11-29: "remove our workarounds"; the fork's fixes cover none of them; context: docs/plan_context/numerics.md, "Pinning the fork's 0.19.4 beta").
	- [ ] The cutover (owner 2026-11-30 13:04 EST: "Let's do the cutover"; tests ported too), in five stages (context: docs/plan_context/simulation-to-elm.md, "The cutover"):
		- [ ] Page readings from the worker: remove the page's calls into simulation rules; extraction, weapon, ROV launch, operation, pressure, reconnaissance, mission-objective, bow-tube, lamp and periscope-wash readings now use worker snapshots, checked against captured TypeScript answers (context: docs/plan_context/simulation-to-elm.md, "Extraction readings from the worker").
		- [ ] Finish deleting unused TypeScript rules and their original comparison tests as page readings move; the patrol engine and adapter fallback are removed. Delete the rest of the TypeScript simulation, the adapter's TypeScript mode and the dual-change rule; the owner's playtest recording joins the corpus first if they kept one.
		- [ ] Deterministic math functions for the simulation, so every engine plays a seed identically: the owner will build core_math_wasm (CORE-MATH compiled to WebAssembly, perhaps with matrix operations and a deterministic random generator) as a separate project (owner 2026-11-30 13:04 EST); this waits on it, with functions of our own built from + - * / and sqrt as the fallback (context: docs/plan_context/numerics.md, "What math functions of our own would cost").
- [ ] Migrate app.js, the last first-party browser script, to strict TypeScript as its UI moves to Elm; its replay frames must then satisfy the scene's World parameter, which today they meet only at run time (context: docs/plan_context/simulation-to-elm.md, "app.js to strict TypeScript, in stages").
	- [ ] The rest of updateUI's readings (view header and hints, station and watch strips, gun, torpedo and periscope tools, chart tools, boat actions), then the frame loop, leaving a small typed entry module; settle the replay frames' World shape. Unblocked by answer A: move scopeWashed, stationLamp, copyPercent, environmentAt and objectiveState readings into worker replies before moving their page assembly.


## Optional follow-ups, independent of the Elm migration


## New gameplay

- [ ] After the Elm cutover, not started (owner playtest 2026-11-30): the ROV routes around wrecks and boats when it returns to the sub on its own; in the playtest it stuck behind the wreck it had just photographed (context: docs/plan_context/rov-line.md).
- [ ] After the Elm cutover, not started (owner playtest 2026-11-30): simulate the ROV line's tension; past a limit the line parts and the ROV is lost, staying in the world and sinking to the bottom, gently tumbling with its line trailing, then the line settles to the bottom and nothing more is animated (context: docs/plan_context/rov-line.md).
- [ ] After the Elm cutover (owner, 2026-11-27 23:50 EST): aircraft spot a submerged hull from the air down to a depth somewhat below periscope depth, and nothing deeper; today they see only a surfaced boat (2 m or shallower) or a raised periscope within 400 m at 15 m or shallower (elm/Sim/AircraftFlight.elm `pursue`, typescript/aircraft-flight.ts), so the cutoff depth and how visibility, light and sea state shrink the range are to be chosen then.


## Future features

- [ ] Once the cutover is complete, delete branch cutover-goldens and its worktree (owner 2026-11-30 16:02 EST): its recorded TypeScript answers depend on this Node's Math results, which the owner's core_math_wasm will change, and with the TypeScript gone they could only be re-recorded from Elm itself (context: docs/plan_context/simulation-to-elm.md, "The goldens stay on their branch").
- [ ] When the mechatron-prime agent provides a public-project cache GitHub-hosted runners can read (requested 2026-11-29 at the owner's ask; acknowledged: the fleet Attic is private and its publication is off pending a CPU-portability review), add it to the Pages workflow as a substituter, so deploys stop rebuilding what Mechatron built; its measured benefit is small: with the fork pinned (34847e5), a hosted run builds the compiler from source in about 70 s of a 9-minute run, and the audit at b3520eb found nixpkgs' 0.19.2 compiler and its whole closure on cache.nixos.org, fetched by GitHub; a separate compiler target was proposed and then withdrawn at mechatron-prime's ask until the fork is pinned, reviewed and needs one (context: docs/plan_context/numerics.md, "Pinning the fork's 0.19.4 beta" and "The compiler's cache audit").
- [ ] Future optimization (owner, 2026-11-29): the main browser check plays each mission for a fixed 2 s at 1x and 4 s at 20x, about 72 s; replace the fixed play with waits for an amount of patrol time once the higher-risk phase is over (context: docs/plan_context/simulation-to-elm.md, "The toast's timing, proved in milliseconds").

- [ ] Explore co-op patrols across devices, including shared crew roles and who hosts the mission.
