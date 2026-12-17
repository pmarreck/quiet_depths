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

### Reusable program and worker timing (2026-12-01)

The optimized scalar, batch, and batch SIMD artifacts from
[6a85eed](https://github.com/pmarreck/core_math_wasm/commit/6a85eed901e742190a1c50d99857889b4403e3a2)
were measured with Node 24.22.1 on Linux amd64 and a Threadripper 3990X. The
scalar Wasm file was byte-identical to ef6544c. The worker came from 227ddd8.
Recon, Big Kahuna and Sneaky Seamen supplied the
sampled trig operands and the boat inputs for projection and movement. Each
kernel case used nine interleaved samples after four warmups, each processing
49,152 inputs, with exact result checks outside timing. Both one- and twelve-CPU
affinities were measured. Each program ran serially in its own instance.

The table gives single-core wall-time medians in ns per input. Each program
compiled once and reused its handle. Program timing includes binding changed
arguments, executing, and reading every output. The movement case runs all
128 steps in one guest invocation and returns both final coordinates. All
paired and program results matched the scalar Wasm or native arithmetic
reference exactly.

| Workload | Native JS | Scalar Wasm | Dedicated `sincos` | Baseline raw program | SIMD raw program | SIMD JS wrapper |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Sine and cosine | 39 | 129 | 119 | 189 | 224 | 246 |
| Boat position projection | 69 | 190 | 138 | 290 | 319 | 371 |
| Two coordinate additions | 21 | | | 132 | 115 | 141 |
| 128 movement steps | 131 | | | 3,595 | 4,736 | 4,812 |

With fixed operands, the raw baseline's `sincos` program took 108 ns with a
bind on every call and 68 ns pre-bound. The dedicated export took 18 ns on
that same input. The 128-step program moved from 3,810 ns to 3,775 ns, within
the sample spread. Removing the bind helps the short call. Interpreter work
dominates the longer recurrence. SIMD pairing sped up the separate coordinate
additions by about 13% in the raw path, which still cost more than the native
additions. The serial loop and trig kernels do not get that arithmetic pairing.

Grouping independent angles reduced the program overhead per angle. One
reusable program accepted 32 angles and returned 64 exact results. It took
138 ns per angle through the raw baseline ABI, versus 137 ns for separate
scalar calls and 119 ns for direct `sincos`, on one CPU. The same program at
four and 16 angles took 170 and 151 ns per angle. This reached scalar parity
on the measured inputs, with the direct paired export still the fastest Wasm
path.

The full worker computation used the same optimized simulation and relay with
synchronous harness ports. Timing sums command processing and excludes worker
startup, browser IPC, UI updates and rendering. Each of the three replays had
one warmup per backend and seven alternating native/scalar pairs. The median
scalar/native ratios on one CPU were 1.020 for Recon, 1.034 for Big Kahuna and
1.074 for Sneaky Seamen. The corresponding twelve-CPU-affinity ratios were
1.015, 0.945 and 1.028, with substantial noise in that cohort. All three shared
trig final world digests matched the earlier candidate. These measurements
support scalar trig for determinism at a modest cost on the measured worker.
The boat projection favors the dedicated paired export when both outputs are
needed. The tested parameterized programs and recurrence remain experiments.

A headless Chromium 157 replay of Recon used the actual Web Worker and page
adapter. Five paired timings included message round trips and excluded worker
startup and rendering. The median scalar/native ratios were 0.994 with one
CPU available and 1.064 with twelve. Individual ratios across both cohorts
ranged from 0.809 to 1.229, so the browser sample cannot resolve a small cost.
The shared result again had the expected final world digest.

### Additional binary64 world math (2026-12-01)

[5664173](https://github.com/pmarreck/core_math_wasm/commit/5664173db2f94f253ec686f06683b4a1ec46a79f)
adds a candidate for the frequently called two-component norm. On 14,141
sampled finite pairs, `cr_hypot` differed in 4,137 result bits compared with
the actual compiled Elm helper. The uninstrumented compiled Elm helper took
70 ns per pair, versus 106 ns for Wasm on one CPU. The first probe timed a
reference with the operand recorder attached, which inflated the Elm cost.
Substituting the kernel with shared trig changed
exact world digests from call index 4 in each of the three replays. The
sampled boat positions, depths and hull values matched. Qualify the full
world and cross-engine results before adopting this implementation. The
sampled patrols did not exercise Elm's cube-root path. Inverse tangent did
execute, with six differing results out of 761 sampled and a higher kernel
cost in this probe. The integration candidate remains scalar `sin`, `cos`
and `atan2`, with the dedicated `sincos` as a follow-on optimization.

[3ac66f8](https://github.com/pmarreck/core_math_wasm/commit/3ac66f8c1a34dde0dacd5dab35a12cab0db976ff)
also exports `cr_exp`. The three patrols used the existing Elm exponential
339,438 times. On 14,759 finite sampled operands, the uninstrumented Elm
`e ^ x` helper took 39 ns per call versus 67 ns for Wasm on one CPU. The two
implementations returned different bits for 11,460 inputs. Recon's first world
digest difference came at index 1746 when shared exp joined shared trig. Big
Kahuna and Sneaky Seamen kept their exact world digests across every call.
The sampled boat position, depth and hull stayed identical in all three. The
recordings did not exercise `expm1`. Keep the current exponential for this
integration attempt and qualify shared exp separately if later seeds require it.

### Trig replay after the cooldown changes (2026-12-01)

The optimized worker from 192d292 and `ef6544c` shared trig again matched all
25,080 simulation calls across all 17 recordings in Node 24.22.1, Chromium
157.0.8103.78 and Firefox 160.0.1. The comparisons covered results, errors and
world digests. Every final digest matched the prior shared-trig result. The
native control diverged from Node on 13 recordings in each browser. The worker
SHA-256 was `4bf61cbcc1dbdb6ea73fbd32acb392b2fbcc26a5a73ad6aea74e6f5da9fb8556`.

### Optimized binary64 hypot and exp (2026-12-01)

On the recorded inputs, the CORE-MATH team's paired Linux timings put
`cr_hypot` at 55.9 ns against Elm's 71.7 ns and `cr_exp` at 36.8 ns against
41.8 ns. On M4 Max, `cr_hypot` improved from Elm's 38.0 ns to 25.6 ns while
`cr_exp` took 18.3 ns against Elm's 16.0 ns. These figures measure scalar
calls. [Benchmark and rounding checks](https://github.com/pmarreck/core_math_wasm/blob/927cef68b9d68bab27fb3e2e07238894506715be/docs/boundary-benchmark.md#faster-binary64-hypot-and-exp)

The scalar package at `927cef6` matched all 25,080 calls across 17 records on
the same worker and runtime versions as the cooldown check. Both the
trig-only control and the configuration adding `cr_hypot` and `cr_exp`
matched across Node, Chromium and Firefox. The two configurations produced
different exact replay data in 13 recordings, starting at call 4 in Recon
and Seek and Destroy. Version the math provider for replay and measure
complete worker cost before enabling the extra kernels in production.

### Selective binary64 package and rollout qualification (2026-12-01)

The worker built from `802da31` was qualified with
[`58b9d13`](https://github.com/pmarreck/core_math_wasm/commit/58b9d134df7ece5f080aed26711faf408ea242df).
Alongside `sin`, `cos`, `atan2`, `hypot`, and `exp`, the candidate
routes `tanh`, `expm1`, `cbrt`, `atan`, `asin`, and `acos` to the
library inside the worker. There is currently no `acos` call in the Elm
simulation. A production package can omit that export. The worker still
uses Elm's compensated three-operand norm.

Both the full package and the selective build matched all 25,080 replies,
errors and world digests across 17 recordings in Node 24.22.1, Chromium
157.0.8103.78 and Firefox 160.0.1. The selective build matched the full
build's trace hash on every recording. There were no shared-math command
errors. The narrower five-kernel provider also agreed across those runtimes,
and the expanded provider changed results on 14 of the 17 recordings.
The selective build subsequently matched all 25,080 calls and final world
digests in Linux WebKitGTK 2.54.2 using MiniBrowser. Safari on Apple
hardware still needs a check.
Synthetic diesel-assist, fuel-leak, fuel-fire and deep-dive cases matched
between the two builds and included 92 calls to `cbrt` and 60 to `expm1`.
The selective build preserved all 472 frozen lamp readings, including 20
calls through the checked `asin` domain.
Another 2,200,585 comparisons over raw binary64 patterns, domain samples and
edge cases matched, including signed zeros.

| Wasm build | Bytes | Gzip bytes |
| --- | ---: | ---: |
| Full upstream package | 1,242,751 | 586,678 |
| Export pruning after compilation | 976,039 | 478,661 |
| Linking only the 11 selected functions | 101,899 | 47,096 |

The selective Nix experiment compiled the same upstream sources and patches
with the same flags, kept the Zig `atan2` fallback, and omitted unrelated
exports and root imports before linking. Its SHA-256 is
`236a01f8496a11e8cdf7a0cef0dc5aa74e88f182ddf63640157d8f55be69e2b0`.
It imports nothing. All eight existing Chromium checks passed on the actual
game page with the selective worker and a separate Wasm asset served with
`application/wasm`. In a separate local cold-start test with 15 interleaved
samples per mode, median time to the worker's order-fields reply was 31.6 ms
native, 43.6 ms with the selective module embedded, and 45.3 ms with the
selective module fetched.

The Chromium offline prototype served the separate Wasm asset with
`application/wasm` and included its digest in the site's offline manifest.
After the service worker cached and took control of the page, the test
disabled the local server's responses and successfully reloaded and resumed
a saved patrol without a network request. The tested upstream Nix flake
exposes packages on x86-64 Linux. A production integration also needs a
pinned artifact reachable from the game's ARM Linux and macOS builds.

In the Node dispatch benchmark on a Threadripper 3990X, seven interleaved
samples per mode followed two warmups. Expanded Wasm changed median paired
worker time by −5.4% on Recon and −1.6% on Seek and Destroy at one-CPU
affinity, and by +2.8% and +3.0% at twelve-CPU affinity. Individual pairs
varied. The case for adoption is cross-runtime reproducibility.

A real-worker failure probe forced finite-input `atan2` to return NaN in
an active step. The relay sent only a command error, kept the last accepted
patrol digest, and refused subsequent commands on that worker. On the
original page, the same reply caused repeated rejected steps with no
player-facing error. A page regression now refuses a single active frame
and checks that the reload prompt appears, the frame loop stops, and the
last autosave can be resumed. The selective worker with the repaired page
also passed that end-to-end failure probe in Chromium, with one refused
frame and zero unhandled rejections. Before enabling the provider, wire
the tested guard into the production worker. Pin the package and its
selected exports. Bind the provider identity to new saves and recordings
so repeats can pick the original provider and retain historical oracles.
The worker handshake can report the provider, including the Wasm digest,
independently of the page's native math fingerprint. Verify the production
asset works after an offline installation and in Safari before enabling it by
default.
The original recordings and their oracles were left intact.

### Portable upstream scalar package (2026-12-01)

CORE-MATH ships a supported `lib.mkScalar { inherit system; symbols = ...; }`
builder at `8596a7c5045116020b74f021dec6140bc4adee6c`. The library agent
reported the same Wasm SHA-256 on x86-64 Linux, Arm64 macOS, and Arm64
Linux under QEMU for the 11 selected symbols:
`27708011ad93b7b86ee7018796f966325a557588ca1b6296c7dc6cb2cf9ab908`.
The module is 101,899 bytes raw and 46,507 bytes compressed on Linux.
The agent reported all 2,200,585 comparisons matching the full upstream
module, including on Arm64 Linux Node. The package includes the compiled
module, selected export and source provenance, and the license notices.

This provides a package for all three game build targets. Requalify
the new pinned bytes in Quiet Depths before deployment.

### Production integration ordered 2026-12-02

The owner directed the game to use the pinned provider for all of its
platform-dependent math and authorized GitHub Pages publication when
verified. The library maintainer supplied revision
`f8a2fa319c27b577a3bf7e7e4cde505257918e14`. Quiet Depths uses the public
`lib.mkScalar` builder and ships its asset, inventory, provenance, and
licenses. [Integration guide at the pinned revision](https://github.com/pmarreck/core_math_wasm/blob/f8a2fa319c27b577a3bf7e7e4cde505257918e14/docs/llm-integration.md)

New patrols record the Wasm digest. Restoring an older untagged patrol
uses the original native Elm worker. Tagged patrols require their exact
provider. Recordings carry the provider on creation and restoration, so a
session that opens patrols from different providers remains reproducible.

The page, render calculations, and new patrol worker link the listed
binary64 kernels. The three-argument norm composes binary64 `hypot` in
argument order, and square root uses WebAssembly's `f64.sqrt` instruction.
Ordinary IEEE arithmetic and integer operations keep their existing
expressions. This leaves game rules in Elm while giving another language
the same available numerical primitives and replay inputs.

The packaged provider digest is
`545cf90905125a282b7e13385ecfebbf450d8e5e90474d65f8d4e1de2578a060`.
The linked scalar payload is 282,927 bytes. The canonical game gate passed
1,118 Node tests and 11 Chromium checks, including packaged Node–Chromium
reply comparison and offline resume. A separate run through the packaged
worker matched all 25,080 calls and world digests from 17 patrol recordings
in Node and Chromium. A controlled uncertified compass angle caused the
worker to return only an error and refuse further commands. WebKitGTK 2.54.2
started a patrol and resumed it with network responses disabled.

### GitHub Pages deployment

GitHub Pages deployed `r584-895159` on December 2, 2026. Both Mechatron
targets passed for `8951592`. The public site reports the verified release
commit and upstream CoreMath pin. Its Wasm bytes match the qualified digest
and are served as `application/wasm`. Its game math module and simulation
worker match the qualified local package byte for byte.
[GitHub Pages workflow](https://github.com/pmarreck/quiet_depths/actions/runs/46984954412)
[Live build provenance](https://pmarreck.github.io/quiet_depths/build-provenance.json)
[Live CoreMath provenance](https://pmarreck.github.io/quiet_depths/core-math-provenance.json)

On the public site, Chromium matched all 47 Node worker replies, started
a new tagged patrol, and resumed it with the browser offline. The same
release carries the completed December 2 playtest fixes. Startup and
offline resume on Apple Safari remain an open verification item.

### Upstream scalar and Worth updates, December 2, 2026

Upstream `a42bfbe` added built-in `cm_sqrt64` and `cm_sqrt32` to selected
scalar packages, plus typed Worth compilation. `d1673cf` improves that
compiler's paired sine and cosine calls. The binary64 square-root export
uses the same Wasm instruction as the game's separately instantiated
square root. The game's replay codec already encodes NaN and negative
zero explicitly in JSON. It can keep the existing format and oracles.
[Upstream square-root contract](https://github.com/pmarreck/core_math_wasm/blob/d1673cf5ade2fef8e882e9b4d977666511d7a5da/docs/llm-integration.md)
[Worth direct compilation](https://github.com/pmarreck/core_math_wasm/blob/d1673cf5ade2fef8e882e9b4d977666511d7a5da/docs/batch-runtime.md#compile-small-programs-to-a-direct-wasm-function)

Upstream reported 6,140 bit-identical boat projections from a compiled
Worth function and a JavaScript wrapper using the same paired CoreMath
kernel. Warmed Node medians for the compiled projection improved from
171.5 to 129.4 ns on Linux and from 71.0 to 55.5 ns on M4 Max. The scalar
wrapper took 78.4 ns and 43.9 ns respectively. These are upstream timings
without Elm, compilation or startup. Keep the scalar path for now. Profile
whole worker calls and package startup before adding a Worth artifact.

Quiet Depths built the immutable `d1673cf` scalar package with the same
16 selected kernels. In Node, all 16 operations and the built-in square
root matched the released answers on 50,169 inputs per operation. The
sample included signed zero, subnormals, infinities, NaN and seeded raw
binary64 patterns. The new payload is 282,970 bytes, up from 282,927, and
its SHA-256 is `7f65b68c6fa91009f7183c932b34f7aebf326a805ae57bd7d962dc9ee9ae73ce`.
This check exercised the scalar API on Node. The worker corpus and
browser qualification remain open for the candidate.

The runtime currently resolves the default Wasm digest and `native-elm/1`.
A different Wasm payload needs a new digest, and a simple repin would make
saves tagged with the released digest unavailable. Preserve that digest's
exact Wasm and adapter behavior as a lazy offline-capable worker before
replacing the default. Verify restoration, continuation and replay with
both digests in one session, and rerun the full recorded patrol corpus and
worker timings on the candidate. Keep the existing `pow` compatibility and
uncertified-angle behavior. The production pin remains `f8a2fa3` for this
assessment.

### Owner direction for authoritative world math, December 2, 2026

All floating-point arithmetic affecting the authoritative world belongs in
CoreMath to support bit-exact replays and eventual multiplayer lockstep.
Build reusable Worth programs for whole calculations so rounding and the
order of operations stay in one place. CoreMath's agreement with its C
reference remains a requirement. Three.js remains responsible for its
render-only mathematics.

The owner retired the proposal to bundle old Wasm providers. A save is a
world snapshot. Its Wasm digest identifies the producer, and the current
provider can continue a snapshot that the current Elm schema accepts. A
command recording separately contains result and world-state oracles. A
CoreMath recording can be checked with a newer CoreMath build against its
original oracle. Differences in commands, rules, evaluation order or
numeric results can still change an exact replay.
The packaged site now has one simulation worker. The native implementation
is retained in the test and tooling outputs for the historical oracles.

Upstream `3f166d2` accelerates paired sine and cosine. The maintainer reports
exact agreement with independent MPFR and pinned native C on 167,288 inputs
across six Wasm builds. The first game increment uses that revision's
selected baseline Worth build and compiles the horizontal projection once
per worker, taking position, heading, speed and elapsed time as inputs.
The full authority conversion also needs the other coordinate transforms,
dynamics, contact estimation, environment and their numerical helpers.
[Upstream paired kernel update](https://github.com/pmarreck/core_math_wasm/commit/3f166d20c75e809e6baa0e43e656c8ca90c48d8f)

The candidate packages one 629,879-byte Wasm module. Both horizontal
coordinates matched the scalar reference on 8,193 input sets, with
negative headings, reverse movement and zero elapsed time included. All
25,080 calls and world digests across the 17 archived patrols matched both
between the released and candidate workers in Node and between the
candidate worker in Node and Chromium. Chromium resumed a snapshot marked
with the released digest while offline, then saved with the active digest.
WebKitGTK 2.54.2 started and resumed the candidate offline. A new recording
made in Chromium passed replay through a fresh worker in the same browser
and checked against the previous release's worker under Node. The canonical
Nix suite passed all 1,118 Node tests and 11 Chromium checks for `80b74ea`.

The selected package's direct compiler currently declines `atan2`, `hypot`
and `cr_pow`. Their exact typed lowering and the floating comparison and
rounding operations were requested upstream. The world conversion is still
open. Multiplayer lockstep would also require fixed tick scheduling, a
shared initial world and ordered inputs.

### SIMD default and contact projection

Quiet Depths removed its `simd = false` override and uses upstream's default
SIMD batch package. The same revision emits byte-identical direct Wasm for
both horizontal movement and contact position extrapolation with either
package setting. In Node, the baseline and SIMD packages matched on 50,100
inputs per scalar operation and per projection. This comparison includes
signed zero, nonfinite inputs and seeded raw binary64 patterns. The same
build also keeps both projected contact coordinates inside Worth, retaining
multiplication before addition. The selected SIMD module is 648,991 bytes
raw or 241,953 bytes with gzip level 9, up 19,112 and 7,833 bytes respectively.

All 25,080 calls across 17 recorded patrols matched between the baseline
build and the SIMD candidate in Node. The candidate's results also matched
between Node and Chromium on the same corpus. Linux WebKitGTK started and
resumed the SIMD candidate offline.

An interleaved Node 24.22.1 measurement of the same direct projection
functions used seven pairs in each of three fresh processes at one CPU and
at twelve CPUs. The median paired wall-time changes with SIMD were +1.24%
and +0.12% for vessel movement and −2.75% and −1.48% for contact projection.
CPU time tracked the paired wall results. The movement changes varied in
direction between processes. These are diagnostic timings of warmed calls
with consumed, checked outputs. They exclude startup, worker message
transport and rendering. Identical emitted programs give no evidence that
SIMD accelerated either projection.

Upstream acknowledged direct binary64 `atan2`, `hypot` and `pow`, including
certification-failure controls and buffered multi-value returns. Planned
comparison, negation, rounding and remainder words are still awaiting a
verified revision. Use the game's existing rounding and signed-remainder
rules when binding them. In particular, nearest-even is a distinct rounding
rule from the game's JavaScript `round` behavior at half-integers.

### Direct binary kernels and range programs

The `4216c22` pin exposes direct binary64 `atan2`, `hypot` and `pow`, with
recoverable certification-failure behavior. The packaged API matched the
corresponding scalar exports on 8,192 cases per operation, and ordinary
power domain NaN remained a value. [Upstream change](https://github.com/pmarreck/core_math_wasm/commit/4216c22e86af694450d15fa79e0af2ad57a795f9)

The worker now compiles 2D range and 3D separation so coordinate subtraction
and norm evaluation happen together in Wasm. The 3D program preserves
`hypot(hypot(dx, dy), dz)`. The remaining operations and their data flow
are in the [trig and transcendental inventory](world-math-inventory.md).

The preceding SIMD worker and the new worker matched on all 25,080 calls
across 17 recorded patrols in Node. The new worker also matched the same
corpus in Node and Chromium. Linux WebKitGTK started and resumed the new
package offline. The complete Nix gate passed 1,118 Node tests and 11
Chromium checks.

### 3D Essentials package and direct vessel response

CoreMath `9ca169c` adds direct typed lowering for `asin`, `atan`, `expm1`,
`tanh`, `acos`, `tan`, `log2` and `log10`. Quiet Depths uses its
`3d-essentials` preset with upstream’s default SIMD setting. One cached
module serves the patrol worker and the page, whose shared adapter also uses
presentation kernels. Upstream’s smaller f64-only `3d-world` preset needs a
worker-specific kernel binding and a separate plan for the page’s kernels.
[Upstream release commit](https://github.com/pmarreck/core_math_wasm/commit/9ca169cbd6a28d67d85e9278cffa3c3b637a9942)

The Wasm payload shrank from 653,888 to 546,838 bytes, or from 243,532
to 218,815 bytes at gzip level 9. In Node, 50,225 inputs per operation
matched the previous package on the shared binary64 API. The eight new
direct kernels matched their scalar exports at both precisions on the
same number of inputs, including signed zeros, subnormals and nonfinite
values.

GitHub Pages negotiates gzip for `application/wasm`. The preceding public
build transferred 125,391 bytes with gzip and 282,927 bytes with identity.
The decompressed response matched the published Wasm digest.

The patrol worker compiles the rudder yaw and dive-plane flow equations once
at startup. Each keeps the speed division, `tanh` and the original
multiplication order in a single Worth function. Elm still owns the
conditions for applying steering and plane authority.

The previous and current packaged workers matched all 25,080 calls and
world digests from 17 archived patrols. The current worker also matched
that corpus between Node and Chromium. Linux WebKitGTK 2.54.2 started and
resumed offline. The complete Nix gate passed 1,118 Node tests and all 11
Chromium checks. The verified module SHA-256 is
`b3e9446e7029db376b0e420dfa538d4e3cbda2aabb3a96b750a9f3f07078b151`.

The direct compiler still needs floating-point comparisons, signed
remainder, and rounding and negation words. Continue migrating straight-line
kernels where the supported instructions preserve existing evaluation order.
The upstream bulk SIMD work can improve independent rows within a call once
it is available. Its prototype timings keep the output inside Wasm and
measure neither the Elm boundary nor a complete tick. The current
single-row direct compiler emits scalar code.

### Bulk contact projection

The first candidate for bulk Worth SIMD is contact extrapolation. The row
contains east and north position, east and north velocity, and fix age. The
two outputs are `x + vx * age` and `y + vy * age`. Keep multiplication and
addition separately rounded and return contacts in input order. Gather
only usable fixes. Retain existing readings for missing or invalid fixes.
The upstream API needs a pinned release before game integration.

Compare direct-per-contact, forced scalar rows, and automatic SIMD at 0,
1, 2, 3, 4, 8, 12, and 32 contacts. Include column packing from the game's
data, output gathering, realistic fix ages, odd tails and reusable buffers.
The packed worker replay and end-to-end measurement decide whether and
where bulk calls pay off. The published array API uses two f64 lanes on
engines with standard SIMD. The lane count and timing of the prototype
are not evidence about the complete worker.

The upstream agent has the real contact program and the remaining direct
operations requested for the full world migration. These include ordered
comparisons and predicate selection, signed remainder, absolute value,
negation, and rounding with the existing ties-toward-positive-infinity
behavior. The open world-math item also requires migrating existing
arithmetic call sites after those words are available.

Upstream qualified `49c3324` on Linux and M4 Max. At 8,192 points, its
3D rotation took 3.11 ns per point in SIMD rows, 4.21 ns in scalar rows
and 92.64 ns with one direct Wasm call per point on Linux. The M4 Max
times were 1.84, 2.45 and 45.01 ns per point. The measurements include
copying reusable columns. [Upstream benchmark](https://github.com/pmarreck/core_math_wasm/blob/d4a9dd195b6b89526b01eed7e1d239c74ee212c7/docs/boundary-benchmark.md#batched-worth-rotations)

Quiet Depths replayed 17 archived patrols and counted usable fixes at
24,902 distinct patrol-clock snapshots. The largest count was eight.
The local probe includes packing contact records into five reusable input
columns and gathering the two returned coordinates for each row. In three
Node 24.22.2 processes with 12 CPU affinity, the median complete-batch
times were:

| Fixes | Repeated direct | Scalar rows | SIMD rows |
| ---: | ---: | ---: | ---: |
| 1 | 48 ns | 682 ns | 678 ns |
| 4 | 142 ns | 773 ns | 756 ns |
| 8 | 280 ns | 878 ns | 868 ns |
| 12 | 450 ns | 1,096 ns | 1,050 ns |
| 32 | 1,205 ns | 1,867 ns | 1,758 ns |

The 12- and 32-row inputs resample the captured fixes. Both row paths
matched the direct results, including a zero-row call, odd tails, signed
zero, and nonfinite values. These timings are diagnostic. The one-CPU
cohort exceeded the profiling engine's variation bound. The 12-CPU
cohort has no accepted baseline. Keep the direct contact projection at
the observed sizes. The upstream agent has the measurements and the
smaller direct-pair experiment.

The sonar projection probe used the game's 384- and 512-sample scribbler
band tables and one common pose for each scan row. All paths matched
exactly across 128 poses at each width. At 512 samples, the 12-CPU-affinity
medians were 0.655 µs for the inline transform, 14.722 µs for repeated
direct calls, 1.009 µs for scalar rows, and 0.827 µs for SIMD rows. The
row API saved 18% over scalar Wasm rows. The inline transform remains
the faster presentation path. These diagnostic measurements include
reused column copies and exclude terrain and echo shading. Consider
batching a bigger calculation or using a lower-overhead buffer boundary
before changing the renderer.

### Row compiler pin and diesel-electric assist

The game pins CoreMath `49c3324` and keeps the shared 3D Essentials package.
The single 553,368-byte Wasm module has SHA-256
`4945e62d94019e29c8d6eaeb2a1299eacaedbd63506e4282494bf8a7aa067f8c`.
Its shared scalar operations matched the previous package on 50,225 cases
per operation. The compiled binary64 assist function computes the electric
contribution, both cubic powers, their sum and the cube root once per call.
Elm continues to select propulsion modes and apply the speed and battery
limits.

All 25,080 calls and world digests from 17 archived patrols matched both
the previous packaged worker and the new worker between Node and Chromium.
The packaged API matched 4,656 binary64 scalar and SIMD row results on each
of Chromium and Linux WebKitGTK, including partial vectors and reused
arrays. Linux WebKitGTK started and resumed a patrol offline. The complete
Nix gate passed 1,118 Node tests and 11 Chromium checks. Apple Safari
hardware verification remains open.

GitHub Pages deployed `r596-6502f2` with the two Mechatron checks green
for the same commit. The live Wasm transferred 222,102 bytes with gzip
and 553,368 bytes with identity. Both responses decoded to the qualified
digest. The live batch adapter, game math module, and simulation worker
matched the locally qualified package byte for byte. Chromium matched all
47 packaged Node worker replies against the public site and resumed a
patrol offline from a snapshot tagged with an earlier CoreMath digest.
[GitHub Pages deployment](https://github.com/pmarreck/quiet_depths/actions/runs/47054540874)

### Direct float controls for navigation and pressure

The `07e2b99` pin makes signed remainder, IEEE predicates, selection,
min/max, finite checks and rounding available in direct binary64 Worth.
Use `fround` for the existing JavaScript tie-toward-positive-infinity
rule. `fnearest` uses ties to even. Both selections evaluate their
candidates before choosing, so Elm must continue to guard calculations
whose validity depends on the branch.
[Upstream direct float controls](https://github.com/pmarreck/core_math_wasm/blob/07e2b994c57ae98b367a7c48eb6fd93024a4b3d4/docs/batch-runtime.md#float-comparisons-remainder-and-rounding)

The worker compiles compass bearings, signed turns, heading wrap, hull
depth limits, pressure levels and the two pressure-risk thresholds at
startup. The angle programs preserve subtraction and degree conversion
order and use the existing worker refusal after a finite certification
failure. Elm retains the rules for when to draw from the seeded random
stream and apply the outcome.

The new controls matched seven JavaScript results on each of 65,860
binary64 pairs, including signed zero, subnormals, nonfinite values, and
rounding ties. The shared scalar API also matched 50,225 inputs per
operation against `49c3324`. A controlled direct angle failure suppressed
the world reply and made the worker refuse later commands. The new
Essentials module is 559,685 bytes.

The previous and current workers matched all 25,080 calls across 17
recorded patrols in Node. The current package also matched that corpus
between Node and Chromium. Linux WebKitGTK started and resumed an offline
patrol. The full Nix gate passed 1,118 Node tests and 11 Chromium checks.
The qualified Wasm SHA-256 is
`813e4753805dcc8914368fda01ee339d2eac4fc128c657b29aa71debcdd32987`.

The packaged-worker timing used 96 consecutive quarter-second steps per
sample in a seeded patrol, 128 warmup steps per worker, seven interleaved
pairs, and three fresh Node 24.22.2 processes with each affinity setting.
The median paired wall-time changes were +0.06% with one CPU and −1.44%
with twelve CPUs. The paired CPU-time changes were +0.09% and +0.06%.
The comparisons include Elm, worker transport and world updates. The
process medians varied in direction, so the diagnostic gives no
consistent speed change or accepted performance baseline.

The missing float words are now available. The remaining world-math
work is to move the numerical expressions still evaluated in Elm into
complete reusable programs and audit that coverage. Prioritize the
remaining propulsion and boat dynamics, sea state and terrain, then
contact and vessel rules. Preserve guarded calculations and match the
recorded evaluation order at each cutover.

The direct compiler still declines `to_float` and `to_int`. The
interpreter exposes both. The packaged API confirmed `not_lowerable`
on both typed direct signatures. The upstream agent has the request for
checked conversions, with the patrol's unsigned 32-bit random draw as
one use case. The Float-only calculations can continue in the meantime.

### Diesel and electric draw and wave response

The worker computes both energy draw rates as one Worth program. It
retains the cubic speed curves, the battery assist clamp and the fixed
loads. Another program combines the wave sums into the hull's depth,
pitch and roll. Elm still decides whether the hull is shallow enough to
respond to waves and accumulates the individual wave contributions.

Each program matched 8,193 independent scalar reference cases. All
25,080 calls across the 17 archived patrols still matched the previous
package and agreed between Node and Chromium. The full Nix gate passed
1,118 Node tests and 11 Chromium checks, and Linux WebKit resumed the
package offline. The same
whole-worker timing probe measured median paired wall-time changes of
−0.61% with one CPU and −1.21% with twelve CPUs versus `49c3324`.
The changes are small and this diagnostic has no accepted baseline.

The full corpus also matched between Node and Linux WebKitGTK 2.54.2.
WebKit compared each of the 25,080 replies and world digests before
verifying offline resume.

GitHub Pages deployed `r601-d73898` after both exact Mechatron targets
passed. The published worker, host adapter, and Wasm matched the tested
package byte for byte. Pages sent the 559,685-byte module in 225,528
bytes with gzip. The first public smoke test matched all 47 worker
replies and resumed offline, but a stylesheet request returned HTTP 503.
After all four live stylesheets returned the correct bytes, the complete
smoke test passed from a fresh Chromium profile.
[GitHub Pages deployment](https://github.com/pmarreck/quiet_depths/actions/runs/47115114501)

### Resident register frame sonar pilot

The local pilot uses CoreMath `30154ef` with the production sonar renderer.
Each scribbler profile keeps one compiled frame and one resident table of
band centers. Each scan writes its position, sine, and cosine into four
uniform slots. The original terrain and echo pipeline reads the projected
east and north coordinates from the Wasm views in pixel order. The full
probe runs the packaged `sampleLine` entry point, including wreck overlays.

Forty-eight poses came from four archived patrols. Node and packaged
Chromium each matched 91,392 coordinates and 43,008 output pixels.
The coordinate cases include signed zero. Deliberate corruption of the
resident coordinates changed a pixel, confirming that the renderer used
the returned columns.

The projection timing includes the pose writes and reads two results per
invocation. Complete-line timing includes the original scan setup and the
per-pixel reads. The Node 24.22.2 medians below use nine interleaved samples
in each of three fresh, single-CPU-affinity processes.

| Samples | Inline projection | Copying SIMD rows | Scalar frame | SIMD frame |
| ---: | ---: | ---: | ---: | ---: |
| 384 | 507 ns | 713 ns | 301 ns | 191 ns |
| 512 | 647 ns | 813 ns | 376 ns | 222 ns |

| Samples | Original full line | Inline columns with pilot consumer | Scalar frame | SIMD frame |
| ---: | ---: | ---: | ---: | ---: |
| 384 | 1.623 ms | 1.609 ms | 1.630 ms | 1.662 ms |
| 512 | 2.119 ms | 2.119 ms | 2.113 ms | 2.152 ms |

At 512 samples and twelve CPUs allowed, the projection went from 646 to
218 ns and the complete line from 2.073 to 2.130 ms. The corresponding
paired whole-line medians were 1.62% slower at single-CPU affinity and
3.35% slower with twelve CPUs allowed. These are diagnostic observations.
The affinity setting controls the CPUs available to the process. The
program runs on one thread.

Chart-depth evaluation was on 3,821 of 4,508 in-scan samples in a baseline
512-pixel V8 profile. A bigger terrain batch would need to cover ordered
trigonometry, exponential attenuation, and guarded comparisons. The two
binary64 frames reserve a combined 192 KiB with the API's three fixed
register banks. Optional bank selection would help consumers that own
many frames. These findings were sent upstream. The pilot code, raw
timings, and browser proof are under
`logs/core-math-production/register-frame-pilot/`.

### Worth conversions and batched sonar terrain

CoreMath `3e32af8` adds direct checked float/integer conversion, binary64-only
register frames, and ordered trig and `exp` in guarded frame programs. The
patrol now normalizes its unsigned xorshift word in a compiled program and
evaluates the surveyed inner shelf and both shoals as one compiled binary64
depth. The signed xorshift state and the order of the draw are unchanged.
The new build's module is 581,934 bytes with SHA-256
`fe271fd07b10a7e14b8eeb8a38bd7b7641fd24ba3804fadc40ea6a9e8cc0c95c`.
All 25,080 calls in 17 recordings matched the previous package. A second
comparison checked the exact serialization of each canonical world against
the previous package, including signed zero. The release candidate matched
Node replay digests in Chromium and Linux WebKitGTK. WebKit resumed an
offline patrol. [CoreMath guard and register API](https://github.com/pmarreck/core_math_wasm/blob/3e32af857135d5947813e8387286192dcd452cd9/docs/batch-runtime.md#run-worth-in-a-register-frame)

The scribbler now prepares both terrain queries for one line in resident
columns. Elm still draws the recorder paper and supplies a stable chart
description when the cache first sees a chart. Each width keeps a primary
frame and an offset frame. The primary shelf program uses SIMD when available.
Offset samples outside the beam skip their depth query. The guarded offshore
shelf, shore, and island stages are cached by chart and width, and a strip
entirely inside the surveyed shelf skips those stages. The four frames use
256 KiB of linear memory in total. The scalar reference and the authoritative
worker keep their existing chart interfaces.

The Chromium prototype matched 108,416 primary depths and 108,105 active
offset depths bit for bit, plus 43,008 scribbler pixels. Deliberately changing
the computed depths changed a rendered pixel. The two production packages
also matched 43,008 scribbler pixels and 10,176 painter pixels across 48
recorded poses. The retained site artifact check compares both widths with
frozen scalar outputs for the legacy chart, shelf boundaries, offshore water,
mainland, island and out-of-beam bottom, including the wreck overlay.

| Full line | Packaged Chromium before | Packaged Chromium batched | Packaged Node before | Packaged Node batched |
| --- | ---: | ---: | ---: | ---: |
| Survey (384 pixels) | 1.585 ms | 0.375 ms | 1.654 ms | 0.383 ms |
| Detail (512 pixels) | 2.085 ms | 0.454 ms | 2.140 ms | 0.459 ms |

The timings include scan preparation, both terrain samples, drawing the
complete strip and wreck overlays. They measure warmed scans across the
recorded poses. In Chromium one cold offshore scan per width took 9.1 ms
and 5.9 ms, including on-demand program compilation. A subsequent scan
at the same location took 1.3 ms at each width. Instrumentation observed no
recompiles across 100 warm lines. Raw pilot and production measurements are in
`logs/core-math-production/guarded-terrain-pilot/`. The CoreMath agent received
the measured result and feedback about reporting the missing `else` token
in register compile errors.

Chromium and Linux WebKitGTK returned the same 53,184 pixels from the
packaged renderer. The single-CPU packaged patrol step probe measured
a 2.2% lower median wall time and CPU time versus `07e2b99`. With twelve
CPUs allowed the three process medians varied from 9.8% lower to 2.2% higher
wall time. This is a diagnostic across a fixed seeded patrol.

An offline probe reused the same compiled chart stages with one lane for a
single-point query. It matched 3,296 points around recorded poses and around
the shore, islands, and shelf, plus 20 exact boundary cases. Single-CPU
process medians went from 1.8 µs to 0.21 µs on the inner shelf and 2.8 µs to
1.1 µs offshore versus the packaged scalar chart. This identifies a reusable
path for the authoritative worker's remaining offshore calculations. Its next check is
exact replay through the worker with a stable encoded chart and a compiled
frame held for the worker's lifetime.

### Binary angle arithmetic in Worth

Upstream `e8d6b81` adds explicit `wrap_add`, `wrap_sub`, and `wrap_mul`
for the unsigned 32-bit angle representation. The shortest-turn error
is the signed interpretation of the wrapped target-minus-heading word.
Either direction across an exact half-turn gives −180°, matching the
current steering convention. Ordinary integer arithmetic still reports
overflow. A register-frame guard missing `else` now names `then` and its
UTF-8 byte offset.

An independent check of the Nix-built 3D SIMD package matched the integer
reference for 8,256 operand pairs and an 8,192-step heading trace. All 19 current
patrol math bindings also matched the deployed CoreMath pin across 77,824
sampled calls. On the separate representation check, converting the 48
recorded headings to BAM and back changed every value, with a maximum
error of about 0.0000000393°. An integer replay gives exact agreement on
identical integer commands. Existing float recordings would need their
original heading path to retain their world digests.

The upstream two-result benchmark measured 42 ns for JavaScript integer
arithmetic, 48 ns for raw generated Wasm, and 219 ns through the public
BigInt adapter on Linux. M4 Max measured 22, 24, and 92 ns. Those timings
cover the heading update and error calculation only. [Upstream BAM benchmark](https://github.com/pmarreck/core_math_wasm/blob/e8d6b81b6b0abb633dbbba6e82c4021a6a9ff609/docs/boundary-benchmark.md#binary-angle-heading-updates)

### Fused steering experiment

The probe replaced the packaged worker's rudder/yaw/heading calculation
with one Wasm call, importing the same CoreMath `tanh`. It compared the
shipped worker, a fused floating-point control, and a fused BAM update.
The BAM worker exposes its heading as an exact degree value on the BAM
grid for the existing Elm model. The separate integer-kernel benchmark
passes BAM words directly, including the heading carried between updates.
Each tick depends on its previous rudder and heading, so this probe uses
scalar Wasm.

| Measurement | CPUs allowed | Shipped | Fused float | Fused BAM, degree interface | Fused BAM, integer interface |
| --- | ---: | ---: | ---: | ---: | ---: |
| Steering calculation | 1 | N/A | 150 ns | 144 ns | 128 ns |
| Steering calculation | 12 | N/A | 142 ns | 143 ns | 131 ns |
| Whole patrol worker tick | 1 | 1.600 ms | 1.614 ms | 1.578 ms | N/A |
| Whole patrol worker tick | 12 | 1.635 ms | 1.631 ms | 1.638 ms | N/A |

Each value is a median across three warmed Node processes. The whole-worker
probe ran nine interleaved 384-tick blocks per process, including worker
messages. The paired BAM wall-time medians versus the shipped worker were
0.43% and 1.29% lower, with process medians on both sides of zero in both
CPU settings. The whole-patrol effect stayed within run-to-run variation.

Across four archived patrols, the fused float control reproduced all 8,486
call results and world digests. Two runs of the BAM worker also matched
each other's results and digests. Against the float patrols, BAM changed the
world digest on the first moving step. The furthest divergence was 0.00000193° and 9.6 µm,
with the same call results and patrol statuses in these traces. In a
separate 4,096-update trace that stored headings as unsigned integers, all
373 JSON save/load round trips were exact, and Node, Chromium, and Linux
WebKit produced identical steering state bytes. That removes serialization
drift from BAM headings. The difference from the archived float trajectory
comes from rounding steering increments to whole BAM units.

The owner chose to keep floating-point headings and continue moving chains
of calculations into reusable Worth programs, especially when several points
or stages share data.

### Shared terrain frames and paired CPU trigonometry

Offshore point samples, seabed triangle samples, and the sonar strips use
the same compiled shelf, shore, and island stages. Intermediate depth, blend,
and island values stay in registers across stages. The triangle entry point
takes the three corners the caller needs and reads all three depths from one
frame. The authoritative worker retains its direct program for individual
points on the surveyed inner shelf. Each host supplies the same plain chart
description through its encoder, and the sampler compiles offshore stages on
the first use of a chart in each frame. This keeps Elm's record layout out of
the Worth code and gives a future host the same numeric interface.

Packaged Elm and game-authored browser code already get scalar CPU trig from
the shared game math provider. The same provider compiles and caches a paired
sine/cosine operation that consumes radians. The chart and sonar canvas use
that pair once per bearing, including when one bearing draws both a trace and
its contact mark. The historical replay fingerprint samples the native math
engine so it can identify the original provider. The GPU retains its own
shader arithmetic.

| Packaged renderer operation | Before | Shared register frames |
| --- | ---: | ---: |
| Point depth, offshore | 2.60 µs | 1.07 µs |
| Seabed triangle, inner shelf | 5.46 µs | 0.76 µs |
| Seabed triangle, shelf boundary | 6.82 µs | 1.97 µs |
| Seabed triangle, offshore | 8.09 µs | 2.58 µs |

The table uses single-CPU medians from three warmed Node processes, each
with nine interleaved samples. The twelve-CPU affinity run showed the same
shape. Paired trig matched the scalar kernels on 4,099 inputs (including
signed zero) and took 48 ns versus 144 ns for two scalar calls in a separate
single-CPU diagnostic. Complete seeded patrol steps were within run-to-run
variation. These are focused performance measurements, separate from the
whole-worker replay results.

All 25,080 archived calls and their canonical worlds matched byte for byte
between the old and new packages. Chromium and Linux WebKit matched the
Node replay, and the packaged Chromium rebuilt the same 53,184 reference
sonar pixels on an offline reload. The existing seabed outputs and both sonar
widths are checked against the earlier package in the site artifact test.

The hull response to waves is another sequential chain. Each wave's sine
and cosine feed its height and slope, then the fold accumulates heave,
pitch slope, and roll slope together. A two-stage register probe used one
lane per authored wave and matched the sums and the rendered pose on 384
inputs. With broadcast phase and heading inputs it took 1.88 µs per hull
sample versus 1.86 µs for the scalar loop in the single-CPU comparison.
Register-frame `sincos` is the next candidate. Both tested upstream pins
lower `sin` and `cos` as separate operations and declined the paired word.
The CoreMath agent has the five-lane reproduction, timing, and the request
to carry over the direct compiler's paired output order and exactness.
Upstream queued it after its integer work and plans to test the five-lane
tail and the same ordered wave sums.

Upstream `101d249` measured contact projection at 32 resident contacts.
The register frame and native JavaScript took 60 and 137 ns respectively on
one Linux CPU, and 31 and 56 ns on M4 Max, including reading both outputs.
When all five columns were refilled every tick, the first clear win over
JavaScript was at 64 contacts on Linux and 256 on M4 Max. The game's recorded
maximum was eight usable fixes. A game-side comparison should include the
actual fix updates and the independently clamped age of each fix. Keeping
unchanged position, velocity, and fix-time columns resident is the setup to
test against the existing direct calls. [Upstream contact benchmark](https://github.com/pmarreck/core_math_wasm/blob/101d24909a1a/docs/boundary-benchmark.md#resident-contact-batches)

### Paired trigonometry for hull waves

CoreMath `db2109b3` adds paired `sincos` to f64 register frames. Quiet
Depths uses it for each wave's local phase and forward lever. A five-lane
frame runs two SIMD pairs and one scalar tail. The patrol worker and renderer
share the two compiled programs. The host folds heave, pitch slope, and roll
slope in the authored wave order to preserve the original rounding.

The five-wave benchmark includes phase, heading, lag, lever angles, register
writes, and output folds. Each cohort contains three fresh optimized Node
processes. On one CPU the medians were 1.907 µs for scalar kernel calls,
1.044 µs for direct pairs, 1.828 µs for registers with separate trig, 1.369 µs
for paired wave phase, and 0.851 µs for paired wave phase and forward lever.
With twelve-CPU affinity the scalar and double-paired paths took 1.947 and
0.866 µs. The packaged renderer call, including Elm decoding and pose
output, took 5.989 versus 4.962 µs on one CPU and 4.974 versus 3.852 µs with
twelve-CPU affinity. These measurements cover hull calculations on Linux x86-64.

All five paths matched the three scalar wave sums on 384 poses. The packaged
renderer preserves the previous pose digest for those cases and five depth
cutoff and signed-zero cases. The pin's split batch adapter is published
together under `core-math/`. The preview serves its `.mjs` files with a
JavaScript MIME type, and the offline cache includes each module.
[Upstream paired wave benchmark](https://github.com/pmarreck/core_math_wasm/blob/db2109b377b9d0c146d60dc23aeaa8072da6feab/docs/boundary-benchmark.md#five-wave-hull-response-with-paired-sine-and-cosine)

An ordered Worth fold of fifteen output values passed the same pose
comparison. A separate direct call raised the complete wave sample from
0.909 to 1.067 µs on one CPU and from 0.919 to 1.066 µs with twelve-CPU
affinity. The host fold stays on the hot path. The resident reduction requested
upstream needs a positive-zero accumulator and one addition per lane in order,
including the tail. CoreMath queued a reducer that reads the same frame memory
and returns the three sums in one call, followed by an in-program reduction
if that boundary still costs useful time. Once the candidate is available,
compare it with the frozen sums and full pose, then rerun the corpus.

The full local gate passed all 1,118 Node tests and 11 Chromium checks. Node
matched the preceding release's 25,080 replay calls and canonical world
states. Chromium and Linux WebKit matched the same 25,080 Node replay calls.
Linux WebKit also resumed a patrol offline with the new package.

### Wake crossings and surface height

The wake calculation samples 25 hull, sail, and topside columns. The raised
scope can add a 26th. The worker and renderer now submit their 50 or 52
upper and lower points together. Reusable f64 register programs project
each point through roll, pitch, and heading and keep the projected position
resident while sampling the five waves. Three paired rotations serve the
whole group. Elm retains the vertical and adjacent-edge intersection order.
Single-point surface height uses the same Worth wave sum, with the original
five-term addition order in both paths.

In optimized Node on Linux x86-64, three fresh processes per cohort timed
384 packaged renderer inputs after warmup. With one CPU the complete
wake crossing fell from 57.08 to 35.21 µs per call, including JSON decoding
and crossing assembly. With twelve-CPU affinity it fell from 66.51 to
44.47 µs. Single-point wave height fell from 1.70 to 1.58 µs on one CPU
and from 1.65 to 1.56 µs with twelve-CPU affinity. These timings cover the
calculation and its language boundary.

The installed test freezes 384 wave heights and 384 wake answers, including
295 crossings. The corpus exercises flat seas, both wave-phase sources,
forward and reverse travel, and both scope profiles. All four stages use two
f64 lanes at both frame sizes. An independent run
compared 6,464 point results against the same source compiled with scalar
lanes. The full local gate passed 1,118 Node tests and 11 Chromium checks.
Node matched the preceding worker's 25,080 calls and canonical worlds.
Chromium and Linux WebKit matched all 25,080 candidate Node calls.

### Ordered resident sums for hull response

CoreMath `aaef564` lets the hull response return heave, pitch slope, and
roll slope in the same call that writes their three resident columns.
Quiet Depths uses columns 0, 1, and 4 in that order. The frame adds from
positive zero in authored wave order, including the fifth wave after two
SIMD pairs. The pin retains the same four JavaScript adapter modules.

On one Linux x86-64 CPU, three fresh optimized Node processes measured
1.061 µs per full wave sample on the released pin, 1.060 µs with the new
pin and old host fold, and 1.021 µs with the resident fold. The corresponding
twelve-CPU-affinity medians were 1.021, 1.008, and 1.012 µs. This includes
filling the registers, heading trig, and the two Worth stages. The complete
packaged renderer call measured 4.873 to 5.053 µs on one CPU and 4.581 to
4.671 µs with twelve-CPU affinity. The differences are small relative to
run-to-run spread. The resident fold moves these sums into the shared
Wasm program while keeping the measured cost comparable.

The three paths matched the f64 sums on all 384 poses. The resident path
also matched the packaged pose for each case, the cancellation sequence
`[1e20, 1, -1e20, 2, 3]` with result 5, and five negative zeros with
positive-zero output. Those controls passed with both SIMD and scalar
lanes. The combined package passed the existing digest for 389 hull
poses and the new wake and surface-height digests.
[CoreMath ordered-sum API](https://github.com/pmarreck/core_math_wasm/blob/aaef5641c7a2ddf736683d8302f187c54daa6e04/docs/batch-runtime.md#sum-resident-columns-in-order)

The combined build passed all 1,118 Node tests and 11 Chromium checks.
Across CoreMath digests the workers matched 25,080 calls and canonical
world states. Chromium and Linux WebKit reproduced all 25,080 calls.
Linux WebKit also resumed offline. CoreMath received the full timing,
rounding controls, replay results, and packaging comparison.

### Dive travel and propeller state

The patrol worker now calls compiled Worth for the boat's vertical speed,
depth, and horizontal speed. The shared pitch sine and cosine are evaluated
together. Helm policy, ballast and dive-plane transitions, and the
surface-stop rule stay in Elm. The horizontal position still uses the
existing compiled projection.

The worker also calculates propeller RPM, cavitation number, and bubble
fraction in one program. This reuses dynamic pressure and squares the
two velocities by multiplication. The housing radius and operating
fraction continue to come from Elm. An independent comparison matched
multiplication against the previous CoreMath power call for 131,072
binary64 bit patterns.

On Linux x86-64, the dive-motion benchmark including horizontal projection
fell from 373 to 310 ns on one CPU and from 352 to 315 ns with twelve-CPU
affinity. The propeller calculation fell from 747 to 121 ns and from
728 to 103 ns, respectively. The propeller control retaining both general
power calls took 821 and 823 ns. Each figure is a warmed median across
three fresh optimized Node processes. The checks matched 384 dive poses
and 604 propeller inputs, including signed zeros, subnormals, and
nonfinite inputs. These measurements cover the individual calculations.

The hull axes and recorder changes complete the packaged CPU trig boundary
recorded in the [trig port catalog](trig-port-catalog.md). The worker and
renderer share a single Worth program for the three orientation pairs. The
Canvas sonar sweep and chart heading use the existing paired entry point
to form their rotation matrices.

### Authoritative patrol arithmetic gate

The pinned Elm compiler inlines operators and erases the distinction
between Float and Int in the worker's JavaScript. The package build parses
that generated code with Acorn. It groups arithmetic expressions and known
math calls into reusable Worth programs, preserving operand order. The
build validates each program, and the worker binds each shape on first use.
Elm remains the source for patrol rules and numeric expressions.

The installed artifact is parsed again. The gate rejects raw arithmetic,
unclassified direct numeric comparisons, native numeric aliases, and
Float-to-Int narrowing in the covered declarations. Numeric operands in
Elm's generic comparison and equality helpers also run through Worth.
Deliberate regressions exercise ambiguous addition, nested arithmetic,
comparisons, narrowing, and alternate alias syntax. The compiler's string
concatenation, integer bitwise operations, collection indexing, and
rendering-only calculations retain their existing paths.

This build validated 993 Worth program shapes. Compared with the released
worker on the same CoreMath pin, all 25,080 calls in the 17-recording archive
matched byte for byte, including canonical world states. Chromium,
Firefox and Linux WebKit reproduced every call. Linux WebKit also started
a patrol and resumed it with the server unavailable. Safari on Apple hardware
remains a separate check. Across three single-core Linux x86-64 processes,
the median paired wall-clock increase
for a 96-step storm patrol was 15.6–17.6%, or about 0.35 ms per step.
The measured first patrol creation added about 32–37 ms on one CPU.
This timing includes worker messaging and world serialization.

In two pairs of 240-frame Firefox Chart runs at 2× scaling, the
95th-percentile frame interval was 17.1 ms in every running patrol.
The two cold pan trials had zero and 15 gaps above 25 ms on the prior
release and two and one on the candidate. Both builds passed the
zoom and station-switch checks.

A separate comparison measured upstream CoreMath `4d1ba9c` using the
same four-input multiply/add/subtract fixture against the game's
`aaef564` pin. On one Linux CPU, the median of three process medians
fell from 27.85 to 11.07 ns for Worth wrapping i32. Worth f64 took
14.57 and 14.55 ns, respectively. Native JavaScript was about 7.2 ns.
All 2,048 input cases and timed checksums matched. This cutover keeps
the previously qualified pin.

### CoreMath 4d1ba9c pin

The next package adopts the released `4d1ba9c` adapter and Wasm together,
with SIMD still enabled. The binary grew by 488 bytes to 631,305 bytes.
All 25,080 archive calls and canonical patrol worlds matched the previous
provider exactly. Chromium, Firefox, and Linux WebKit also reproduced the
archive. A save made by the previous worker restored on the new provider
and matched the next 120 world digests. Linux WebKit resumed offline.

On one Linux CPU, three paired runs of the 96-step patrol put the
median wall-clock change at +3.0%, −3.3%, and −0.4%, respectively.
This run showed no clear change in whole-patrol time. The direct i32
speedup above measures a four-argument integer workload. The game
continues to use the same Worth programs and schemas.

### CoreMath dfb11d6 pin

The package picks up fixed wrappers for two floating-point inputs and
one to five signed i64 inputs. The Wasm digest matches the previous
release. Of the worker's 993 generated program shapes, 243 have two
f64 inputs. The new adapter selects the wrapper from those signatures.

On one Linux CPU with Node 26, three warmed process medians changed
from 22.1 to 6.6 ns for numeric equality, 28.6 to 12.6 ns for ordering,
and 55.5 to 31.9 ns for heading delta. The three-input clamp control
measured 14.1 and 14.3 ns. Across three paired 96-step patrol trials,
the single-core wall-time improvement ranged from 2.0% to 11.5%,
with a 3.9% median. The twelve-core trials ranged from 9.1% faster
to 2.7% slower.

All 25,080 archived calls and their canonical worlds matched the previous
release. Chromium, Firefox, and Linux WebKit reproduced those calls.
A save from the previous release resumed with 120 matching world digests,
and Linux WebKit also resumed a saved patrol offline.

### Smaller SIMD 3D Essentials package

Quiet Depths `ce4706e` pins CoreMath `f9f1b3a` and sets
`directArithmetic = "stacks";` in `core-math-wasm.lib.mkBatch`.
The site test checks the packaged module for exactly 24 direct arithmetic
exports covering add, subtract, multiply and divide on f32, f64, i32,
u32, i64 and u64. The previous package included 16 unused operations
on b16, bf16, b80 and b128. Both pins use CORE-MATH `2c5c3189`.

| CoreMath pin | Wasm bytes | Gzip bytes at level 9 | Exports |
| --- | ---: | ---: | ---: |
| `2782cde` | 648,142 | 243,041 | 103 |
| `f9f1b3a` | 633,791 | 237,713 | 87 |

The two packaged workers produced byte-identical results and canonical
worlds for all 25,080 calls in 17 recordings. Chromium, Firefox and Linux
WebKit reproduced the recordings. A save from the previous worker matched
the next 120 world digests. Chromium and Linux WebKit resumed offline.

### Rendering a moving sea and fleet

Each buoy reads the center and four neighbors. With a wake, all visible
buoys now share one Elm decode and a single wave clock. A five-lane
Worth register frame broadcasts phase and scale, retains the authored
order of the five waves and reuses the compiled program as marks enter
or leave view. CoreMath chooses SIMD where supported. Elm applies the
same traveling wave and wake corrections as the single-point sampler.

For 35 points and a 19-crossing trail, median thread CPU time on one
Linux core in Node 26 fell from 400 to 41 microseconds per set. Three
fresh processes each measured nine warmed samples. Most of that saving
comes from sharing work. The regular wave kernel alone went from 12.4
to 11.6 microseconds per set. An empty trail already bypasses the Elm
decoder, so it keeps direct Worth calls at 14 microseconds per set.
The installed-site tests compare exact samples, including partial frames,
rough seas, signed zero and changing batch sizes.

Rendering also groups rigid deck fittings, repeated harbor structures
and reef geometry. The boat's moving parts remain independent. The foam
mask needs only the horizontal footprint, and distant water vertices
can skip the wake loop outside its conservative bounds. With 19 active
crossings the clear orbit view sent 14,800 dynamic buffer bytes per
frame, down from 26,944. The bounds covered 25,758 of the 103,041 water
vertices. In the underwater view a partial upload of the small drifting
bubble buffer forced extra render passes on ANGLE Vulkan. Replacing all
864 bytes avoided that cost.

For comparison with r644-681f6a, use the packaged game at 1280 by 720
with a seed 2 daytime reconnaissance patrol, 16 knots north from
(712, 420), and unchanging weather. Advance 18 seconds, then record
96 frames at 60 steps per patrol second. Play the frames on the same
world object after a warmup pass. Count all WebGL passes and measure
Chromium's renderer main thread with DevTools ThreadTime. Keep simulation
steps outside the measurement. For each of three fresh browser pairs,
use the median of seven passes. This measures CPU work in the renderer.
GPU time, simulation throughput and delivered frame rate are separate.

### Chart tile reuse on wide displays

At 3440 × 1440 the chart can show 112 tiles at once. The former 96-tile
limit evicted visible cells. A one-column pan could then repaint the whole
chart. Keep at least 96 finished tiles and grow the limit to fit the
viewport plus one surrounding ring. Move the shared layer and leave
overlapping canvases in place. Scale the existing seam overlap with the
layer during a wheel burst to avoid laying out every tile on each turn.

The worker fills missing cells from the center outward. Previews reuse
finished terrain from the same patrol or sample an overview at one eighth
the resolution per axis. Only exact results enter the detailed cache.
After five frames at the same zoom, settle on the final level. The
synchronous path still works if a worker cannot start or fails.

In headless Firefox on Windows, a 2900 × 1174 chart with the patrol clock
held made 635 main-thread tile writes during a 64-frame drag and 1,776
during a 64-frame wheel burst in r645-aa88af. With the new cache and the
initial tiles ready, the same gestures made 35 and zero writes. The drag
moved 9 pixels across and 3 down per frame. The wheel moved 144 units
every fourth frame, reversing halfway. These counts describe the gestures,
excluding the initial fill and final refinement. They do not measure
frame delivery on a physical display.

### Checked ratios in the patrol worker

A checked quotient through the ordinary Elm implementation checks the
divisor and settles the result. The arithmetic linker had turned the
individual comparisons and arithmetic in that path into many small Wasm
calls. The worker now compiles one Worth program for the checked quotient.
It divides magnitudes with a lower bound on the divisor, applies the two
signs even if the magnitude rounded to zero, and canonicalizes zero.
The linked adapter maps the reserved MAX result to Elm's `Nothing` before
any caller can use it. The arithmetic audit covers this comparison too.
The browser check compares 729 pairs, including neighbors of the normal
floor, both signs of zero, MAX, infinities and NaN.

The table shows median paired ratios of thread CPU time per tick against
the earlier source tree `bc693165`. Lower values use less CPU. Both versions
played the same inputs and produced identical final state hashes.

| Mission | Separate checks | Fused quotient |
| --- | ---: | ---: |
| Recon | 1.166 | 0.996 |
| Wolf in the Henhouse | 1.198 | 0.981 |
| Tiebreaker | 1.112 | 1.023 |

The probe loaded two Nix-packaged workers in a single Node process on one
logical amd64 CPU, using the page adapter and structured clones. Each
mission used seed 4242, scope observation, target depth 12 m, 1× speed
and quarter-second steps. Each run warmed up for 24 steps before measuring
128 steps. Nine pairs alternated execution order after an initial untimed
comparison. The final hashes include signed zeros. Individual ratios varied
considerably, so the results support approximate parity for the fused path.
This probe excludes GPU rendering and browser scheduling.
