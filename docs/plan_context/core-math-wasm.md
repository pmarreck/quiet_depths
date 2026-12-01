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

## Assessment result, 2026-12-01

Keep the current simulation math for now. The public batch API works in a
browser worker and gives bit-exact answers on the tested f64 arithmetic, but
these game-sized workloads do not establish a useful simulation speedup. No
production dependency or math substitution was added.

The packaged baseline and standard-SIMD modules were built with Nix at the
revision above. Both consumed the packaged JavaScript interface, with no imports
from the library's implementation sources. Their module import lists are empty.
The reusable Forth programs compile to templates interpreted by the batch
runtime; this assessment does not assume each program becomes specialized Wasm.

Two workloads include staging and public output collection:

- Contact extrapolation computes x + vx * age and y + vy * age for 1, 4, 8 and
  12 contacts. The public schema's 64-parameter limit permits 12 five-argument
  contacts. Expected positions come from the game's existing estimateAt.
- Coordinate transforms multiply a 2-by-2 matrix by 4, 8, 32 and 64 points.
  Expected positions come independently from the vendored Three.js Matrix3 and
  Vector2. Matrices are limited to 64 in each dimension. Products and sums retain
  their prescribed order; FMA is not substituted for separate multiply/add.

Every output is compared bit for bit before timing and after each sample, with
changing inputs and a consumed result inside the timed loop. Each size warms
for 250 ms, then calibrates after warmup for approximately 100 ms per sample.
There are five samples in each of three fresh Node.js 24.22.2 processes, using
V8 13.6.233.17. The shared performance engine selects the median fresh process
and enforces CPU affinity. Compilation and module setup are separate from the
steady-state measurements; CPU and monotonic wall clocks are recorded separately.
The initial probe calibrated before warmup and produced inconclusive short
samples. Those observations are retained separately and excluded below.

Wall nanoseconds per complete invocation on one pinned CPU:

| Workload and count | Native JS | Batch | Batch SIMD |
| --- | ---: | ---: | ---: |
| Projection, 1 | 10 | 117 | 128 |
| Projection, 4 | 31 | 374 | 274 |
| Projection, 8 | 44 | 610 | 452 |
| Projection, 12 | 58 | 848 | 635 |
| Transform, 4 | 45 | 214 | 209 |
| Transform, 8 | 356 | 603 | 580 |
| Transform, 32 | 465 | 792 | 704 |
| Transform, 64 | 665 | 1,113 | 1,059 |

The same serial public API with a 12-CPU affinity allowance:

| Workload and count | Native JS | Batch | Batch SIMD |
| --- | ---: | ---: | ---: |
| Projection, 1 | 10 | 111 | 105 |
| Projection, 4 | 29 | 370 | 273 |
| Projection, 8 | 42 | 588 | 454 |
| Projection, 12 | 61 | 814 | 620 |
| Transform, 4 | 43 | 191 | 194 |
| Transform, 8 | 1,798 | 1,707 | 1,571 |
| Transform, 32 | 2,179 | 2,135 | 1,983 |
| Transform, 64 | 2,645 | 2,512 | 2,150 |

These are diagnostic observations, not accepted production performance anchors.
All corrected cases passed correctness, declared absolute budgets and the
existing sample-variation policy without a retry. The largest per-process
sample CV was 27.5%. The transform workload allocates typed result arrays and
behaves differently with a wider CPU allowance. Its modest SIMD advantage in
that setting does not demonstrate parallel game execution or a browser-frame
speedup. No pool, worker dispatch or raw ABI bulk binding was measured.

A separately served module worker in Chromium 157.0.8103.78 loaded both packaged
variants and verified projection and matrix outputs, without Node APIs or
console errors. A deliberately empty result failed the independent correctness
check; a module missing the public exports was rejected. Firefox, Safari and
cross-engine bit agreement have not been qualified by this assessment.

## Deterministic-math coverage still needed

