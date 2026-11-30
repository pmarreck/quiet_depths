# PLAN

Completed work and QA evidence are in the [plan log](docs/PLAN_LOG.md).
Elm now owns the patrol engine. Until page readings move into worker replies, changes to rules still called by the page must update both their TypeScript and Elm copies; presentation geometry stays paired (context: docs/plan_context/simulation-to-elm.md).

## Fast, deterministic checks (owner, 2026-11-29)

- [x] Qualify linear extraction-reading work over independent ship and photograph axes; the deterministic tests and quadratic control pass, and full ./test passes 842 Node tests and all eight browser checks (context: docs/plan_context/simulation-to-elm.md, "Extraction reading growth"; done 2026-11-30 17:12 EST).
- [ ] Owner decision: approve the two initial extraction-reading performance anchors, or leave their histories unbaselined; measurements and control are ready, and approval was requested while independent work continues (context: docs/plan_context/simulation-to-elm.md, "Extraction reading growth").


## Playtest fixes (owner feedback 2026-11-27)

- [x] Stopping a play recording leaves the worker running, including a recorded call already in flight; four regressions fail before the fix and pass afterward, and an active recorder still rejects unsolicited reports (context: docs/plan_context/simulation-to-elm.md, "Extraction readings from the worker"; done 2026-11-30 16:52 EST).


## Elm migration

- [x] Move ROV launch eligibility into worker readings, retire the unused TypeScript boat and drone engine, and restore imported sessions through the worker; four backup regressions fail before the fix and pass after it, and full ./test passes 843 Node tests plus all eight browser checks (context: docs/plan_context/simulation-to-elm.md, "ROV launch readings from the worker"; done 2026-11-30 17:55 EST; commit 33dff05).

- [x] Read weapon bearings and tuning from the worker; retire the unused TypeScript combat and torpedo engines, preserve charge geometry parity, and pass 841 Node tests plus all eight browser checks (context: docs/plan_context/simulation-to-elm.md, "Weapon readings from the worker"; done 2026-11-30 17:37 EST).

