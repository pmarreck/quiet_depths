# CORE-MATH Wasm assessment

Owner handoff, 2026-12-01: [core_math_wasm](https://github.com/pmarreck/core_math_wasm)
exists and should be assessed for Quiet Depths computations. The external
availability hold is lifted for assessment. The Elm cutover continues; Roc +
Joy remains explicitly deferred.

The published revision initially assessed is
07aa7f8f638f4bbf04e4440aa64d997af717ec56. Consume its packaged Wasm and public
JavaScript API through Nix, without modifying the library's active checkout or
importing its implementation sources into the consumer.

The published kernel inventory contains binary32 sin/cos/exp/log. Its batch
runtime has binary64 arithmetic and matrix operations, a compiled reusable
program interface and a standard-SIMD build. Those capabilities need separate
assessment: binary32 transcendental results are not drop-in binary64 results
for this simulation. Full deterministic-math integration still needs a coverage
and precision check against the functions the game uses.

Measure game-sized contact extrapolation and coordinate transforms, including
packing, binding, execution and output collection. Compare public baseline and
SIMD APIs with native JavaScript, qualify every result, keep startup and template
compilation separate, and test browser consumption. Do not infer a game speedup
from the library's larger matrix/worker benchmarks. Preserve seeded-game RNG
behavior during this assessment.

Results and any qualified integration follow here after measurement.
