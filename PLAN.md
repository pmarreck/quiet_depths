# PLAN

Completed work and QA evidence are in the [plan log](docs/PLAN_LOG.md).
Measured performance baselines are preapproved; keep correctness, validity and growth controls as acceptance gates (context: docs/plan_context/simulation-to-elm.md, "Standing baseline approval").
Elm owns the patrol engine and rule-derived page readings. Keep paired frontend geometry, settings and worker protocol contracts aligned (context: docs/plan_context/simulation-to-elm.md).


## Playtest fixes (owner feedback 2026-12-02)

- [ ] Keep OpenAI Sites publication on hold. GitHub Pages is authorized after the CoreMath build passes verification (owner 2026-12-02, context: docs/plan_context/december-2-playtest.md).
- [x] Texture the Moon and show the calendar's lit phase while preserving the reflection on the sea (context: docs/plan_context/december-2-playtest.md). (done 2026-12-02 15:55 EST, commit 44cae93).
- [x] Offer visible aircraft and surface boats as deck-gun targets, lead aircraft and aim at boat waterlines, model projectile gravity and drag, and increase dispersion in poor visibility (context: docs/plan_context/december-2-playtest.md). (done 2026-12-02 16:12 EST, commit 6e57f54).
- [x] Fade and blur the hull's sunlight patterns between 5 and 15 m, project them onto the upper surfaces, and preserve overhead shading at depth (context: docs/plan_context/december-2-playtest.md). (done 2026-12-02 16:12 EST, commit 6e57f54).


## Elm migration

- [ ] Delete the separate owner-only OpenAI Sites publication when the Sites sidebar is available, then review the tracked `dist/` snapshot. GitHub Pages is the sole release channel (owner, 2026-12-02).