- [ ] Move the simulation to Elm leaf-first, each module proven against the TypeScript by differential tests, then switch the game loop and saves (context: docs/plan_context/simulation-to-elm.md). Ported: exact arithmetic, equipment, watch warnings, debrief, seabed rest, torpedo tubes, hull design, acoustics, foundering, torpedo watch, difficulty, sonar transmitters, recon photos, convoy tracking, wreck survey, periscope, power plant, rescue operation, carrier rules, surface motion, patrol calendar, coast, ROV flight, contact readings, patrol search, surface wake, mechanics, seafloor, combat geometry, vehicle status, pressure, suspicion, environment, signal lamp, patrol reports, track estimates, hull contacts, systems, replay events, fleet action, mess watch, mission objectives, hostile tracks, cold watch, early end, air support, torpedo runs, combat, orbital reconnaissance, contact reports, convoy and allied lamp watch, rescues and surveys, missions (85.2% of simulation code lines at 8dc0920).
	- [ ] Build the owner's number rules as types in both languages, for the partial operations (division, sqrt, acos, asin, log, powers) and stored world fields while +, - and * stay on Float (owner, 2026-11-28) (non-negative, unit-range and non-zero types with total operations, saturation to ±MAX and ±MIN, no negative zero, saves rejecting saturated values), piloted on one module, then the mirrored modules, with a check rejecting raw partial operations in simulation code, and multiplicative fades ending by an explicit threshold rather than by underflow reaching zero (context: docs/plan_context/numerics.md); taken up once the TypeScript is deleted, so the rules are written once rather than in both languages (agent's sequencing, 2026-11-28).
		- [ ] Once the number rules make NaN and negative zero impossible, remove the simulation's emulations of JavaScript's NaN and signed-zero handling (Sim.Math's notLess, isZero, max, min, abs, truthy and their uses), returning to Elm's operators (owner 2026-11-29: "remove our workarounds"; the fork's fixes cover none of them; context: docs/plan_context/numerics.md, "Pinning the fork's 0.19.4 beta").
	- [x] Port sim.ts and switch the game loop and saves; the TypeScript engine and fallback are removed, and both worker transports retain replay and save coverage (context: docs/plan_context/simulation-to-elm.md, "The switch"; done 2026-11-30 16:35 EST; commit 885f4a5).
	- [ ] The cutover (owner 2026-11-30 13:04 EST: "Let's do the cutover"; tests ported too), in five stages (context: docs/plan_context/simulation-to-elm.md, "The cutover"):
		- [x] A synchronous Elm-backed test facade with the TypeScript simulation's names and call shape: tests/elm-sim.mjs, with module functions in tests/elm-modules.mjs (context: docs/plan_context/simulation-to-elm.md, "Stage 2 built"; done 2026-11-30 14:50 EST).
		- [x] Port the 54 behavior-test files to the facade: all 470 tests pass on Elm with each file's count unchanged, two assertions adapted to what the Elm world can show, three broken facades each caught (145, 15 and 100 failures); the owner's two playtest saves play two minutes identically on both simulations, pinned for Elm (context: docs/plan_context/simulation-to-elm.md, "Stage 2 built"; done 2026-11-30 14:50 EST).
		- [x] Freeze the 40 comparison files into recorded inputs and TypeScript-verified answers, replayed against Elm. Answer: recorded on branch cutover-goldens (12b8545; 201 replay tests pass on Elm, about 30 MB); the owner chose to leave it unmerged on that branch (2026-11-30 16:02 EST), since the answers carry this Node's Math results and the owner's core_math_wasm will invalidate most of them; it can still check Elm locally during the cutover (context: docs/plan_context/simulation-to-elm.md, "The goldens stay on their branch"; done 2026-11-30 16:05 EST).
		- [ ] Page readings from the worker: remove the page's calls into simulation rules; extraction, weapon and ROV launch readings now use worker snapshots, checked against captured TypeScript answers (context: docs/plan_context/simulation-to-elm.md, "Extraction readings from the worker").
		- [ ] Finish deleting unused TypeScript rules and their original comparison tests as page readings move; the patrol engine and adapter fallback are removed. Delete the rest of the TypeScript simulation, the adapter's TypeScript mode and the dual-change rule; the owner's playtest recording joins the corpus first if they kept one.
		- [x] After the owner playtests the Elm default, delete the TypeScript simulation and the dual-change rule. Answer: the owner playtested it (2026-11-30, "PLAYTEST: SUCCESSFUL!") and asked for the cutover, now the five stages above; no recording was kept, and the owner's two saves were added as tests/playtest-saves (done 2026-11-30 15:05 EST).
		- [ ] Deterministic math functions for the simulation, so every engine plays a seed identically: the owner will build core_math_wasm (CORE-MATH compiled to WebAssembly, perhaps with matrix operations and a deterministic random generator) as a separate project (owner 2026-11-30 13:04 EST); this waits on it, with functions of our own built from + - * / and sqrt as the fallback (context: docs/plan_context/numerics.md, "What math functions of our own would cost").
- [ ] Migrate app.js, the last first-party browser script, to strict TypeScript as its UI moves to Elm; its replay frames must then satisfy the scene's World parameter, which today they meet only at run time (context: docs/plan_context/simulation-to-elm.md, "app.js to strict TypeScript, in stages").
	- [ ] The rest of updateUI's readings (view header and hints, station and watch strips, gun, torpedo and periscope tools, chart tools, boat actions), then the frame loop, leaving a small typed entry module; settle the replay frames' World shape. Unblocked by answer A: move scopeWashed, stationLamp, copyPercent, environmentAt and objectiveState readings into worker replies before moving their page assembly.

	- [x] Remove the TypeScript patrol engine and page fallback; keep replay oracles, pin scenario outcomes from the unchanged TypeScript worktree, and test both worker transports against the synchronous Elm core (done 2026-11-30 16:20 EST).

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
