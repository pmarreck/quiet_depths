# PLAN

Completed work and QA evidence are in the [plan log](docs/PLAN_LOG.md).
Measured performance baselines are preapproved. Keep correctness, validity and growth controls as acceptance gates. See [standing baseline approval](docs/plan_context/simulation-to-elm.md#standing-baseline-approval).
Keep paired frontend geometry, settings and worker protocol contracts aligned. See the [Elm migration notes](docs/plan_context/simulation-to-elm.md).

## Releases

- [ ] Remove the owner-only OpenAI Sites publication and then assess its tracked `dist/` snapshot. GitHub Pages is the sole release channel (context: docs/plan_context/simulation-to-elm.md, blocker: Access to the owner-only Sites publication controls, id: 01a249cc3136740f8657c7ed2aec62d7)

## Playtest fixes

- [x] Let enemy escorts ram surfaced submarines, circle submerged fixes, and resupply their eight depth charges at Greybank Naval Base. Give each new player patrol eight torpedoes (done: 2026-12-04T02:38:44-05:00, commit: 3b20004, id: 01a23ffdbfa0700080014c0a3871c31a)
- [x] Add neutral tankers, sailboats, motorboats and occasional 50 mph speedboats, with less traffic in rough weather and during combat patrols. Sailboats carry directional running lights and all-round mast lights, and civilian strikes count against the patrol (done: 2026-12-04T02:38:44-05:00, commit: 3b20004, id: 01a23ffdbfa0700080014c0a3871c31b)
- [x] Reduce Firefox Chart hitches on cold tile boundaries with batched CoreMath depth sampling, batched Elm pixel shading and background preparation. In two 240-frame pans, gaps above 25 ms dropped from 19–33 to 13–15 (done: 2026-12-04T00:39:56-05:00, commit: a3ceb5f, id: 01a23f90fbe0700080099b462c28c6dc)
- [x] Switch a powered dive from diesel to electric below 14 m and show a toast and log entry. Preserve emergency diesel recovery on ascent after a blackout (done: 2026-12-04T00:39:57-05:00, commit: 975aff7, id: 01a23f90ffc8700080167ac9eccbf326)
- [x] Fix Firefox Chart stutter by retaining the terrain layer and drawing tactical marks over it. At 2× display scaling the 95th-percentile frame interval went from 34–50 ms to 17 ms for a running patrol and from 50 ms to 33 ms while panning in the multicore Firefox checks (done: 2026-12-03T22:42:37-05:00, commit: 600102b, id: 01a23f2593c8700080091d4a5b9ec143)
- [x] Keep the full chart and a border of tiles cached on ultrawide displays, and reuse terrain while panning and zooming in Firefox. (context: docs/plan_context/core-math-wasm.md, impact: 5, exposure: 10, upfront: 3, carrying: 2, id: 01a28234bbff7090a8d331e8d27e10b4, done: 2026-12-16T23:21:50.054733217-05:00, commit: fb50aef)

## Elm migration

- [ ] Finish applying the numeric domain types and deterministic math throughout the Elm simulation (context: docs/plan_context/simulation-to-elm.md, id: 01a249cc318a7c349dc618120adbc676)
	- [ ] Extend the implemented finite-domain pilot and raw-operation review coverage to remaining partial operations and stored fields. Enforce saturation and zero rules and give multiplicative fades explicit cutoffs (context: docs/plan_context/numerics.md, id: 01a249cc31947b62800bf0575391a191)
		- [ ] Remove the JavaScript NaN and signed-zero compatibility helpers once the numeric invariants hold everywhere they are used (context: docs/plan_context/numerics.md, blocker: Complete the finite-domain rollout first, id: 01a249cc319f7e0cb75c43d617c50f5d)
	- [x] Route authoritative patrol arithmetic through reusable CoreMath programs and gate the packaged worker with an AST audit. All 25,080 archived calls match the prior release and three browser engines. Headings remain floating point (context: docs/plan_context/core-math-wasm.md, id: 01a249cc31a973ee9a8349156e341df9, done: 2026-12-06T11:45:00.225354647-05:00)
		- [x] Qualify every packaged CPU trig path against CoreMath and finish the migration catalog with timings, replay and save results, and the Three.js rendering exception (context: docs/plan_context/trig-port-catalog.md, done: 2026-12-03T21:28:22-05:00, commit: 84f13c6, id: 01a23ee1997070008019fb0ef0cd3ef7)
		- [x] Fuse dive travel and propeller state in compiled Worth programs and verify the replay archive (context: docs/plan_context/core-math-wasm.md, done: 2026-12-03T21:04:21-05:00, commit: 3592b92, id: 01a23ecb9c887000801b1bf38dee5b21)
		- [x] Adopt CoreMath aaef564's ordered hull-wave reduction after the bit-exact pilot, replay comparison, and full gate. Send the measurements and packaging results to CoreMath (context: docs/plan_context/core-math-wasm.md, done: 2026-12-03T20:10:46-05:00, commit: deb9305, id: 01a23e9a8df0700080199f8ebfbe00c4)
		- [x] Batch wake geometry and waterline sampling in f64 register lanes and compile the shared single-point wave height (context: docs/plan_context/core-math-wasm.md, done: 2026-12-03T19:57:50-05:00, commit: 3c1e1b0, id: 01a23e8eb6b070008008b80c417eeeeb)
		- [x] Qualify CoreMath db2109b3 and use paired wave-phase and forward-lever trig in the shared five-wave hull calculation (context: docs/plan_context/core-math-wasm.md, done: 2026-12-03T17:53:04-05:00, commit: fa9cf05, id: 01a23e1c7c8070008018c6d519c6bea2)
	- [ ] Confirm packaged CoreMath startup and offline resume in Safari on Apple hardware. Linux WebKit passed (context: docs/plan_context/core-math-wasm.md, blocker: Access to Safari on Apple hardware, id: 01a249cc31f07885b150cbb1939f3cb5)

## New gameplay

- [ ] Route a returning ROV around wrecks and boats so it can recover after photographing a wreck (context: docs/plan_context/rov-line.md, id: 01a249cc31fa71268e88e727f2e2383c)
- [ ] Simulate ROV tether tension. If the line parts, the lost ROV sinks and tumbles with its line trailing, and both settle on the seabed (context: docs/plan_context/rov-line.md, id: 01a249cc320570a4bf44089103374582)
- [ ] Let aircraft spot a submerged hull a little below periscope depth. Limit sighting depth and range by visibility, light and sea state (context: docs/plan_context/owner-feedback-2026-11-27.md, id: 01a249cc321070628dcbdc3ec8c08413)

## Future features

- [ ] Evaluate Roc + Joy determinism, speed, platform fit and migration cost, then decide whether to rewrite (context: docs/plan_context/roc-joy.md, blocker: Explicitly deferred until requested, id: 01a249cc321a70c397c681d39b879cdd)
- [ ] Add a public Mechatron cache to the Pages workflow once GitHub-hosted runners can use it (context: docs/plan_context/numerics.md, blocker: Mechatron public cache pending CPU-portability review, id: 01a249cc322474da9198df3d26266e5c)
- [x] Replace fixed browser smoke-test play intervals with patrol-clock milestones while preserving coverage at 1× and 20× (context: docs/plan_context/simulation-to-elm.md, id: 01a249cc3230730a9b82d8b1a002113f, done: 2026-12-16T23:21:32.565950226-05:00, commit: c532ac1)
- [ ] Experiment with two iPhones on shared Wi-Fi using QR pairing and one authoritative patrol host (context: docs/plan_context/co-op.md, blocker: Deferred until you request the multiplayer experiment, id: 01a249cc323b708fbb8e1d958edcddcb)
- [x] Integrate the Arc Blanc surface shader, reflect the surfaced hull, and clip refracted sunlight to the moving waterline. Verify on desktop and at phone dimensions. (context: docs/plan_context/rough-seas.md, impact: 5, exposure: 10, upfront: 4, carrying: 3, id: 01a27f6bf0e3740f950febc02e081e6b, done: 2026-12-16T11:18:59.165890811-05:00)
- [x] Displace the surface with the submarine wake and feed that waterline back into heave, pitch, roll and the next crossing. (context: docs/plan_context/rough-seas.md, impact: 5, exposure: 10, upfront: 8, carrying: 6, id: 01a27f6bf1247412b3dcce4e83ce50f6, done: 2026-12-16T11:18:59.256914261-05:00)
- [ ] Check the ocean surface, moving wake, glints and thermal load during a sustained patrol on a physical iPhone. (blocker: Requires physical iPhone access, context: docs/plan_context/rough-seas.md, impact: 5, exposure: 10, upfront: 2, carrying: 1, id: 01a27f9fbbe1711a8088271afa0e35a1)
- [x] Show the submerged hull through the moving surface in orbit view from the surface to about 15 m, including a dark shimmering silhouette at 12 m and refraction based on camera incidence. (context: docs/plan_context/rough-seas.md, impact: 5, exposure: 10, upfront: 5, carrying: 3, id: 01a28224e6837ef8878f1bd7a1d322bb, done: 2026-12-16T23:21:50.206739486-05:00, commit: 4302385)