- [ ] Finish the Elm migration’s numeric and deterministic-math work; the active patrol engine, restoration, actions and rule-derived readings are now Elm, with frontend geometry and protocol contracts retained (context: docs/plan_context/simulation-to-elm.md, "Final unused rule retirement and engine boundary audit").
	- [ ] Build the owner's number rules as types in both languages, for the partial operations (division, sqrt, acos, asin, log, powers) and stored world fields while +, - and * stay on Float (owner, 2026-11-28) (non-negative, unit-range and non-zero types with total operations, saturation to ±MAX and ±MIN, no negative zero, saves rejecting saturated values), piloted on one module, then the mirrored modules, with a check rejecting raw partial operations in simulation code, and multiplicative fades ending by an explicit threshold rather than by underflow reaching zero (context: docs/plan_context/numerics.md); taken up once the TypeScript is deleted, so the rules are written once rather than in both languages (agent's sequencing, 2026-11-28).
		- [ ] Once the number rules make NaN and negative zero impossible, remove the simulation's emulations of JavaScript's NaN and signed-zero handling (Sim.Math's notLess, isZero, max, min, abs, truthy and their uses), returning to Elm's operators (owner 2026-11-29: "remove our workarounds"; the fork's fixes cover none of them; context: docs/plan_context/numerics.md, "Pinning the fork's 0.19.4 beta").
	- [ ] The cutover (owner 2026-11-30 13:04 EST: "Let's do the cutover"; tests ported too), in five stages (context: docs/plan_context/simulation-to-elm.md, "The cutover"):
		- [x] Record the exact math provider in saves and recordings, dispatch to the recorded provider, and preserve historical replay oracles (context: docs/plan_context/core-math-wasm.md). (done 2026-12-02 17:04 EST, commit 9b0a16b).
		- [x] Qualify the announced CoreMath Wasm pin f8a2fa3 for game math, worker failure handling, WebKit and packaged offline play (owner 2026-12-02, context: docs/plan_context/core-math-wasm.md). (done 2026-12-02 17:17 EST, commit b98d7d2).
		- [ ] Confirm packaged CoreMath startup and offline resume in Safari on Apple hardware. Linux WebKit passed (context: docs/plan_context/core-math-wasm.md).
		- [x] Deploy the verified CoreMath build and completed playtest fixes to GitHub Pages (owner 2026-12-02, context: docs/plan_context/core-math-wasm.md). (done 2026-12-02 17:43 EST, commit 8951592).
		- [ ] Move all floating-point arithmetic that affects the authoritative patrol world into CoreMath, using reusable compiled Worth programs for whole calculations and exact cross-runtime replays as the acceptance check (owner, 2026-12-02, context: docs/plan_context/core-math-wasm.md).
		- [x] Qualify the first compiled Worth movement program, the new CoreMath pin, and continuation and exact replay across checksums without bundling retired Wasm providers (owner, 2026-12-02, context: docs/plan_context/core-math-wasm.md). (done 2026-12-02 21:51 EST, commit 80b74ea).
		- [x] Inventory the trig and transcendental call sites, qualify CoreMath 4216c22, and compile the authoritative 2D and 3D norms (context: docs/plan_context/world-math-inventory.md). (done 2026-12-02 22:30 EST, commit df97834).
		- [x] Qualify CoreMath 9ca169c with the 3D Essentials preset and move rudder yaw and dive-plane response into compiled Worth (context: docs/plan_context/core-math-wasm.md). (done 2026-12-03 01:34 EST, commit 2b5c66b).
		- [x] Qualify CoreMath 49c3324 and the SIMD row API, retain direct contact projection at observed sizes, and compile combined diesel-electric propulsion math (context: docs/plan_context/core-math-wasm.md). (done 2026-12-03 01:52 EST, commit 4a8dba5).
		- [ ] Verify GitHub Pages serves the qualified 49c3324 worker and Wasm with the expected digest and gzip negotiation (context: docs/plan_context/core-math-wasm.md).
		- [ ] Evaluate bulk SIMD for the game when upstream offers a lower-overhead direct pair or larger calculation coverage (context: docs/plan_context/core-math-wasm.md).



## New gameplay

- [ ] After the Elm cutover, not started (owner playtest 2026-11-30): the ROV routes around wrecks and boats when it returns to the sub on its own; in the playtest it stuck behind the wreck it had just photographed (context: docs/plan_context/rov-line.md).
- [ ] After the Elm cutover, not started (owner playtest 2026-11-30): simulate the ROV line's tension; past a limit the line parts and the ROV is lost, staying in the world and sinking to the bottom, gently tumbling with its line trailing, then the line settles to the bottom and nothing more is animated (context: docs/plan_context/rov-line.md).
- [ ] After the Elm cutover (owner, 2026-11-27 23:50 EST): aircraft spot a submerged hull from the air down to a depth somewhat below periscope depth, and nothing deeper; today they see only a surfaced boat (2 m or shallower) or a raised periscope within 400 m at 15 m or shallower (elm/Sim/AircraftFlight.elm `pursue`), so the cutoff depth and how visibility, light and sea state shrink the range are to be chosen then.

## Future features

- [ ] Deferred until requested: Roc + Joy research, followed possibly by yet another rewrite. Evaluate determinism, speed, platform fit and migration cost before deciding (context: docs/plan_context/roc-joy.md).

- [ ] When the mechatron-prime agent provides a public-project cache GitHub-hosted runners can read (requested 2026-11-29 at the owner's ask; acknowledged: the fleet Attic is private and its publication is off pending a CPU-portability review), add it to the Pages workflow as a substituter, so deploys stop rebuilding what Mechatron built; its measured benefit is small: with the fork pinned (34847e5), a hosted run builds the compiler from source in about 70 s of a 9-minute run, and the audit at b3520eb found nixpkgs' 0.19.2 compiler and its whole closure on cache.nixos.org, fetched by GitHub; a separate compiler target was proposed and then withdrawn at mechatron-prime's ask until the fork is pinned, reviewed and needs one (context: docs/plan_context/numerics.md, "Pinning the fork's 0.19.4 beta" and "The compiler's cache audit").
- [ ] Future optimization (owner, 2026-11-29): the main browser check plays each mission for a fixed 2 s at 1x and 4 s at 20x, about 72 s; replace the fixed play with waits for an amount of patrol time once the higher-risk phase is over (context: docs/plan_context/simulation-to-elm.md, "The toast's timing, proved in milliseconds").

- [ ] Explore co-op patrols across devices, including shared crew roles and who hosts the mission.
