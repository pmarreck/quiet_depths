# Numbers in the Elm simulation (2026-11-27)

The owner asked whether the Elm simulation should replace IEEE 754 doubles
with a binary mantissa-and-exponent type, for determinism, known significant
bits, deterministic transcendentals, and no NaN or Infinity (which Elm could
then force callers to handle). The port keeps `Float` until the switch either
way, since its oracle is bit-exact equality with the TypeScript and a new
representation would make every mismatch ambiguous.

## Measurement (`scripts/elm-numbers-bench.mjs`, Node 24, `--optimize`)

One kernel, the arithmetic of a tick in miniature (a degree-7 polynomial as
a software sine would evaluate, velocity, drag, position, a wrapped heading,
about 25 operations), in three representations:

| Representation | ns per step | times Float | result after 2 million steps |
|---|---|---|---|
| `Float` | 4.0 | 1 | 4105.5309 |
| `Real`, an opaque wrapper around `Float` | 173 | 43 | 4105.5309 (identical) |
| `Num`, 26-bit mantissa, round half to even | 1,040 | 257 | 4118.7371 (0.32% drift) |

- The optimizer unboxes `type Real = Real Float`; the wrapper's whole cost is
  Elm's curried calls (`A2(radd, a, b)`), since an operator is inlined and a
  function is not. Any number type that is not `Float` pays at least this.
- `Num` is a lower bound for a software float: Elm has no 64-bit integer, so
  a mantissa wider than 26 bits needs two limbs, and Elm's core has no count
  of leading zeros, so normalizing narrows in steps. 26 bits is float32
  precision, and the kernel drifted 0.32% from the double result.
- Per operation: about 0.16 ns for `Float`, 7 ns for `Real`, 40 ns for `Num`.
  What that costs a tick depends on how many operations a tick performs,
  which has not been counted: at 10,000 a `Num` tick costs about 0.4 ms
  (affordable even at 20x time compression, two ticks a frame); at 100,000,
  about 4 ms, too much at 20x.
- Elm has no operator overloading, user-defined operators or type classes,
  so every formula becomes prefix calls:
  `vx + (p * thrust - vx * drag) * dt` becomes
  `nadd vx (nmul (nsub (nmul p thrust) (nmul vx drag)) dt)`.

## What each goal needs

- **Determinism across browsers.** ECMAScript fixes `+ - * /` as IEEE
  binary64 with round-to-nearest-even and no extended precision or fused
  operations, so basic arithmetic already agrees in every engine. What differs
  between engines is the transcendental library: `Math.sin`, `cos`, `atan2`,
  `exp`, `pow` and `hypot` are "implementation-approximated". The simulation
  calls them about 380 times in source (sin 134, cos 108, hypot 78, atan2
  27, exp 15). Pure-Elm implementations built from the basic operations
  (fdlibm's algorithms) would make the simulation bit-identical in V8,
  SpiderMonkey and JavaScriptCore at little cost; proving it means running a
  second engine in the tests, a new test dependency.
- **No NaN or Infinity.** In doubles they arise only from division by zero,
  square roots, logarithms, `asin`, `acos` and `pow` outside their domains,
  overflow (`exp` of large numbers; addition and multiplication cannot
  overflow at the game's magnitudes), and input, which the save decoders
  already reject. If none of those can produce one, `Infinity - Infinity` and
  `0 * Infinity` cannot happen either. Routing those few operations through
  total functions whose types force a decision (`divide : Float -> Float ->
  Maybe Float`, and so on), with a custom elm-review rule rejecting the raw
  operations elsewhere, makes the simulation NaN-free by construction, keeps
  operators for the rest, and costs a comparison per guarded operation.
- **Known significant bits, flexible precision.** Only a software number
  type gives these.

## Options (after the switch)

1. Keep `Float`; add guarded partial operations enforced by an elm-review
   rule, and pure-Elm transcendentals checked against a second engine.
   Recommended: it delivers determinism and no NaN or Infinity at almost no
   speed or readability cost.
2. A software number type (`Num`) throughout: also gives known bits, at 40
   ns per operation and prefix arithmetic everywhere. If wanted, first
   convert one hot module and time a real tick.
3. Both: option 1 everywhere, `Num` only where precision must be known.
4. A WASM simulation (Rust, Zig or Roc). WASM has native 64-bit integers
   (Rust and Zig also 128-bit), so a full-precision software number would
   cost a few nanoseconds per operation. But Elm cannot call WASM inside a
   computation: applications get no kernel JavaScript, and ports are
   asynchronous messages. WASM would have to own the whole tick, which means
   writing the simulation in a WASM language instead of Elm and redoing the
   ported modules. Roc fits the owner's criteria best (Elm-like, no runtime
   exceptions, a 128-bit fixed-point `Dec` with no NaN or Infinity) but is
   pre-1.0 with its compiler being rewritten. Worth it only if known
   precision becomes the deciding goal.
5. Our own number type with defined semantics, in two levels. Level 1 needs
   no compiler fork: Elm allows kernel JavaScript only in `elm/` and
   `elm-explorations/` packages, but the Nix build lays out `ELM_HOME`
   itself and can supply a small package under such a name with an opaque
   `Num` whose functions run in JavaScript or WASM (64-bit or wider
   mantissas, exact rounding, no NaN, independent of JavaScript's number
   quirks). Arithmetic stays prefix (`Num.add a b`). Level 2 is a compiler
   fork adding `Num` to the `number` class so operators work; the code
   generator runs after types are erased and always emits JavaScript `+`, so
   this needs type-directed generation, weeks of Haskell. WASM matters less
   than it seems: per operation the cost is the call and representing a wide
   number as a JavaScript value, and kernel JavaScript has `Math.clz32`,
   `Math.imul` and typed-array bit access too. Estimate, unmeasured: 80 to
   150 times Float for a double-precision kernel `Num`, against 257 for the
   26-bit pure-Elm one; below about 43 times (the cost of any function per
   operation, measured with the `Real` wrapper) needs compiler inlining.

## Comparing against the TypeScript with a tolerance (owner's proposal)

A software type could be checked against the TypeScript by converting to
Float and allowing a tolerance, without adding the type to the TypeScript.
That works for smooth outputs (positions, speeds, noise). It fails at the
simulation's thresholds (`distance < 48`, `hull > 0`, a draw `< chance`):
a value within rounding of one takes the other branch and the outcome
differs by a whole event, so each such case needs hand triage. Bit-exact
comparison has none, and this port's one-ulp bugs (hypot, grouping, signed
zeros) are exactly what a tolerance would hide. Measure before deciding:
convert one ported module, run its differential tests with a tolerance, and
count branch flips and the time per call.

## The Elm compiler crash met while annotating (2026-11-27)

