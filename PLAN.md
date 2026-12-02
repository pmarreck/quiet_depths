# PLAN

Completed work and QA evidence are in the [plan log](docs/PLAN_LOG.md).
Measured performance baselines are preapproved; keep correctness, validity and growth controls as acceptance gates (context: docs/plan_context/simulation-to-elm.md, "Standing baseline approval").
Elm owns the patrol engine and rule-derived page readings. Keep paired frontend geometry, settings and worker protocol contracts aligned (context: docs/plan_context/simulation-to-elm.md).


## Playtest fixes (owner feedback 2026-12-02)

- [ ] Hold further GitHub Pages and OpenAI Sites publication while the reported playtest issues are addressed (context: docs/plan_context/december-2-playtest.md).
- [ ] Restore audible evening music and crew chatter, with a deterministic test that exercises the shipped recordings in a real browser (context: docs/plan_context/december-2-playtest.md).
- [ ] Default sound on for desktop and off for mobile, preserve the player's saved setting, and start audio on a browser-supported gesture.
- [ ] Replace the synthesized photograph tone with a licensed mechanical film-camera shutter recording (context: docs/plan_context/december-2-playtest.md).
- [ ] Give the noisemaker a full-size button in a Countermeasures section below Torpedo and draw the deployed device in external views.
- [ ] Raise the alarm and beacon as soon as repairable damage occurs, retain other alarm causes, and make repeated damage lower the repair ceiling in proportion to the hit (context: docs/plan_context/december-2-playtest.md).
- [ ] Verify enemy sub loss in replay and use crushed geometry only when its damaged hull actually implodes.
- [ ] Texture the Moon and show the calendar's lit phase while preserving the reflection on the sea (context: docs/plan_context/december-2-playtest.md).
- [ ] Offer visible aircraft and surface boats as deck-gun targets, lead aircraft and aim at boat waterlines, model projectile gravity and drag, and increase dispersion in poor visibility (context: docs/plan_context/december-2-playtest.md).
- [ ] Fade and blur the hull's sunlight patterns between 5 and 15 m, project them onto the upper surfaces, and preserve overhead shading at depth (context: docs/plan_context/december-2-playtest.md).


## Elm migration

- [x] Port all first-party TypeScript to Elm and remove the TypeScript toolchain. Preserve gameplay, saves, replay, rendering, audio and offline behavior through platform adapters (context: docs/plan_context/simulation-to-elm.md, "Complete TypeScript retirement") (done 2026-12-02 12:19 EST, commit 13b6323).
- [ ] Delete the separate owner-only OpenAI Sites publication when the Sites sidebar is available, then review the tracked `dist/` snapshot. GitHub Pages is the sole release channel (owner, 2026-12-02).



