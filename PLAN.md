# PLAN

Completed work and QA evidence are in the [plan log](docs/PLAN_LOG.md).
Measured performance baselines are preapproved. Keep correctness, validity and growth controls as acceptance gates. See [standing baseline approval](docs/plan_context/simulation-to-elm.md#standing-baseline-approval).
Keep paired frontend geometry, settings and worker protocol contracts aligned. See the [Elm migration notes](docs/plan_context/simulation-to-elm.md).

## Releases

- [ ] Remove the owner-only OpenAI Sites publication and then assess its tracked `dist/` snapshot. GitHub Pages is the sole release channel (context: docs/plan_context/simulation-to-elm.md, blocker: Access to the owner-only Sites publication controls, id: 01a249cc3136740f8657c7ed2aec62d7, impact: 5, exposure: 1, upfront: 2, carrying: 1)
- [x] Publish the tested Mechatron site to gh-pages with verified revision and offline integrity. Keep GitHub limited to serving the static release (impact: 10, exposure: 10, upfront: 4, carrying: 2, id: 01a285683aef762187d6b3c43d2868e8, done: 2026-12-17T14:16:29.830999014-05:00)

## Playtest fixes

- [x] Add neutral tankers, sailboats, motorboats and occasional 50 mph speedboats, with less traffic in rough weather and during combat patrols. Sailboats carry directional running lights and all-round mast lights, and civilian strikes count against the patrol (done: 2026-12-04T02:38:44-05:00, commit: 3b20004, id: 01a23ffdbfa0700080014c0a3871c31b, impact: 5, exposure: 5, upfront: 6, carrying: 4)
- [x] Keep the full chart and a border of tiles cached on ultrawide displays, and reuse terrain while panning and zooming in Firefox. (context: docs/plan_context/core-math-wasm.md, impact: 5, exposure: 10, upfront: 3, carrying: 2, id: 01a28234bbff7090a8d331e8d27e10b4, done: 2026-12-16T23:21:50.054733217-05:00, commit: fb50aef)
- [x] Keep follow-up torpedoes tracking and striking a sinking hull until collapse or seabed rest without crediting a second kill (impact: 10, exposure: 5, upfront: 2, carrying: 1, id: 01a2852cb5247cd682d10e99f82782ed, done: 2026-12-17T13:10:49.465920363-05:00)

## Elm migration

- [ ] Finish applying the numeric domain types and deterministic math throughout the Elm simulation (context: docs/plan_context/simulation-to-elm.md, id: 01a249cc318a7c349dc618120adbc676, impact: 10, exposure: 10, upfront: 10, carrying: 6)
	- [ ] Extend finite-domain types to remaining stored fields. Enforce saturation and zero rules and give multiplicative fades explicit cutoffs. All simulation callers now pass the raw-operation review. (context: docs/plan_context/numerics.md, id: 01a249cc31947b62800bf0575391a191, impact: 10, exposure: 10, upfront: 9, carrying: 5)
		- [ ] Remove the JavaScript NaN and signed-zero compatibility helpers once the numeric invariants hold everywhere they are used (context: docs/plan_context/numerics.md, blocker: Complete the finite-domain rollout first, id: 01a249cc319f7e0cb75c43d617c50f5d, impact: 5, exposure: 5, upfront: 5, carrying: 2)
	- [x] Route authoritative patrol arithmetic through reusable CoreMath programs and gate the packaged worker with an AST audit. All 25,080 archived calls match the prior release and three browser engines. Headings remain floating point (context: docs/plan_context/core-math-wasm.md, id: 01a249cc31a973ee9a8349156e341df9, done: 2026-12-06T11:45:00.225354647-05:00, impact: 10, exposure: 10, upfront: 10, carrying: 5)
		- [x] Qualify every packaged CPU trig path against CoreMath and finish the migration catalog with timings, replay and save results, and the Three.js rendering exception (context: docs/plan_context/trig-port-catalog.md, done: 2026-12-03T21:28:22-05:00, commit: 84f13c6, id: 01a23ee1997070008019fb0ef0cd3ef7, impact: 10, exposure: 10, upfront: 7, carrying: 3)
		- [x] Fuse dive travel and propeller state in compiled Worth programs and verify the replay archive (context: docs/plan_context/core-math-wasm.md, done: 2026-12-03T21:04:21-05:00, commit: 3592b92, id: 01a23ecb9c887000801b1bf38dee5b21, impact: 5, exposure: 10, upfront: 3, carrying: 2)
		- [x] Adopt CoreMath aaef564's ordered hull-wave reduction after the bit-exact pilot, replay comparison, and full gate. Send the measurements and packaging results to CoreMath (context: docs/plan_context/core-math-wasm.md, done: 2026-12-03T20:10:46-05:00, commit: deb9305, id: 01a23e9a8df0700080199f8ebfbe00c4, impact: 5, exposure: 10, upfront: 5, carrying: 3)
		- [x] Batch wake geometry and waterline sampling in f64 register lanes and compile the shared single-point wave height (context: docs/plan_context/core-math-wasm.md, done: 2026-12-03T19:57:50-05:00, commit: 3c1e1b0, id: 01a23e8eb6b070008008b80c417eeeeb, impact: 5, exposure: 10, upfront: 4, carrying: 3)
		- [x] Qualify CoreMath db2109b3 and use paired wave-phase and forward-lever trig in the shared five-wave hull calculation (context: docs/plan_context/core-math-wasm.md, done: 2026-12-03T17:53:04-05:00, commit: fa9cf05, id: 01a23e1c7c8070008018c6d519c6bea2, impact: 5, exposure: 10, upfront: 4, carrying: 3)
	- [ ] Confirm packaged CoreMath startup and offline resume in Safari on Apple hardware. Linux WebKit passed (context: docs/plan_context/core-math-wasm.md, blocker: Access to Safari on Apple hardware, id: 01a249cc31f07885b150cbb1939f3cb5, impact: 10, exposure: 5, upfront: 3, carrying: 2)
- [x] Limit SIMD 3D Essentials direct arithmetic to f32, f64 and native integers and verify the smaller package against recorded patrols (commit: ce4706e, context: docs/plan_context/core-math-wasm.md, impact: 5, exposure: 10, upfront: 1, carrying: 1, id: 01a285062e147008a7486c4cb87066b3, done: 2026-12-17T12:21:44.571867980-05:00)

## New gameplay

- [x] Route a returning ROV around wrecks and boats so it can recover after photographing a wreck (context: docs/plan_context/rov-line.md, id: 01a249cc31fa71268e88e727f2e2383c, impact: 5, exposure: 5, upfront: 4, carrying: 3, done: 2026-12-16T23:50:11.962136816-05:00, commit: 63d8653)
- [x] Simulate ROV tether tension. If the line parts, the lost ROV sinks and tumbles with its line trailing, and both settle on the seabed (context: docs/plan_context/rov-line.md, id: 01a249cc320570a4bf44089103374582, impact: 5, exposure: 5, upfront: 5, carrying: 3, done: 2026-12-16T23:50:12.107930899-05:00, commit: cf4f551)
- [x] Let aircraft spot a submerged hull a little below periscope depth. Limit sighting depth and range by visibility, light and sea state (context: docs/plan_context/owner-feedback-2026-11-27.md, id: 01a249cc321070628dcbdc3ec8c08413, impact: 5, exposure: 5, upfront: 3, carrying: 2, done: 2026-12-16T23:50:11.807817905-05:00, commit: 4c26787)

## Future features

- [ ] Evaluate Roc + Joy determinism, speed, platform fit and migration cost, then decide whether to rewrite (context: docs/plan_context/roc-joy.md, blocker: Explicitly deferred until requested, id: 01a249cc321a70c397c681d39b879cdd, impact: 5, exposure: 1, upfront: 8, carrying: 5)
- [x] Retire the proposed public Nix cache for Pages. Publishing the tested static site directly removes the need for a GitHub-hosted build (context: docs/plan_context/numerics.md, id: 01a249cc322474da9198df3d26266e5c, impact: 5, exposure: 10, upfront: 4, carrying: 4, done: 2026-12-17T14:16:29.752414446-05:00)
- [x] Replace fixed browser smoke-test play intervals with patrol-clock milestones while preserving coverage at 1× and 20× (context: docs/plan_context/simulation-to-elm.md, id: 01a249cc3230730a9b82d8b1a002113f, done: 2026-12-16T23:21:32.565950226-05:00, commit: c532ac1, impact: 5, exposure: 10, upfront: 3, carrying: 2)
- [ ] Experiment with two iPhones on shared Wi-Fi using QR pairing and one authoritative patrol host (context: docs/plan_context/co-op.md, blocker: Deferred until you request the multiplayer experiment, id: 01a249cc323b708fbb8e1d958edcddcb, impact: 5, exposure: 1, upfront: 7, carrying: 5)
- [x] Integrate the Arc Blanc surface shader, reflect the surfaced hull, and clip refracted sunlight to the moving waterline. Verify on desktop and at phone dimensions. (context: docs/plan_context/rough-seas.md, impact: 5, exposure: 10, upfront: 4, carrying: 3, id: 01a27f6bf0e3740f950febc02e081e6b, done: 2026-12-16T11:18:59.165890811-05:00)
- [x] Displace the surface with the submarine wake and feed that waterline back into heave, pitch, roll and the next crossing. (context: docs/plan_context/rough-seas.md, impact: 5, exposure: 10, upfront: 8, carrying: 6, id: 01a27f6bf1247412b3dcce4e83ce50f6, done: 2026-12-16T11:18:59.256914261-05:00)
- [x] Review physical iPhone playtesting for visible problems with the ocean surface, wake and glints or noticeable heating. No issues reported so far. (context: docs/plan_context/rough-seas.md, impact: 5, exposure: 10, upfront: 2, carrying: 1, id: 01a27f9fbbe1711a8088271afa0e35a1, done: 2026-12-17T09:10:43.825947615-05:00)
- [x] Show the submerged hull through the moving surface in orbit view from the surface to about 15 m, including a dark shimmering silhouette at 12 m and refraction based on camera incidence. (context: docs/plan_context/rough-seas.md, impact: 5, exposure: 10, upfront: 5, carrying: 3, id: 01a28224e6837ef8878f1bd7a1d322bb, done: 2026-12-16T23:21:50.206739486-05:00, commit: 4302385)
