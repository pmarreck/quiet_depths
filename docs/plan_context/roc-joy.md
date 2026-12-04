# Deferred Roc + Joy research

Owner decision, 2026-11-30: "Roc + Joy research, followed possibly by yet another
rewrite." This is explicitly deferred, outside the near-term work. Continue the
current Elm cutover; this item authorizes no immediate research or rewrite.

The trigger is [Roc 0.1.0's release announcement](https://rtfeldman.com/roc-0.1.0),
dated November 30, 2026. The owner's motivation is the prospect of resolving
the determinism difficulties and improving speed. Those are research questions
for Quiet Depths, rather than measured conclusions about a future port.

The owner expects an Elm-to-Roc + Joy rewrite to be substantially easier than
the current migration. The current work establishes pure rules, explicit state
and command boundaries, separates browser/rendering concerns, and preserves
behavior in acceptance tests and captured answers. Those should provide useful
foundations for a later port; the research should check which can carry over.

Keep numeric kernels behind inputs and outputs a different host can supply.
The chart sampler takes a plain coastline description and ordered meters
east and north, then returns meter depths in the same order. Both a single
point and a batch use the same Worth source. Scalar CPU trigonometry is
supplied through the game math provider, and paired trig takes radians and
returns sine followed by cosine. Elm-specific chart handles, decoding, and
compiler linkage stay in the host adapter. These interfaces let a later
Roc + Joy prototype reuse the numerical programs and verify their outputs
against the same patrol and rendering fixtures.

The hull wave sampler takes authored wave coefficients and hull geometry,
east and north positions in meters, heading in radians, accumulated wave
phase, wave speed, and wave scale. It returns ordered sums for heave, pitch
slope, and roll slope. The register programs handle paired trig and wave
response, and the host preserves the authored fold order across lanes. A
future host can supply the same values and use the same packed pose fixture
to check rounding at the depth cutoff.

The wake sampler adds ordered centerline cuts. It takes the hull pose, sea
phase and scale, and upper and lower offsets for each column. It returns
world positions and their clearance above the water in the same order. The
caller still decides which columns connect and which crossing leads.

When this is taken up, evaluate numeric and replay determinism across supported
targets, Joy's platform/rendering fit, compatibility with deterministic math,
representative runtime performance, and migration/testing cost. Compare against
the qualified Elm implementation using shared acceptance cases. A rewrite is
only a possible outcome, subject to the findings and a later owner decision.
