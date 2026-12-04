# Float trigonometry in Quiet Depths

The packaged game uses the pinned binary64 CoreMath provider for first-party
CPU trigonometry. That includes simulation, browser controls, CPU presentation,
and the replay recorder. Three.js rendering, including game shaders it runs
on the GPU, is the rendering exception. The older source inventory indexes
operations by module and documents their units and result types.
[Source inventory](world-math-inventory.md)

## CPU coverage

| Area | CoreMath execution | Examples |
| --- | --- | --- |
| Patrol navigation and contacts | Compiled Worth for paired projection, compass bearings, heading wrap and turn error. Remaining standalone trig uses scalar kernels. | Horizontal travel, contact readings, patrol and sonar bearings |
| Hull motion and water | Fused pitch travel and hull axes, paired wave phase and forward lever, ordered resident wave sums, direct wave height and SIMD wake cuts. | Dive travel, hull orientation, surface displacement, wake crossing |
| World geometry and terrain | Shared Worth terrain frames and scalar kernels for remaining expressions. | Seabed triangles, offshore depths, chart and sonar strips, hull and collision geometry |
| Remaining patrol and environment calculations | Scalar CoreMath bindings, including the compiled Elm kernels, with existing typed domain checks. | Acoustics, aircraft motion, ROV, visibility, weather, sun and Moon direction |
| Browser controls and CPU presentation | Compiled Elm uses the shared binding. Chart and sonar marks and their Canvas rotation matrices use paired `sincos`. Hull transforms share the compiled axes with the worker. | Reticle projection, heading input, camera geometry, meshes, particles, audio |
| Recording | Tagged recordings use their math provider as the oracle key. The diagnostic fingerprint uses the packaged binding when invoked in the game. The development worker retains its native fingerprint for the old oracle archive. | Recording startup, archived replays, compatibility tooling |

The installed-artifact gate checks literal trig properties in first-party
JavaScript, verifies the linked provider across the compiled Elm worker, UI
and renderer, and rejects native Math access and unresolved trig bindings.
Negative controls exercise the check. Vendor modules are outside that scan.
The full local build passed all 1,118 Node tests and 11 Chromium checks.
[Artifact check](../../tests/site-artifact.mjs)

## Measured changes

These are local workload timings. The before column is the previous path
for that workload. Timing granularity and host affinity are given in the
qualification notes.

| Calculation | Before | After |
| --- | ---: | ---: |
| Paired chart and sonar trig call, one CPU | 144 ns | 48 ns |
| Survey sonar line, 384 pixels, Chromium | 1.585 ms | 0.375 ms |
| Detail sonar line, 512 pixels, Chromium | 2.085 ms | 0.454 ms |
| Offshore point depth, one CPU | 2.60 µs | 1.07 µs |
| Seabed triangle, inner shelf, one CPU | 5.46 µs | 0.76 µs |
| Five-wave hull response with paired trig, one CPU | 1.907 µs | 0.851 µs |
| Same-call ordered hull sums, same pin, one CPU | 1.060 µs | 1.021 µs |
| Complete wake crossing, one CPU | 57.08 µs | 35.21 µs |
| Single-point wave height, one CPU | 1.70 µs | 1.58 µs |
| Dive travel including horizontal projection, one CPU | 373 ns | 310 ns |
| Propeller state, one CPU | 747 ns | 121 ns |
| Three hull axes and one point transform, one CPU | 500 ns | 256 ns |

The resident sum timing was within observed process variation. The scalar
groups share the same kernel boundary. The qualification notes record
additional contact and steering control measurements.
[Qualification details](core-math-wasm.md)

The complete renderer point and inverse-transform requests took 4.16 µs
before and 4.10 µs after on one CPU, including input decoding and output
encoding. That benchmark measures the language boundary as well as the
three paired axes.

## Replay, save, and platform boundaries

- The 17 archived patrols contain 25,080 calls. The packaged worker was
  compared with its predecessor and exercised in Node, Chromium and Linux
  WebKit. The comparison covers returned values and exact world state.
  All calls also matched with host trig set to throw in the candidate worker.
  Node, Chromium and Linux WebKit produced recorder fingerprint
  `26mbjxzng7o`. There was no observed nondeterministic trig result in
  those patrols.
- The installed arithmetic checks exercise signed zero, nonfinite inputs,
  inverse trig, and the equivalent fused and scalar paths. CoreMath refuses
  a finite angle it cannot certify. Existing save and replay codecs retain
  their formats and the packaged worker keeps the existing provider identity.
  The historical tooling still selects the native oracles attached to older
  patrol recordings.
- The sonar drawing test checks each replacement rotation matrix against
  the previous angle, then compares the command archive at its original
  digest. Browser tests also exercise the installed chart and sonar views.
- Three.js geometry and the WebGL shaders for water, sky, caustics, fish,
  particles, and blast clouds can differ visually across GPU implementations.
  Archived photographs can likewise have different rendered pixels and JPEG
  bytes. Patrol evidence is decided by the worker before the browser
  captures the image. These raster outputs, browser CSS transitions, and
  platform audio rendering are outside the world comparison.
- Native math used by historical tooling remains host-dependent. Stable
  gameplay lockstep also depends on matching non-trig rules, ordering,
  command inputs and simulation versions. The replay evidence covers these
  tested environments. Safari on Apple hardware remains a separate check.