The [published kernel inventory](https://github.com/pmarreck/core_math_wasm/blob/07aa7f8f638f4bbf04e4440aa64d997af717ec56/kernels.json)
has f32 sin/cos/exp/log and f32/f64 FMA. The batch transcendental words demote to
f32 before promoting their results to f64. The simulation needs binary64
sin/cos, atan2 and other partial/transcendental operations; the published API
does not provide a full replacement. A Wasm sqrt instruction alone does not
make sqrt a published batch operation. Preserve binary64 precision, existing
seeded RNG sequences, signed-zero/NaN compatibility and separate multiply/add
rounding until the planned numeric types deliberately change those contracts.

Revisit integration when f64 kernels cover the simulation's operations, or a
profile identifies a sufficiently large batch. Then qualify the actual Elm
worker boundary, cross-engine answers and complete patrol replays. Keep the
own-functions fallback described in numerics.md. Elm's ordinary application
code has no synchronous JavaScript FFI, so a library import alone cannot route
its compiled arithmetic through Wasm.

## Enhanced Forth follow-up, 2026-12-01

The owner's follow-up prompted a fresh packaged-API check of clean committed
revision 9beb03726fa41f8eabf165a533694ff02120b215, built through immutable Nix
Git inputs in both baseline and SIMD configurations. At the time of the
check, GitHub's default branch still reported the earlier 07aa7f8 revision;
9beb037 was available in the library's local checkout. The assessment did not
modify that checkout or publish its commit.

The new integer comparisons, bitwise operations, checked powers and bounded
control flow make substantially more programs expressible. Public API probes
passed both conditional branches, f64 selection, integer powers, a while loop
and an indexed loop. A single reusable program reproduced the patrol's actual
xorshift32 sequence using shifts, xor, masks, a counted loop and signed-state
conversion. For each variant, seven seeds and counts 0, 1, 4, 32, 128 and 256
produced 2,989 exact draws and final states across 42 cases. The independent
JavaScript oracle used the game's 32-bit shift semantics, including negative
saved states. The library's own random generators were not substituted.

This establishes useful expressiveness, not a measured speedup or integration.
No timing comparison was made for the new RNG program. The earlier projection
and transform timings remain observations of the earlier revision only.

The remaining obstacle for guarded floating-point geometry is unchanged:
the documented comparisons consume i64 values, while fselect consumes an
integer flag and two already computed f64 candidates. Through the packaged
compiler, f<, f>, sqrt, fsqrt, atan2 and sin64 were rejected as syntax in both
variants. Converting 0.1 and 0.2 to integers before comparing demonstrably loses
their ordering. The documented sin32/cos32/exp32/log32 still round through
binary32. These controls therefore do not supply the missing f64 domains or
transcendental precision by themselves.

Keep the production dependency deferred. Revisit for public f64 comparisons,
sqrt and the required f64 transcendental kernels, or a profiled workload large
enough to justify its complete worker boundary. Any integration must preserve
the patrol's saved RNG sequence and qualify the actual browser path.

### Library follow-up received, 2026-12-01 07:52 EST

The library agent reports that a complete six-step covariance forecast, keeping
its twelve matrix products per forecast inside the guest, benefits from SIMD.
Its separate one-CPU rerun of the 12-contact projection still favors native JS,
including comparisons with the raw ABI. These findings are compatible: the
workloads and amount of arithmetic inside the guest differ. These are reported
upstream findings, not new Quiet Depths measurements or accepted baselines.

The agent also reports that the pinned upstream source contains binary64
cr_atan2 and that exposing and qualifying it is underway. The proposed first
integration candidate is the recorded contact-bearing divergence at call 13.
Await the exact packaged revision, public ABI and qualification evidence; then
check that bearing before any full-patrol substitution. No dependency or worker math change has been made from this report.
Numeric-type work continues independently.

## Binary64 atan2 now available (2026-12-01 08:31 EST)

Published revision [f8349ccc](https://github.com/pmarreck/core_math_wasm/commit/f8349ccc4ce2796ef2c67c0176beb29d56f44d66)
adds the scalar cr_atan2(y, x) export and the batch atan2 word. This closes the
atan2 gap noted in the earlier assessments. Quiet Depths independently built
the exact committed scalar package through Nix, verified clean provenance and
zero Wasm imports, and consumed the public export without implementation imports.

The recorded witness has y bits c0877d9553fb9f75 and x bits 4091290ee4d9cf7f.
Our Node consumer returned bfe334e681d829bb from Wasm and bfe334e681d829bc from
native Math.atan2, reproducing the one-ULP discrepancy. Wasm's answer is the
one the upstream MPFR qualification identifies. Fifteen axis, signed-zero and
NaN-classification cases passed here too. This is a useful deterministic-math
result, not a newly measured simulation speedup.

The library agent reports all six packaged variants passing 33,367 directed
MPFR rows, including its pinned hard cases, 4,096 deterministic random pairs
and this witness. Its actual 1,962-call replay probe used the shipped worker
from Quiet Depths a148d7c and a temporary worker-realm override. Sharing atan2
removed its same-input atan2 mismatches, but the first world divergence remained
at call index 4: a contact y coordinate and its fix differed by one ULP. The
trace then found 74 sine and 42 cosine differences for identical arguments.
Binary64 sin and cos are being qualified upstream next. Those browser/replay
results are upstream reports; the direct Node consumer result above ran here.

The [public ABI contract](https://github.com/pmarreck/core_math_wasm/blob/f8349ccc4ce2796ef2c67c0176beb29d56f44d66/docs/scalar-contract.md)
also documents a tiny-angle fallback guard that can trap outside its certified
domain or if its bounds do not resolve rounding. Game integration must qualify
the actual input domain and failure behavior as well as full replay agreement.
The isolated witness does not establish a total f64 replacement.

No production dependency or game math override was added. Reassess the complete
worker boundary when the next exact packaged trig revision and replay evidence
arrive; preserve the remaining precision, numeric-type and replay constraints.

## Shared binary64 trig replay result (2026-12-01 08:43 EST)

Published [7c0424da](https://github.com/pmarreck/core_math_wasm/tree/7c0424da53c1738d198b2e353cfc7d96f7f23cf4)
now exports import-free scalar cr_sin, cr_cos and cr_atan2. The library agent
reports its full gate passing 33,367 atan2, 8,300 sine and 6,598 cosine MPFR
comparisons on each of six builds.

Its shipped-worker experiment, still on Quiet Depths a148d7c, now matches all
1,962 recon replay calls between Node 24.22.3 and Chromium 158.0.8127.36 when
all three functions are shared. Both final world digests are 2crsisr3cld, with
zero replay errors. The native baseline diverges at call 4. This evidence is
for one recording and those runtimes, not every patrol seed or every remaining
transcendental function.

Reported warmed wall medians after two warm-ups and five measured replays in
one worker per mode are 4.101 s native versus 4.458 s shared in Node, and
4.018 s versus 4.165 s in Chromium. Tracing, per-call hashing, module loading
and recording decoding are outside those trials. These are upstream diagnostic
observations, not Quiet Depths performance anchors; they show a determinism
benefit with some replay overhead, not a speedup.

Quiet Depths independently built the exact 7c0424da package and consumed its
public scalar ABI in Node 24.22.2 and a separately served Chromium
157.0.8103.78 module worker. The recorded atan2 witness agrees in both Wasm
instances while native Node differs by one ULP. Axis, signed-zero and nonfinite
classification checks for all three functions pass here. The full current-game
replay under shared trig has not yet been rerun here, and no production math
bootstrap or dependency has been installed.

The next concrete integration candidate is this pinned scalar package, one
instance per realm, installed before compiled Elm captures Math functions.
Qualify the current shipped worker first. Preserve existing historical replay
oracles: play-recording.ts already keys them by mathFingerprint and addOracle
adds another math context. Main-thread geometry, worker startup, isolated test
harnesses and VM contexts must use the intended provider consistently. A
synchronous generated bootstrap could avoid an asynchronous worker-startup
message queue, but that is a proposed implementation choice, not completed
code. Retain license notices and qualify failures and startup costs. Keep the
universal determinism item open for the remaining native operations and seeds.

### Current-worker proof repeated here (2026-12-01 09:01 EST)

The candidate has now been rerun here against the current shipped worker from
the 5ef2c84 full gate. Real Node worker threads (24.22.2) and real Chromium
157.0.8103.78 workers ran the normal adapter and replayCalls. All 1,962 shared
trig calls agree on results, errors and world digests at every call, ending at
2crsisr3cld. The native negative control diverges at call 4. The shared trace
SHA-256 is fb45c6008d2353367488be2f7758aa2435f598c34865dbfe10926e0a9d766bde.
This is a tested synchronous-bootstrap prototype; production remains unchanged.

### Optional paired trig follow-up (2026-12-01 09:13 EST)

The library agent supplied public revision
[d24bf34b](https://github.com/pmarreck/core_math_wasm/blob/d24bf34b5d545a751cd3c1acce338d4df7a411ad/docs/scalar-contract.md#binary64-paired-sine-and-cosine).
Its scalar and batch modules add cr_sincos and cm_sincos64_buffer. Cache the
scratch address per instance, call cr_sincos(angle, address, address + 8), and
read both binary64 cells, sine then cosine, before another use of the scratch.
The public artifact and complete local gate are reported verified upstream;
this revision has not yet been qualified by the current game consumer.

On 239,299 same-angle pairs from recon, reported one-CPU warmed medians are
116.9 ns separate versus 94.7 ns paired in Node and 117.9 versus 97.3 ns in
Chromium, with bit-exact outputs relative to separate Wasm. A three-site
compiled SurfaceMotion experiment retained all replay calls and digest
2crsisr3cld. Alternating-order full replays report smaller/noisier native versus
shared wall gaps than the earlier fixed-order observation. Treat those older
wall gaps as diagnostic, not a stable overhead estimate. The narrower paired
win is relative to separate deterministic Wasm calls; it is not a whole-game
beat-native result.

First install and qualify the separate shared functions on the current game.
The paired API is a later measured optimization candidate; do not silently
introduce fragile compiler-output rewrites merely because the experiment did.

### Seven recordings on the public hard-case revision (2026-12-01)

The packaged scalar module at
[eee0662](https://github.com/pmarreck/core_math_wasm/commit/eee0662eb981f8cfe5112c698c1bfe7f11e0de67)
was tested here with the shipped 5ef2c84 worker. The probe installed only
binary64 sin, cos and atan2 in each worker realm and compared results, errors
and every call's world digest on Node 24.22.2 and Chromium 157.0.8103.78.

| Recording | Matching shared calls | First differing native call, zero-based | Shared final digest |
| --- | ---: | ---: | --- |
| Recon | 1,962 | 4 | `2crsisr3cld` |
| Survey | 2,431 | 629 | `20u2v4tum4` |
| Tiebreaker | 1,892 | 108 | `1z2eptx6w3l` |
| Big Kahuna | 2,097 | 79 | `10jw8vfbw4` |
| Wolf in the Henhouse | 783 | 84 | `12tg3u4f8f` |
| Sneaky Seamen | 2,122 | 5 | `13of7c1vkvs` |
| Surface Rescue | 849 | 24 | `tac05hn8b5` |

There were zero shared replay errors in the 12,136 matched calls. The public
contract reports 7,787,966 hard, boundary and random binary64 cases across
seven exports. It still describes a possible atan2 trap when its certified
fallback cannot resolve rounding. Before shipping the scalar provider, ask
for trap-free behavior on finite inputs, or document a precise supported range
that the host can enforce. Then verify the actual startup path, replay oracles
and browsers with the pinned artifact. The additional inverse trig kernels
and paired sincos can be adopted separately. Prioritize binary64 powers and
exponential functions if later replay traces show those operations diverge.

### Recoverable scalar atan2 (2026-12-01)

Published [ef6544c](https://github.com/pmarreck/core_math_wasm/commit/ef6544ca716073ec4cab6007fe55bc4c64fee4e3)
replaces the remaining rounding trap with a NaN result. For two finite operands,
NaN means rounding could not be certified. The normal scalar ABI retains
NaN propagation for exceptional inputs. The batch API can report an explicit
`unresolved_rounding` error, but the game's current candidate uses scalar calls.

An independent consumer built both the normal package and the upstream forced
failure artifact at that exact revision. All 25 known guard operand pairs
matched the previous certified results in the normal package. All 25 forced
failures were recognizable and followed by a successful call on the same
instance. Recon and Wolf in the Henhouse also matched across Node and Chromium
on the newer 2e0e734 game worker, for 2,745 calls total with the same final
world digests and zero replay errors.

The scalar package now supplies the failure signal needed for a production
attempt. The game-side work is to test its real bootstrap and ensure a failure
for finite operands reaches the player through the worker error path before a
patrol snapshot is accepted. Preserve earlier replay oracles and exercise an
injected failure. Additional scalar kernels can follow replay evidence.

### Full recorded corpus on the checked hull worker (2026-12-01)

The public ef6544c package and current 227ddd8 shipped worker matched every
call in all 17 recorded patrols between Node 24.22.2 and Chromium
157.0.8103.78. The probe compared result, error and full world digest at each
of the 25,080 calls. There were zero shared-math errors. The native-math
control diverged on 13 recordings. Both modes used the production worker
relay and adapter. The shared mode used an experimental worker-local
bootstrap for sin, cos and atan2 only.

This qualifies the candidate against the whole existing replay corpus for
those two runtimes. The production startup and deliberately induced worker
failure path remain integration work. These checks used the existing
recordings and did not write production oracle entries.