- [ ] Finish the Elm migration’s numeric and deterministic-math work; the active patrol engine, restoration, actions and rule-derived readings are now Elm, with frontend geometry and protocol contracts retained (context: docs/plan_context/simulation-to-elm.md, "Final unused rule retirement and engine boundary audit").
	- [ ] Build the owner's number rules as types in both languages, for the partial operations (division, sqrt, acos, asin, log, powers) and stored world fields while +, - and * stay on Float (owner, 2026-11-28) (non-negative, unit-range and non-zero types with total operations, saturation to ±MAX and ±MIN, no negative zero, saves rejecting saturated values), piloted on one module, then the mirrored modules, with a check rejecting raw partial operations in simulation code, and multiplicative fades ending by an explicit threshold rather than by underflow reaching zero (context: docs/plan_context/numerics.md); taken up once the TypeScript is deleted, so the rules are written once rather than in both languages (agent's sequencing, 2026-11-28).
		- [x] Add opaque square-root inputs, preserve 4,096 scatter answers and RNG states, reject five invalid compiler consumers and 22 raw-operation bypasses, and pass 994 Node tests plus all eight browser checks (context: docs/plan_context/numerics.md, "Checked square-root domains"; done 2026-12-01 08:05 EST; commit 42527b0).
		- [x] Reject saturated and subnormal save values before restore, autosave, slot and download effects, qualify 4,211 numeric cases and old-code regressions, and pass 1,002 Node tests plus all eight browser checks (context: docs/plan_context/numerics.md, "Saturated values at the save boundary"; done 2026-12-01 08:20 EST; commit 3eeb4bf).
		- [x] Check torpedo division/root domains, preserve 4,096 actual combat updates and 200,009 square results, reject seven invalid compiler consumers and 44 bypasses, and pass 1,002 Node tests plus all eight browser checks (context: docs/plan_context/numerics.md, "Torpedo movement partial operations"; done 2026-12-01 08:35 EST; commit 5ef2c84).
		- [x] Check wake and lamp geometry domains and type the stored shock duration; preserve 4,035 wake and 4,096 lamp bearing comparisons, reject eight compiler fixtures and 77 review bypasses, and pass 1,004 Node tests and eight browser checks (context: docs/plan_context/numerics.md, "Wake and lamp bearing geometry"; done 2026-12-01 12:32 EST; commit 2e0e734).
		- [x] Check hull and shoal division and square-root domains; preserve 8,192 compiled geometry answers, reject invalid shoal inputs and 88 review bypasses, and pass 1,005 Node tests and eight browser checks (context: docs/plan_context/numerics.md, "Checked hull contact and shoal geometry"; done 2026-12-01 12:42 EST; commit 227ddd8).
		- [x] Check capsule normals and seabed impact fractions, end seabed friction at the normal floor, and type sonar and photo cooldowns; preserve ordinary geometry and timing, reject invalid inputs, and pass 1,010 Node tests and eight browser checks (context: docs/plan_context/numerics.md, "Capsule contact, seabed damping and cooldowns"; done 2026-12-01 13:58 EST; commit 192d292).
		- [ ] Once the number rules make NaN and negative zero impossible, remove the simulation's emulations of JavaScript's NaN and signed-zero handling (Sim.Math's notLess, isZero, max, min, abs, truthy and their uses), returning to Elm's operators (owner 2026-11-29: "remove our workarounds"; the fork's fixes cover none of them; context: docs/plan_context/numerics.md, "Pinning the fork's 0.19.4 beta").
	- [ ] The cutover (owner 2026-11-30 13:04 EST: "Let's do the cutover"; tests ported too), in five stages (context: docs/plan_context/simulation-to-elm.md, "The cutover"):
		- [ ] Requalify the portable upstream CORE-MATH binary64 package at 8596a7c, preserve historical replay oracles, record the provider on new patrols, install the tested worker guard, and verify Safari and packaged offline startup (context: docs/plan_context/core-math-wasm.md).
		- [x] Measure shared library performance and reusable multi-output programs. Scalar trig added about 2–7% to three single-core worker replays; dedicated sincos helped paired projection, while the tested movement loops cost more. A 64-result program reached scalar parity and cr_hypot needs separate replay qualification (context: docs/plan_context/core-math-wasm.md; done 2026-12-01 13:54 EST).

- [x] Did the enhanced core_math_wasm help? Answer: yes for determinism: shared binary64 trig now matches all 1,962 current recon replay calls between Node and Chromium, with a diverging native control; production integration is next, and no whole-game speedup is claimed (context: docs/plan_context/core-math-wasm.md, "Current-worker proof repeated here"; done 2026-12-01 09:01 EST).


## New gameplay

- [ ] After the Elm cutover, not started (owner playtest 2026-11-30): the ROV routes around wrecks and boats when it returns to the sub on its own; in the playtest it stuck behind the wreck it had just photographed (context: docs/plan_context/rov-line.md).
- [ ] After the Elm cutover, not started (owner playtest 2026-11-30): simulate the ROV line's tension; past a limit the line parts and the ROV is lost, staying in the world and sinking to the bottom, gently tumbling with its line trailing, then the line settles to the bottom and nothing more is animated (context: docs/plan_context/rov-line.md).
- [ ] After the Elm cutover (owner, 2026-11-27 23:50 EST): aircraft spot a submerged hull from the air down to a depth somewhat below periscope depth, and nothing deeper; today they see only a surfaced boat (2 m or shallower) or a raised periscope within 400 m at 15 m or shallower (elm/Sim/AircraftFlight.elm `pursue`), so the cutoff depth and how visibility, light and sea state shrink the range are to be chosen then.

## Future features

- [ ] Deferred until requested: Roc + Joy research, followed possibly by yet another rewrite. Evaluate determinism, speed, platform fit and migration cost before deciding (context: docs/plan_context/roc-joy.md).

- [x] Delete the cutover-goldens branch and worktree after the Elm cutover. The old comparison history has a local recovery bundle (context: docs/plan_context/simulation-to-elm.md, "The goldens stay on their branch") (done 2026-12-02 12:19 EST, commit 13b6323).
- [ ] When the mechatron-prime agent provides a public-project cache GitHub-hosted runners can read (requested 2026-11-29 at the owner's ask; acknowledged: the fleet Attic is private and its publication is off pending a CPU-portability review), add it to the Pages workflow as a substituter, so deploys stop rebuilding what Mechatron built; its measured benefit is small: with the fork pinned (34847e5), a hosted run builds the compiler from source in about 70 s of a 9-minute run, and the audit at b3520eb found nixpkgs' 0.19.2 compiler and its whole closure on cache.nixos.org, fetched by GitHub; a separate compiler target was proposed and then withdrawn at mechatron-prime's ask until the fork is pinned, reviewed and needs one (context: docs/plan_context/numerics.md, "Pinning the fork's 0.19.4 beta" and "The compiler's cache audit").
- [ ] Future optimization (owner, 2026-11-29): the main browser check plays each mission for a fixed 2 s at 1x and 4 s at 20x, about 72 s; replace the fixed play with waits for an amount of patrol time once the higher-risk phase is over (context: docs/plan_context/simulation-to-elm.md, "The toast's timing, proved in milliseconds").

- [ ] Explore co-op patrols across devices, including shared crew roles and who hosts the mission.