Annotating a let binding with type variables its enclosing signature does
not bind crashed Elm 0.19.2 in `Type/Solve.hs` ("thread blocked
indefinitely in an MVar operation") where it should report a type error.
The class is long known and open upstream (elm/compiler #2206, #2100,
#1639, #2014, #2185, #2301, from 2017 on). Upstream fixes are rare and
outside pull requests seldom merged, so a fix would mean carrying a patch in
our own Nix-built compiler; not worth it unless the bug keeps costing work.

## The fork's progress (elm-compiler agent, 2026-11-27 17:44)

The fork builds under Nix and tracks upstream `main`, which reports 0.19.3.
The let-annotation crash reduces to a single file: inside an unannotated
`f x`, a let binding `y : a` whose body is `x` (the rigid `a` unifies with
`x`'s type from the enclosing scope, which cannot be generalized; the solver
then crashes in its post-generalization check). The planned fix reports it as
a type error naming the annotation and the outer value. Order of work: the
crash family, then a kernel-backed `Num` (kernel JavaScript only in the
fork's own package, fuzzed against an exact rational oracle, arithmetic proved
in Lean 4), then operators designed around the compiled-once polymorphism
problem, then the WASM measurement. Decisions routed to the owner: the fork's
version scheme, binary or decimal exponent, dedicated `Num` operators first
(the fork's recommendation) or overloaded standard operators, and how number
literals type.

## The crash fix landed (elm-compiler `7c40401b`, 2026-11-27 18:11)

The fork reports the let-annotation case as a TYPE MISMATCH with a hint
(remove the type variable, or annotate the enclosing definition with it);
quiet_depths' Coast.elm shape is its regression test. Using it means the flake
input `github:pmarreck/elm-compiler/7c40401b5101de0c7615771e7b1e05cb93a7dafb`,
`"elm-version": "0.19.3"` in both elm.json files, and a 0.19.3 package
cache; only x86_64-linux is built and tested so far. quiet_depths already
works around the one case it met, so adoption can wait for `Num` or wider
platform coverage. Next in the fork: the `? [rank = 1]` crashes that swallow
an ordinary type error (#2153, #2066, #2013).

## A finite-only number type (owner question, 2026-11-27 19:15)

Asked after the NaN-hit bug (d5ba3a1): can a numeric type require that its
values be rational and finite, and at what ceremony? Every finite double is
already rational (a dyadic fraction); the only values outside the rationals
are NaN and the two infinities. So the requirement is "finite", and the
question is where the checks go.

- **Stock Elm, opaque `Finite` around Float.** A smart constructor
  (`fromFloat : Float -> Maybe Finite`) proves finiteness once; holders can
  rely on it. But Float addition and multiplication can overflow, so a closed
  type needs every `+` and `*` to return `Maybe`, which is heavy ceremony
  for game magnitudes that never approach 1e308. Saturating instead keeps
  the type closed but silently changes values.
- **The light version, like Elixir guards.** Keep Float inside the
  simulation; reject non-finite values where they enter (restore's checks,
  decoders) and make the partial operations total (division, `sqrt`,
  `acos`, `log`, `exp`, `**`), with a test that forbids the raw ones in
  `Sim.*`, as one already forbids the Basics arithmetic that differs from
  JavaScript. Bounded magnitudes plus total operations keep every value
  finite without touching `+`. Only possible after the switch, since the
  TypeScript must match until then.
- **The fork's `Num`.** A {mantissa, exponent} pair cannot represent NaN or
  infinity, so finiteness is structural; partial operations return
  `Maybe`/`Result` or take refined arguments (`NonZero`); dedicated operators
  remove the ceremony. Sent to the elm-compiler agent as a requirement.

None of these were measured for speed here; the bench in elm/Bench can.

**Fork base (owner, 2026-11-27 19:31):** the elm-compiler fork's changes now
apply to a fork of Elm's latest development (beta) release, not 0.19.2.
quiet_depths pins it only when Peter says it is ready. The switch then
changes `"elm-version"` in elm.json and review/elm.json, the package cache
directory and the elm2nix sources, and may change behavior the development
branch altered, so every differential test and the numbers bench rerun
across it, and the bench compares the two compilers' output speed.

## What produced the NaN hits, and making them impossible (2026-11-27 19:55)

Only the tests. The 542 NaN hulls came from the systems differential test,
which passes NaN hit sizes on purpose to probe the guard. All 13 places the
game makes a hit size (hull collisions, torpedoes, strafing, lightning,
shells, depth charges, landings, fires, system hits, and the drone's
collisions, seabed strikes and pressure waves) are finite given finite state:
literals, clamps of `hypot`, falloffs over constant denominators, and one
normal division that `capsuleContact` guards (`length > 1e-8`). State is
finite because restore rejects non-finite saves and JSON cannot carry NaN.
With the invalid-number reports throwing, the full suite (570 tests, whole
simulated patrols included) met none but the deliberate ones.

The root cause is the type. A double holds NaN and the infinities as ordinary
values, and a handful of operations make them from finite inputs: 0/0, x/0,
`sqrt` of a negative, `log` of zero or less, `acos`/`asin` out of range,
overflow, Infinity - Infinity, 0 * Infinity. Every author must remember every
guard; this code's authors did, but that is an audit, not a guarantee.

Impossible by construction, by stage:
- **TypeScript:** not possible; `number` includes NaN, and a branded
  `Finite` type still needs a runtime check where it is made.
- **Elm, now:** make the partial operations unavailable in `Sim.*` except as
  total versions with refined arguments (`M.divide : Float -> NonZero ->
  Float`, a `NonNegative` for `sqrt`, a range type for `acos`), enforced by
  a custom elm-review rule that rejects raw `/` with a non-literal
  denominator, `sqrt`, `logBase`, `acos`, `asin` and `^`. Where the
  TypeScript already guards an operation, the total version gives the same
  bits, so the differential tests still hold and this need not wait for the
  switch. Finite inputs then give finite outputs, overflow aside, which
  bounded game magnitudes rule out in practice but not by type.
- **The fork's `Num`:** no representation for NaN or infinity at all; the
  requirement is with the elm-compiler agent.

The invalid-number reports stay as tripwires until then: tests throw, play
warns in the console.

### Total arithmetic: the owner's proposal and its consequences (2026-11-27 20:00)

Peter proposed: 0 divided by anything is 0; anything else divided by 0 is
divided by the smallest representable number instead; ±Infinity becomes
±MAX (1.7976931348623157e308). Consequences, as analyzed:

- The smallest double is 5e-324, and x / 5e-324 overflows for any |x| above
  8.9e-16, so with the third rule x/0 is ±MAX. His literal 1e-20 would give
  x × 1e20 instead (5/0 = 5e20): finite and proportional. The two need a
  choice.
- Gains: division never yields NaN or infinity; Infinity − Infinity and
  0 × Infinity vanish with the infinities (MAX − MAX = 0, MAX × 0 = 0);
  comparisons still order a/0 above everything, so the three ±Infinity
  starting values (hull-contact floor, wake leading edge, propeller sigma)
  keep working as ±MAX.
- Still NaN: sqrt, log, acos and asin outside their domains and negative
  bases to fractional powers; log(0) gives −Infinity. Each needs a rule.
- MAX + MAX overflows, so a guarantee needs a finite check after every
  operation once MAX can appear: a branch per operation (unmeasured).
- A divide-by-zero bug yields a plausible clamped value (collision severity
  saturates at its maximum) instead of a visible NaN, so every coercion
  should still be reported.
- One global rule is right at some sites (time to arrive at zero speed: MAX,
  "never"; a zero-length flight: progress 1, "arrived") and wrong at others
  (normalizing a zero vector flings it to ±MAX), so those keep explicit
  guards.
- The GPU and Web Audio use float32 (largest 3.4e38): MAX becomes Infinity
  there, so values leaving the simulation need clamping to each consumer.
- JSON stores MAX (where Infinity became null and failed restore), so a
  corrupted MAX survives save and restore unless fields are range-checked.
- Until the switch the helpers exist in both languages; only Elm can enforce
  their use.
- Precedent for the alternative x/0 = 0: Lean, Isabelle, Pony's integers and
  Elm's own `//`. It never creates huge values (no overflow checks), but
  says "now" where the limit says "never".

### The owner's number rules (decided 2026-11-27 20:20)

1. **Domains by type.** `sqrt`, `log` and raising to a power take a
   non-negative argument by type; `acos` and `asin` take a value in [-1, 1]
   by type. Passing anything else is a compile error, not a runtime NaN.
   `log 0` is −MAX.
2. **Saturation.** x/0 is ±MAX by the sign of x; 0/0 is 0; ±Infinity
   becomes ±MAX. Underflow follows the same rules toward ±MIN: a nonzero
   result too small to represent becomes ±MIN rather than 0. A value that
   reaches ±MAX or ±MIN is handled where it can arise, by context.
3. **No negative zero.** Impossible by construction.
4. **Zero denominators** are impossible by construction where types are
   used (a non-zero type), or handled by context (a default direction for a
   zero-length vector).
5. **Narrowing and widening** between widths maps MAX to the target's MAX
   (and MIN to its MIN), in both directions.
6. **Saves and restores** reject ±MAX and ±MIN as well as non-finite values.
7. **Both languages** follow the rules until the switch.
8. Lean's x/0 = 0 was rejected: it puts a jump at 0 where ±MAX follows the
   curve from the side the numerator's sign gives.

What the type systems can and cannot carry (as analyzed): Elm's opaque types
and TypeScript's branded types can enforce domains (non-negative, non-zero,
the unit range, no negative zero), because a constructor checks once and
closed operations preserve the property (`sqrt` of a non-negative is
non-negative; a product of non-zeros, with underflow to ±MIN, is non-zero).
Neither can track magnitudes through arithmetic, which needs refinement or
dependent types (Lean, Liquid Haskell, F*), so overflow and underflow are
caught by saturating at run time, not proved absent at compile time. Sums
are not closed for non-zero (a + (−a) = 0), so a sum used as a denominator
must be re-checked by its constructor, and the code must say what a zero
means there. Ruling out negative zero entirely means an opaque number type
in place of Float in the simulation, every operation normalizing; in stock
Elm that is a function call per operation, which the fork's dedicated
operators would remove.

**What MAX means (owner, 20:22):** "probably infinite, definitely
representable, but we have run out of representation room and should be
already handling this situation long before it got to this point in the
code." So MAX is a last-resort floor under a bug, not a working value: the
code that can saturate handles it where it arises, and a MAX that reaches
later arithmetic is itself a bug to report. That answers the stickiness
concern (MAX × 0.5 = 8.99e307, an ordinary finite number, where Infinity ×
0.5 stays Infinity): saturated values must not travel.

## Owner's decisions on MIN, division and the pilot (2026-11-27)

- MIN is the smallest normal double, 2.2e-308; the subnormal range counts as
  underflow and saturates to ±MIN.
- Division returns a result the caller must handle by type, never a bare MAX.
- A value reaching MAX in later arithmetic is a bug to report, as recommended;
  saves reject saturated values by bound.
- Narrowing or widening saturates anything beyond the target's range to the
  target's MAX.
- Pilot one module now, in stock Elm, to measure the ceremony and the time
  per call before building the types more widely.

### Catching "MAX × 0.5" at compile time

The owner asked whether a type allowed only -MAX+1 .. MAX-1 could make
multiplying MAX a compile error. Stock Elm cannot prove that a value never
reaches MAX: proving it takes refinement or dependent types (Liquid Haskell,
F*, Lean), or range inference added to the compiler. What Elm can do is make
MAX unrepresentable and make the compiler force handling at exactly the
operations that could produce it:

- An opaque `Finite` type holds only values strictly between -MAX and MAX,
  never NaN or an infinity. Its smart constructor is the only way in, so no
  `Finite` ever holds MAX.
- Operations whose result cannot leave the range are total and return
  `Finite`: scaling by a unit-range factor, averaging, clamping, negation,
  the absolute value.
- Operations whose result can leave the range return a must-handle result:
  division, and general multiplication and addition of two unbounded values.
  The caller decides, in context, what saturation means.

"MAX × 0.5" therefore cannot be written: no MAX value exists to multiply, and
the operation that would have produced one already made its caller handle the
overflow. The pilot measures how often that handling appears in real code.

### Fading values end by threshold, not by reaching zero (owner, 2026-11-27)

A side agent noted that under the MIN rule a value shrinking by repeated
multiplication (speed × 0.98, a glow × 0.9) never reaches zero: it saturates
at ±MIN and stays there, so a check such as "is shock above 0?" would stay
true for the rest of a patrol. Fading by 0.9 per tick reaches the subnormal
range after about 6,700 ticks, about half an hour of quarter-second ticks.

The owner's ruling: relying on a fade reaching exactly zero relies on the
representation's inaccuracy, which code must not do. A fading value ends when
it reaches MIN or a threshold that means "gone" in its context, tested
explicitly. Zero itself stays representable and exact (0 × anything is 0);
only a non-zero value that shrinks stops at ±MIN. When the number types are
built across modules, every multiplicative fade and every test of such a
value against zero is checked, and a test that depends on underflow reaching
zero becomes a threshold test, TypeScript first.

## The pilot: combat geometry with number types (2026-11-27, `fc52e31`)

`Sim.Finite` holds the rules as types: `Finite` (never NaN, an infinity,
±MAX or -0; zero or at least MIN), `Unit` ([-1, 1]) and `Pending` (the
result of arithmetic that may have left the range, carried along as an
infinity would be until `settle` returns `Within`, `Beyond` or
`Indeterminate`). Operations that cannot leave the range return `Finite`;
sums, differences, products, quotients and hypotenuses return `Pending`. A
source check limits the unchecked `literal` and `unitLiteral` to numeric
literals in range. `Sim.CombatGeometry`'s ship-box and sphere tests were
rewritten with them, behind their unchanged Float interface.

**Correctness.** Every differential test still matches the TypeScript bit
for bit (605 tests): within the range the rules change no result.

**Speed** (`scripts/elm-geometry-bench.mjs`, `--optimize`, 5,000 paths,
best of 5, Node 24):

| Function | Float ns/call | Finite ns/call | Times Float |
|---|---|---|---|
| `shipHit` | 1,019 | 1,715 | 1.68 |
| `sphereHit` | 119 | 328 | 2.5 to 2.8 |

- The overhead is about 10 to 15 ns per typed operation: Elm calls every
  function through its curried `A2`, where an operator compiles inline. Only
  operators or inlining, which the fork could give, remove it.
- Style mattered: `Maybe.andThen` and `Maybe.map` pipelines made
  `sphereHit` 3.9 times slower than Float; the same logic as direct `case`
  on `settle` is 2.6 times.
- Per tick: a gunfight's few hundred hit tests would add about 0.2 ms.

**Ceremony.** The module grew from 146 to 203 code lines (+39%) and from
2,244 to 4,288 characters (1.9x), with 128 calls into `Sim.Finite`, plus
186 lines for `Sim.Finite` itself, once. `(low - s) / v` became
`F.over (F.minus (F.pending low) (F.pending s)) (F.pending v)`. The compiler
forced a decision at 11 points; all 10 resulting "beyond the range" branches
are unreachable while coordinates stay below 1e150, and each fails closed (no
hit). `Beyond` lost its side: no caller here needed it.

**What it bought here.** No new bug: the TypeScript already guarded its one
division and its zero-length path. What changed is that the guards became
structural. No operation in the module can yield NaN or an infinity
unhandled, and the compiler, not an audit, says so.

**Findings for the decision.**

1. The partial operations (division, `sqrt`, `acos`, `asin`, `log`, powers)
   are where NaN and infinities actually arise. Typing them (`NonZero`,
   `NonNegative`, `Unit` arguments, quotients as `Pending`) costs little:
   a handful of call sites per module.
2. Typing every `+`, `-` and `*` as `Pending` produced most of the ceremony
   and all of the unreachable branches. Game magnitudes are bounded, so
   those branches guard against values no patrol holds.
3. Storage is the natural settle point: world fields held as `Finite` would
   catch an overflow when a tick writes it, and saves already must reject
   ±MAX and ±MIN.

## The development beta ran out of memory on quiet_depths (2026-11-27 20:17-20:36)

Five out-of-memory kills, each an Elm compiler at 89 to 97 GB resident,
came from the elm-compiler agent's A/B benchmark (`bench/run4/ab.sh`), which
compiles a copy of quiet_depths' `elm/` tree with each candidate compiler:
two of the killed PIDs appear in its output, and the script's own comment
says the 0.19.4 beta runs out of memory on quiet_depths (it gained a switch
to skip the project). This session's compiles in that window all finished
normally. Since the fork now tracks that development release, pinning it
here must wait until it compiles quiet_depths in ordinary memory; a memory
cap on such benchmarks (a `systemd-run --user -p MemoryMax=` scope) would
turn a host-wide out-of-memory event into one failed run.

## PDEA's progress (owner, 2026-11-28 14:55 EST)

PDEA, the owner's exact rational arithmetic core in Rust for native use and
WebAssembly (a separate repository), has found significant speedups and is
adding transcendental functions and matrix operations. Those would serve
the simulation's 2D and 3D geometry that is not handed to three.js. Nothing
here depends on it yet. It bears on the `Num` question and the numerics
experiment above once either is taken up after the switch.

## The memory cap was already in place (2026-11-28 15:35 EST)

The owner approved asking the elm-compiler agent to cap its compile memory.
Its repository shows that done already, at the owner's direction of
2026-11-28 00:02: every benchmarked compile runs with a heap cap, and
quiet_depths is out of its benchmark corpus (commit `b72d69d8`). It also
found the cause of the 90 GB compiles: a 0.19.4 regression in unifying two
extensible records that each add a field, filed upstream as #2370 and fixed
in the fork by `75340ed8`; its checks now compile quiet_depths. No message
was sent, since it would only have asked for what is done.

## What math functions of our own would cost (measured 2026-11-28 20:40 EST)

The question: Chrome, Node, and probably Firefox and Safari compute `sin`,
`exp`, `log` and the like differently in the last digit, so one seed and
one set of inputs plays out differently in each engine (see
`simulation-to-elm.md`, "Engines compute transcendental functions
differently"); co-op across devices would drift. The owner's worry
(2026-11-28): functions of our own would cost serious performance.

Sameness across engines needs only that every engine run the same
arithmetic. IEEE 754 makes `+`, `-`, `*`, `/` and `sqrt` exact to the last
bit in every engine, so functions built from those alone give identical
results everywhere. Correct rounding is a stronger, costlier property; its
one extra gift here is that its results equal Chrome's today (Chrome was
right in 199 of 199 checks), so recordings made in Chrome would keep their
oracle.

`scripts/math-cost.mjs` counts the simulation's calls to the
engine-dependent `Math` functions per simulated second, then times 600 s
patrols (TypeScript simulation, Node 24, at 4x with no feed open, deep and
silent) with every such call made 4 and 10 times as costly:

| Patrol | Calls per simulated second | Native | Each call 4x | Each call 10x |
|---|---|---|---|---|
| recon | 1083 (sin 512, cos 416, hypot 152) | 98 µs | 173 µs | 305 µs |
| wolf-in-the-henhouse | 966 (sin 458, cos 367, hypot 137) | 106 µs | 167 µs | 280 µs |
| surface-rescue | 1152 (sin 537, cos 431, hypot 180) | 115 µs | 203 µs | 351 µs |
| tiebreaker | 1357 (sin 620, cos 495, hypot 237) | 141 µs | 236 µs | 396 µs |
| big-kahuna | 797 (sin 384, cos 311, hypot 100) | 88 µs | 143 µs | 240 µs |

The times are per simulated second. `sin`, `cos` and `hypot` are over 99%
of the counted calls; `atan2` and `atan` are a handful. A native call
costs about 20 ns. The slowed runs include the wrapper's own overhead, so
they overstate the cost.

What it means: the whole simulation step is a small part of a frame. At
the fastest time compression (20x), the busiest patrol simulates 20 s per
real second, about 2.8 ms of work per real second natively. With every
engine-dependent call 10 times as costly it is about 7.9 ms per real
second, about 0.13 ms per 60 Hz frame. As a budget: an implementation
under about 2 µs per call keeps the added cost below 1 ms per frame at
20x for the counted calls.

Not counted: the `**` operator, which no wrapper can intercept, is also
engine-dependent for exponents that are not small integers, and the
simulation uses it for `exp`, `expm1` and `cbrt` (`elm/Sim/Math.elm`), the sound
fall-off powers (`acoustics.ts`, per contact per step) and the power
plant's cubes. Those would need replacing too and add to the count, so the
per-call budget is better taken as about 1 µs. The rendering's math
(Three.js, the sea, the sky) needs no sameness and is outside the
question.

Owner, 2026-11-28 21:20 EST: PDEA's math functions will not be considered
for this until they are fast enough. A side agent noted that one exact
PDEA addition took about 2 µs at the last timing, twice the per-call
budget above, and a `sin` needs many such steps. Functions built from
`+`, `-`, `*`, `/` and `sqrt` remain the open option; the question stays
the owner's.

## The owner's answers (2026-11-29 21:07 EST)

- Number type: Float with the owner's number rules once the TypeScript is
  gone; revisit Exact only for a specific need. The numerics experiment is
  not planned.
- Math functions of our own: yes, built only from `+`, `-`, `*`, `/` and
  `sqrt`, after the TypeScript simulation is deleted (the differential tests
  compare the two bit for bit until then). Correct rounding was not chosen.
- The fork: first "wait for Exact", then, minutes later, "use pinned
  0.19.4beta" and "get all the fixes in and remove our workarounds".

## Pinning the fork's 0.19.4 beta (2026-11-29 21:15 EST)

What the pin takes, built on branch `elm-fork-pin` (not merged):

- The flake input `github:pmarreck/elm-compiler/ea649f37` and its
  `packages.<system>.elm` everywhere the build and the development shell
  used nixpkgs' Elm; elm-format and elm-review stay nixpkgs'.
- `"elm-version": "0.19.4"` in `elm.json` and `review/elm.json` (the fork
  reports upstream's version).
- The package index: the fork reads a `registry.dat` layout different from
  Elm 0.19.1's, which nixpkgs ships and elm2nix writes, so
  `nix/elm-registry.nix` builds the fork's own writer
  (`nix/registry-dat/Main.hs`) from the pinned source with the fork's GHC
  9.8, and both the site build and `nix/elm-home.nix` use it. With it the
  sandbox build found every package offline.

Blocked: the fork segfaults (exit 139) type-checking
`elm/SimHarness/ColdWatch.elm`, the test harness's cold-watch module, every
time, in the sandbox and outside it; neither an unlimited system stack nor
`+RTS -K2G` changes it, so it is not stack exhaustion. The site's 57
programs compile; only `SimHarness.elm` fails, and of its 34 modules only
that one. Stock 0.19.2 compiles it in every test run. Handed to Hulk with a
reproduction (2026-11-29 21:25 EST). The pin waits for a fixed fork commit;
then the branch takes the new commit, and every differential test and the
numbers bench run across the switch (`logs/numbers-bench-0.19.2.txt` holds
the before: Float 4.7 ns a step, the wrapper 57 times, Num 269 times).
CI on GitHub's runner will build the fork's compiler from source on every
run, since nothing caches it; its cost is to be measured when the pin lands.

"Remove our workarounds": the fork's fixes cover nothing quiet_depths works
around in code. The one crash met (an over-general `let` annotation in
`Sim.Coast`) was resolved by writing the correct type, which the fork's new
type error asks for too. What `Sim.Math` and the simulation do by name
instead of with Elm's operators (`notLess` for `>=`, `isZero` for `== 0`,
`max`, `min`, `abs`, `truthy`, `toInt32`) reproduces JavaScript's handling
of NaN and negative zero, which Elm's generated code and elm/core treat
differently; the fork keeps Elm's meanings by design (Int and Float never
change meaning). The owner's number rules make NaN and negative zero
impossible, so those emulations can go once the rules land, after the
TypeScript is deleted; the plan records it.

## The compiler's cache audit (2026-11-29, commit b3520eb)

The orchestrator asked, for mechatron-prime, which Elm compiler each runner
uses and whether the project's own cache should carry it. At b3520eb:

- Pages (`./test` then `./build` on a hosted runner) and both Mechatron
  targets reference one compiler derivation, nixpkgs' `elmPackages.elm`
  0.19.2 at the locked nixpkgs. GitHub's log for 7fe750b shows it
  fetched from cache.nixos.org, which holds all 46 paths of its runtime
  closure. Pages builds only the project's own derivations, so a private
  cache of the compiler would buy it nothing today.
- The fork won't be on cache.nixos.org. A `packages.elm-compiler`
  target was proposed, then withdrawn at mechatron-prime's request: no
  extra compiler target until the fork is pinned, reviewed and needs one.
- CPU portability: the 0.19.2 binary holds AVX instructions behind
  `cpuid` dispatch. It compiled the whole project, all 212 modules,
  `--optimize`, from a clean cache under `qemu-x86_64 -cpu qemu64`, where
  an AVX2 control dies with SIGILL. The fork will need the same check
  before its output is published.

## One derivation for Pages and Mechatron (proposed 2026-11-29, commit b3520eb)

Pages builds `packages.default.override { firstParentBase; baseCommitCount }`,
computed by `./build` from git. Mechatron builds `checks.site`, which is the
unstamped `packages.default`, fetched as `github:<repo>/<sha>`. The flake
also reads `self.rev`, so the same attribute differs by fetch mode
(`github:` gives `c3szw6qr…`, `path:` of the same source `hqv4j5fq…`). A
cached Mechatron output therefore can never substitute into Pages.

The proposal sent to the orchestrator: opt into Mechatron's prototype
`build-provenance/v1` input (as difz has).

- The flake stamps only from a record it validates at evaluation. The
  record's `source_nar_hash` must equal `self.narHash`, its base, tip and
  source must agree, and its revision must match its count. The flake
  never reads `self.rev`.
- Both runners build `packages.x86_64-linux.default` from `path:<source>`
  with the record input overridden.
- Pages makes both inputs from its full checkout: the source by
  `git archive` then `nix store add-path --name source`, and the record
  with the same construction.
- At b3520eb both came out identical to Mechatron's: source
  `3v1hg4ai…-source`, record input `1day6klw…-input` (byte-identical to
  Mechatron's own collector), revision `r334-b3520e`.
- PR builds and topic-branch `./build` go unstamped.
- Before deploy, Pages checks Mechatron's prefetched source against its
  own, and the built deriver against the evaluated drvPath.

Nothing gets implemented until mechatron-prime approves. Its provenance
path is still marked a prototype.

### The proof, on topic branch provenance-proof (2026-11-30, commit 3e43049)

mechatron-prime approved a non-deploying proof of the revised design only:
keep today's labels, add a distinct `branch` status, fail closed for
deploys alone. Branch `provenance-proof` carries the implementation:

- one stamp function, fed by a validated `build-provenance/v1` record for
  the exact artifact (`nix/build-provenance.nix` and its tests) or by
  `./build`'s base and count otherwise;
- `scripts/exact-artifact`;
- `./build`'s exact path for a yolo tip;
- `scripts/deploy-gate` (control B, yolo pushes only);
- a proof-only workflow step;
- `tests/exact-artifact.test.mjs` (control C).

At 3e43049, with a **simulated** primary record (Mechatron's preparer and
collector run standalone against a disposable records directory):

- Mechatron-style, Pages-style and `./build`-override evaluations gave one
  drv, `9gr149x8…`.
- Thelio and GitHub hosted run 46359292316 each built output `hlnc2l6z…`,
  NAR hash `sha256-Wwq4oOgv…`.
- `nix build --rebuild` was bit-identical.

Nothing went to yolo, and nothing was published or deployed. The branch
also carries a proof-only workflow step that would come out before any
merge.

Externally visible changes: PR and topic builds' status goes from
`verified` to `branch`. Their labels stay, through `scripts/build.mjs`,
the install check and the verify step. Whether to merge, and when, is
Peter's or mechatron-prime's decision.

### After the proof: a status-preserving alternative (2026-11-30, paper only)

mechatron-prime verified the proof independently. It describes it as
cross-runner construction and rebuild evidence with a simulated record,
not a real primary event or a cache hit. It then asked for a comparison
with a design that keeps `status` as it is today.

That design adds `provenance: "primary-record" | "git-first-parent" |
"none"` and has the deploy gate require `primary-record`. It is
recommended over the `branch` status, for four reasons:

- It is additive for every reader.
- Deployment stays exactly as fail-closed. The gate rests on drv and
  source equality, which no label can satisfy.
- An enum names the kind of evidence, where `primary: true` could not
  tell a validated record from Git metadata.
- The `branch` design's only advantage, existing strict readers
  tightening automatically, guards against mislabeling, not forgery,
  and no such reader is known.

The field changes every stamped drv once relative to today. The exact
artifact is still one drv per commit, because Pages, opted-in Mechatron
and `./build` all take the record path for a yolo tip.

The fleet's provenance hold covers only difz. Extending it to quiet_depths
needs a separate decision from Peter. Until then `provenance-proof` stays
unmerged with nothing more pushed to it.

### The pin at 631b726e (2026-11-30)

Hulk's alias-crash fix landed in elm-compiler as 45150c26, and branch
`elm-fork-pin` now pins that project's main at 631b726e (commit 286300a,
merged up to yolo a9fc70e).

- **Compilation:** every program compiles with the fork, ColdWatch and the
  harness included.
- **Tests:** a diagnostic build with the review dependency set aside passed
  the full Node suite with fork-compiled Elm. That is 849 tests, including
  every Elm-against-TypeScript differential test, plus all 8 browser checks.
- **Speed and results:** `scripts/elm-numbers-bench.mjs`, three alternating
  runs per compiler on the same machine and hour, shows no difference
  beyond noise (Float 4.2 against 4.2-4.3 ns, the opaque wrapper 169-174
  against 168-179, mantissa and exponent 998-1104 against 1042-1100). The
  kernel results are identical. Results are in
  `logs/numbers-bench-fork-631b726e.txt` and
  `logs/numbers-bench-0.19.2-rerun.txt`.
- **Still blocked:** the Elm review checks. The fork, at this commit and at
  ea649f37 alike, rejects the published `jfmengels/elm-review` 2.16.6 with
  AMBIGUOUS NAME, because `Review.Test` imports
  `Review.Error.ReviewError exposing (ReviewError(..))` and
  `Review.Rule exposing (ReviewError, ...)`, where the latter is
  `type alias ReviewError = Review.Error.ReviewError.ReviewError`. Three
  small modules reproduce it. Stock 0.19.2 compiles them; the fork does
  not. It is reported to Hulk, and the pin waits on that fix.
- **Not yet measured:** CI time. Mechatron shares Thelio's store, which
  already holds the compiler. GitHub's runners would build it from source on
  every push, which a hosted run will measure once the review checks pass.

### Merged at 6da8e0e1 (2026-11-30)

The fork's second fix, 5618d89f, no longer takes an import of a type
and of an alias to it as ambiguous. It was verified first on the
published jfmengels/elm-review 2.16.6, and then the compiler project
published main at 6da8e0e1. Pinned there:

- **Gate:** the complete gate passed locally. That covers elm-format, every
  program, elm-review with no errors, 849 Node tests and the 8 browser
  checks.
- **CI cost:** a hosted GitHub run of the same tree (46470062303)
  passed in 9 minutes, inside yolo's usual 6 to 10. The runner built the
  compiler from source in about 70 seconds, because its Haskell
  dependencies all come from cache.nixos.org. So the fork costs GitHub
  about a minute per push, and no project cache is needed for it.
- **Merged:** yolo got branch `elm-fork-pin` as 34847e5, whose tree is
  the tested branch tree.

## Nonzero divisors after rule retirement (2026-12-01)

The first increment after retiring the unused TypeScript rules strengthens the
existing geometry pilot. `NonZero` is opaque; a caller refines a finite value
with `nonZero`, handles zero in context, and passes the witness to `over`.
The quotient remains `Pending` until explicitly settled. The axis test keeps
its near-parallel branch, and a stationary sphere path keeps its point test.

The required Nix gate compiles a positive consumer and three consumers that
must fail type checking: an unrefined pending divisor, a forged witness, and
an unsettled quotient used as a finite value. Compiler diagnostics must name
the expected types; unrelated syntax or I/O errors do not count as success.
The positive consumer compares 6,000 individual box/sphere answers with the
preserved pre-pilot Float implementation, covering hits, misses, near-parallel
paths and stationary points inside a body. A private control weakens NonZero
to an alias of Pending: valid behavior still passes, but the compiler accepts
the forbidden divisor and the gate rejects that control. Compiler workspaces
and package-cache writes stay in unique disposable trees.

The existing geometry timing probe retained matching checksums. Before and
after this increment its best-of-five diagnostic ratios were 1.73 for boxes
and approximately 2.77/2.76 for spheres versus the preserved Float baseline.
Those are observations of the full original pilot, not accepted performance
anchors or a claim that its broader wrappers are free.

The owner's later partial-operation scope remains authoritative: ordinary
sums, differences and products stay on Float going forward. This increment
does not complete the number types, stored-field conversion, saturation or
fade audit, and does not authorize removing the existing NaN/signed-zero
compatibility functions. Those remain until the required invariants hold.

## Checked square-root domains (2026-12-01)

The next partial-operation increment adds opaque NonNegative inputs and a
squareRoot operation whose result is finite. The smart constructor checks a
Float, rejects negative/nonfinite/out-of-range values, normalizes negative zero
and follows the existing positive-underflow-to-MIN rule. Ordinary arithmetic
stays on Float. Hunter aiming scatter now checks its second random draw before
using the root. Its current RNG always produces a value in [0, 1); if that
contract ever fails, the caller uses zero scatter instead of invalid shot
coordinates.

The required compiler consumer adds root boundaries and 4,096 exact scatter
comparisons against the previous formula, including the next RNG state and
both signed and zero seeds. Two more invalid consumers must fail: an unchecked
finite argument to squareRoot and an attempt to forge NonNegative. A private
control aliases NonNegative to Finite: valid outputs still pass, but the
unchecked consumer compiles and the gate rejects the weakened contract.

NoRawPartialOperations is an Elm syntax rule for the converted CombatGeometry
and HunterReports modules. It resolves imports through elm-review's module-name
lookup, covering unqualified, qualified and aliased functions, higher-order
references, and infix/prefix division and powers. Its required isolated control
discovers every Sim.Finite consumer and injects eleven bypasses per module;
omitting a converted consumer from the rule therefore fails that control.
Checked code must pass before and after injection. This is the initial scope,
not a claim that every legacy partial operation has been converted.

## Saturated values at the save boundary (2026-12-01)

The audit reproduced a missing part of the owner's rules: boat, drone and ship
coordinates at ±MAX, ±MIN and in the subnormal range still restored, an autosave
could replace a previous good patrol, and slot/download creation proceeded.
The corrected boundary accepts zero and normal magnitudes strictly between
MIN and MAX. Nonfinite values are refused too. This does not complete typed
world fields or the removal of negative-zero compatibility inside the engine.

Sim.SavedNumbers checks every nested numeric value before restore migration,
using a work list instead of recursive descent through the JSON tree. A small
browser serializer enforces the same contract before autosave writes, slot
database access or download creation. Rejected autosaves preserve the previous
stored patrol. JSON's normal zero normalization and omission of undefined
object properties remain; a top-level value with no JSON representation now
throws before it can produce a malformed downloaded file. Boxed numbers from
another realm cannot bypass the numeric check.

The required suite checks all representable powers of two in both signs and
explicit boundary neighbors, 4,211 numeric cases in total, against both Elm and
the serializer. It checks a 20,000-level JSON tree, restore boundaries in three
kinds of coordinate, all three writers before external effects, and unchanged
JSON for valid data. Four retained regressions fail against the original
restore/autosave/slot/download code for the expected reasons. The existing
persistence, recorded-patrol and browser checks remain. The full local gate
passed 1,002 Node tests and all eight browser checks in commit 3eeb4bf.

NoRawPartialOperations now also covers SavedNumbers. Its required control
discovers three checked-number consumers and rejects all 33 injected bypasses.
The browser check is a storage adapter constraint, qualified against the
canonical Elm contract; it does not add a second patrol engine.

## Torpedo movement partial operations (2026-12-01)

TorpedoRun now uses a checked nonzero divisor for its remaining run time and a
NonNegative square-root argument for horizontal movement. Ordinary arithmetic
stays on Float. Fixed squares use multiplication, independently compared with
the prior power operation over 200,009 binary64 cases including signed zero,
subnormals, infinities and NaN. An invalid run-time division allows no further
flight; an invalid horizontal movement keeps the projectile's last position
for that moment instead of introducing invalid coordinates.

Finite.divisor checks a Float domain, and Finite.divide returns Settled so a
caller must handle range or indeterminate results before using a Float. Two
additional compiler consumers must fail: an unchecked divisor and treating the
settled result as a Float. Zero, nonfinite and saturated divisors, signed-zero
normalization, overflow, positive/negative underflow-to-MIN and indeterminate
numerators have explicit positive-consumer checks. The earlier over/Pending
interface remains for the original geometry pilot.

A private comparison ran the actual compiled combat updater before and after
this change on 4,096 torpedo cases: 1,638 moved, 1,024 stayed stationary, and
1,434 ended. All returned combat data, including RNG state, matched exactly.
The comparison was repeated after moving a heading calculation into the valid
movement branch as elm-review required. NoRawPartialOperations now covers all
four checked-number consumers; all 44 injected bypasses fail. The full local
gate passed 1,002 Node tests and all eight browser checks in commit 5ef2c84.

## Wake and lamp bearing geometry (2026-12-01)

SurfaceWake now checks interpolation divisors, heading conversion and wake
exposure before computing a sample. An absent crossing is represented by
Maybe instead of a negative infinity sentinel. Its existing side-by-side
renderer test compares over 4,000 ordinary and boundary crossings. The same
suite checks wake growth and aging. The old Elm code emits nonfinite wakes for
infinite and NaN speeds, which the regression now rejects.

LampBearingGeometry checks the observer-to-region distance and refines the
radius ratio to Unit before calling arcsine. The observer must be outside the
region, and a negative radius can no longer associate a bearing. It preserves
the old order of multiplication and division when converting angles. A
before-and-after compiled harness comparison matched 4,096 cases just inside
and outside the angular edge, with 2,048 matches and 2,048 misses. The old
worker associates a contact with a negative-radius region and fails the new
regression. The compiler rejects a Finite passed directly to arcsine, and the
positive fixture checks both endpoints, neighboring invalid values and zero.
Both converted modules are covered by the raw-operation review rule.

Shock is the first stored world field converted in this pass. The opaque
Shock type owns the two-second impact duration, exact zero and checked decay.
World and standalone boat decoders reject negative and nonfinite durations,
and both encoders write the existing numeric JSON field. The worker's direct
world-load path previously accepted invalid shock values even when the save
checks caught them. The new test fails on that old path, verifies canonical
zero, and steps a restored half-second duration to zero in two ticks.

## Checked hull contact and shoal geometry (2026-12-01)

HullGeometry now refines divisors for the closest points and contact direction,
and checks both square-root domains. Missing pose components use the zero
values the point calculations already use. The keel limit starts with a real
seabed sample. The legacy traffic resolver keeps its missing-value sentinel
locally while the broader NaN cleanup remains open.

The actual compiled harness matched the previous build on 4,096 hull-pair
cases (2,833 hits and 1,263 misses), 1,024 keel limits and 3,072 shoal nudges.
A retained shoal regression uses a real slope and verifies the 30 m limit
and an invalid overlap. The old calculation emits NaN coordinates for that
input. The checked operation keeps the hull at its starting coordinates.
All simulation square roots now live in the checked Finite implementation
or in the trusted Math hypot kernels. HullGeometry joins the raw-operation
review scope.

## Capsule contact, seabed damping and cooldowns (2026-12-01)

CapsuleGeometry checks the penetration and the divisions that produce the
contact normal. The existing renderer comparison matched all 4,003 cases,
including contacts on the centerline. The previous compiled Elm returned
contact records with NaN or infinite penetration for bad positions, headings
and radii. The retained regression reaches that actual path and the checked
version reports a miss.

Touchdown risk and damage use a checked divisor for the impact interval. A
before-and-after comparison matched 2,056 inputs for each operation, including
the exact thresholds and exceptional inputs. Seabed friction stops explicitly
at the smallest normal magnitude. It keeps the sign and the original result
above the threshold, verified on 4,096 ordinary cases, and finishes at exact
zero for both directions. The previous formula leaves a nonzero subnormal
under the same conditions.

The two cooldowns now use an opaque type. The sonar action starts a 15-second
cooldown and both photograph actions start a four-second cooldown. The tick
advances each to exact zero. The save format and page orders keep their
numeric fields. The round-trip checks cover invalid values and signed zero.
The worker checks verify that an invalid photo order returns an error without
a world update, then that the next valid order applies normally. Use
`Sim.Math.isZero` at this decoder boundary because bare Elm numeric equality
with zero admits NaN on the pinned compiler.

Commit 192d292 passed 1,010 Node tests, eight browser checks, eight compiler
rejections and 121 raw-operation bypass controls.

## Periscope travel and casualty settling (2026-12-06)

`Sim.Periscope` checks the mast step and leaves the mast where it is when a
tick would run backward or its fraction is invalid. At the normal floor,
raising waits for a representable extension and lowering finishes with the
mast stowed. Full travel takes three patrol seconds. `Sim.RescueOperation`
checks the casualty's settling interval. A nonpositive interval contributes no
gradual settling, and foundering still follows its own clock and rate.

Both modules join `NoRawPartialOperations`. The scripted review control
discovers 13 checked modules and rejects 143 raw-operation bypasses. Before
the conversion, the mast regression observed negative extension, and the
casualty regression observed invalid depth at zero age and duration.

## ROV flight, recovery and line tension

The hull geometry helpers for checked division now live in `Sim.Finite`.
`quotient` reuses a checked divisor for a vector and `ratio` checks a single
division. Both return a missing result for an invalid quotient. Recovery
then requests no extra turn or speed, a failed repair calculation adds
no repair and an invalid blast fraction adds no damage. With no valid
interval, a tether gets no extra load from separation speed.

`DroneFlight`, `DroneReturn` and `DroneLine` bring the review scope to
16 modules. The negative control rejected all 176 raw operations, including
qualified, aliased and higher-order forms. Stored-number and fade coverage
elsewhere remains open.

## Coverage across the simulation

`NoRawPartialOperations` now visits every `Sim` module. The reviewer
resolves the Elm names of division, powers, roots, inverse sine and
cosine, and logarithms. The remaining calls are listed by module,
function and expression in `RemainingPartialOperations.elm`. The count
of each expression must match. Duplicate, moved, changed and obsolete
entries each have a failing control. Adding a module requires no opt-in.

The first inventory found 336 calls across 63 modules outside the 22
entries in `Math` and `Finite`. Checked hull collisions, deck gun
ballistics, aircraft and save migration brought the count to 304 in 58
modules. This measures outstanding review work. It does not measure
the fraction of arithmetic executed by CoreMath.

An absent submerged wreck position now gives no underwater collision.
An invalid strafing direction produces no shot. A convoy scout with zero
or negative speed stops searching without moving backward. Gun drag,
seabed friction and damped vehicle motion end at exact zero at the
normal floor.

Restore reads a single nonnegative clock before either migration pass.
Each pass requires an opaque `SaveFields.Clock`. Missing values no longer
produce a NaN clock, sailing day or old torpedo count. Unbounded counters
use an explicit lower bound. Tests cover the first-tick shock migration,
lightning deadline, missing values and invalid counters. There are nine
compiler rejections and 379 raw-operation controls across 159 modules.
Further stored-field checks, arithmetic and fade conversions remain open.

## Ordnance, damage control and satellite fixes

`Finite.power` requires a nonnegative base and a finite exponent. Callers
must settle the result before using it. Positive bases round up to the
normal floor on underflow. Zero raised to a negative power reports
`Beyond`. Zero to the zeroth power stays one. The compiler tests reject
both an unchecked base and a caller that uses a result without settling it.
Player weapons and incoming damage now use the same scale with opposite
signs on the difficulty setting.

Guns and torpedoes choose the first hit without an infinite initial
distance. A tie preserves target order. A torpedo bearing survives an
overflow in its estimated arrival time, but the deadline is withheld.
The regression covers both an overflowing product and a finite travel
time whose addition to the observation time overflows. A normal closing
track keeps its original arrival.

Hull and equipment percentages, flood rates, seeker scores, launch
pitch, radio links and satellite progress use checked ratios. An unknown
depth holds the radio link. A satellite track requires a valid velocity
on both axes. The remaining inventory is 260 calls in 45 modules plus
23 primitive and compatibility calls in `Finite` and `Math`. The reviewer
rejected 489 injected bypasses, and the compiler rejected 11 invalid
programs.

The dry run of the combat, torpedo and reconnaissance mutation lists
checks 241 substitutions. It fails if a source is missing or a pattern
matches zero or multiple times. The regular suite checks that each of
these lists resolves its source and test paths, including a control that
misquotes a shell variable. Only a mutation run can establish which
substitutions the behavior tests detect.

## Checked operations across the simulation

The last 260 direct calls outside the arithmetic modules are gone.
The review rule checks all 160 simulation modules for division, powers,
roots, logarithms, arcsine and arccosine. Only `Sim.Finite` and
`Sim.Math` may implement these operations directly. Their 23 expressions
are pinned by module, binding, expression and count. The controls rejected
870 injected bypasses. They also rejected a new caller that added its own
exact exemption, and duplicated, moved, changed or stale primitive entries.

A fleet shot with no positive flight interval stays at its launch point
until launch, then appears at its destination with zero speed. A missing
patrol area contributes no recognition bonus. A sonar estimate needs
both velocity components. A collision needs a usable heading. An observer
with no position sees no lightning flash. The camera test checks the new
fallback for three nonfinite headings separately and reconstructs the old
rotations to verify the existing digest over all 1,600 samples.

A continuous Morse observation now examines at most two partial repeats.
If a whole repeat falls between them, all letters were visible. This avoids
a loop that stopped making progress when a repeat index grew too large to
increment. The regression includes an uninterrupted 10¹⁸-second observation
and two invalid intervals that must leave the watch untouched.

The propeller has no pressure ratio when the water is still relative to
the blades. Elm returns `Nothing` in that case and reports no cavitation.
The compiled program uses a safe divisor and encodes the missing reading
as zero, outside the range of physical ratios. The browser check covers
300 combinations of speed, depth and shaft condition.

A dry run resolved 858 mutation targets across the affected groups. This
checks that each edit applies exactly once. It does not count mutants killed.
The review rule covers operations with restricted domains. Stored fields,
ordinary arithmetic that can saturate and the remaining fade thresholds
still need separate checks before retiring the compatibility helpers.

## Stored collision, pressure and sonar timers

The submarine and ROV use independent `Cooldown` values for the delay
between collisions. `PatrolTime.Elapsed` counts the time under critical
pressure and the time since an active ping. Pressure exposure resets when
the hull leaves the critical zone. A fresh patrol keeps its existing
999-second ping age until a transmission resets it.

All four fields keep their numeric save representation. Restoring a save
and loading a world directly now reject negative times, nonfinite values
and both saturation boundaries. Zero is always positive. A bad elapsed
interval leaves the last valid reading in place. The four decoder tests
each caught an accepted negative time in the previous build. A separate
round trip verifies the two cooldowns end on successive ticks as the sonar
age increases. The standalone boat decoder sees the same invalid times
for both collision timers and pressure exposure.

## Full verification under load

Each of the 17 recordings used to run twice per transport. One run
checked outcomes and world digests and a second run inspected the fields
of every world. An observer now validates the actual world at every call
in the checked run. This removes 50,160 repeated calls across the two
transports. Each transport still runs all 25,080 calls. The tests require
an observation at every index, including unsampled steps and refused
restores. A deliberately corrupted recording must report the same first
mismatch and continue inspection through the last call.

Nix checks the packaged site before starting the Node and Chromium suites.
With eight or more build cores they can run concurrently. Each uses its own
home and runtime directories. The build waits for both exit statuses.
The verification controls cover success, either failure and simultaneous
failures under both scheduling modes. Mutation builds still run their
designated tests with the mutation reporter.

The browser runner splits the installed mission catalog into two groups,
keeping each patrol's play and both sets of worker measurements together.
Larger builders use separate Chromium profiles. Small builders run both
groups in one profile. The runner verifies the catalog against the briefing
and fails on a missing mission or a failed group. Node checks the standard
and long patrol saves independently and runs the complete recording archive
through each transport in a separate process.

The timing checks also cover three failures exposed under load.

- The last simulation reply can land after the briefing opens. Holding
  that reply until the slot label is requested reproduced a backup whose
  clock was zero and whose wake was already at 0.1 seconds. The worker
  correctly refused it. Both export formats and slot saves now capture the
  nested patrol data and station together before waiting for the label.
- A notice can expire while the browser is still waiting for its first
  frame. The controlled clock holds that frame for six seconds and requires
  a full 4.5 seconds of display time after it.
- The survey's first listening sweep can fill the contacts list while the
  interface check plots a waypoint. The check holds the patrol clock before
  launch, verifies the empty list at zero, then starts the patrol and selects
  a contact. The simulation still picks up contacts at three seconds.

## Patrol timestamps, propulsion readings and motion at rest

The port and starboard reload deadlines, gun noise, quiet watch, next
lightning strike, last collisions and onset of a blackout use an opaque
patrol instant. A past event cannot load with a future time. The deck
gun uses the same checked cooldown as the other equipment. A shot needs
a valid reload time before it can consume ammunition.

The shaft angle and RPM are signed. Cavitation is a fraction between
zero and one. The three readings keep their numeric save representation
and the optional fields can still be absent. The world, boat and restore
decoders check the bounds, reject saturated values and write positive zero.
Compiler controls try to substitute a signed reading for a fraction and
an elapsed interval for an instant.

Motion tests start just above the smallest normal magnitude in either
direction. At constant target depth the old build left subnormal ballast
and vertical speed after one tick. A yacht turning head to wind left
subnormal roll and sheet position. Neither patrol could reload. These
fades now end at zero, and the same patrols survive a save and restore.
The compiled dive program settles vertical speed before integrating depth.
Its check compares all three outputs on 585 inputs, including the normal
floor, signed zeros, nonfinite operands and ordinary travel.

These checks cover the listed readings. Other world and vessel fields
still use plain floats. Keep the compatibility helpers until all affected
fields and fades have been verified.

## Returning to an in-memory patrol

The page can keep more than one patrol while the worker holds one. On a
switch, the worker now validates every nested number in the incoming
snapshot before replacing its current world. Creation checks the seed and
the supplied difficulty settings. The same validation used by restore runs
on whole snapshots and configurations only. The frame path decodes each
numeric order as a checked reading, including chart routes, both gun axes
and the ROV controls. Frame duration, time rate and look angle are checked
before use. A rejected command leaves the held patrol in place.

The original worker accepted an infinite gun angle and an infinite frame
duration. It also accepted a ship position at MAX when switching patrols.
All six regressions failed on the previous build and passed on both worker
transports after the fix. The order tests enumerate the numbers in a real
command with its optional fields filled in and try nine invalid values at
each position. They then advance the active patrol and switch to a valid
one. The signed zero transport check and invalid gun action reports remain
separate contracts. These input checks do not prove every internal tick
can only produce valid numbers.

The two transport comparisons run in separate processes. Each still
compares every tick for both lengths of every mission. The long fleet
patrol runs separately from the two rescue patrols with the same steps,
clock, pause, save and restore. A test checks that each mutation campaign
keeps all the cases that used to share one file.

The scope angle, steering bearing, tower angle and tower pitch keep their
checked signed values in the world. An unrepresentable relative bearing
leaves the last valid angle in place. The reconnaissance archive sequence
and the day of the last New Year greeting are nonnegative safe integer
counts. The worker checks these domains on receipt, before an order can
change the patrol. A negative archive count used to pass in both transports.

World and restore checks pass bad numbers directly to Elm, before JSON
can turn a nonfinite value into null. A null scope steering bearing is
legitimate and releases the scope. A JSON number that parses as infinity
must still fail. Tests cover both cases and preserve the sign of real
angles while normalizing negative zero.
