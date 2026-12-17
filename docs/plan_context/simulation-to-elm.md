# Moving the simulation to Elm

The owner decided on 2026-11-27 that the simulation, now strict TypeScript,
moves to Elm along with the remaining game UI. This note records how, and why
the order of work looks the way it does.

## What constrains the approach

**Ports are asynchronous.** A probe in Node with the project's Elm 0.19.2
sent a value into a `Platform.worker` port and listened on its reply port.
No reply arrived before `send` returned, for single sends, repeated sends or a
send from inside a reply subscriber. The TypeScript step therefore cannot call
an Elm function in the middle of a tick, so modules cannot be swapped into the
running simulation one at a time.

**The step is one synchronous call per frame.** `app.js` calls `step(state,
dt, input)`, then the scene, audio and interface read the same object. After
the switch, Elm will own the patrol, take the frame's inputs through a port
and send back a snapshot for the renderer, audio and storage.

**Floating point matches to the bit.** Elm compiles to JavaScript and uses the same `Math.sin`, `Math.atan2` and arithmetic. Where Elm lacks a built-in, `Sim.Math` reproduces it exactly or both simulations share one formula; see Exact arithmetic below. Differential tests therefore compare with exact equality.

## Strategy

1. **Harness.** An Elm worker exposes the ported functions through one
   request port and one reply port. A Node test helper compiles it with the
   project's Elm, sends inputs, awaits replies and compares them with the
   TypeScript functions. The same helper runs under `./test`.
2. **Leaf-first ports.** Modules move in dependency order, deepest leaves
   first: an Elm module per TypeScript module under `elm/Sim/`, with exhaustive
   custom types where the TypeScript uses strings. Each port lands with a
   differential test over seeded random inputs and the edge cases its
   TypeScript tests already pin. The game keeps running the TypeScript during
   this phase.
3. **Saves.** Elm decoders read the version 1 save format with the same
   validation and upgrades as `patrol-restore.ts`. A corpus of saves made by
   the TypeScript simulation across every mission, seed range and phase must
   decode, step and encode to the same result in both.
4. **Switch.** Once creation, the tick, player orders and saves are ported,
   `app.js` drives the Elm patrol through ports and renders its snapshots.
   The TypeScript simulation stays one release as the test oracle, then goes.
5. **Frame time.** Before the switch ships, measure snapshot encoding, the
   port crossing and the JavaScript side per frame on a busy patrol, with a
   budget of 2 ms at 60 frames per second on desktop.

## Order (dependency level, lines)

- L0: acoustics 88, captain 60, debrief 16, difficulty 43, equipment 82,
  foundering 50, hull-design 12, mission-catalog 18, photos 41, seabed-rest
  35, sonar-strip 57, torpedo-tubes 47, torpedo-watch 62, watch-warnings 18
- L1: carrier 57, convoy-tracking 30, periscope 34, power-plant 74,
  recon-photos 18, rescue-operation 56, surface-motion 147, wreck-survey 41
- L2: coast 60, contact-readings 66, fleet-action 125, patrol-calendar 29,
  patrol-search 56, rov-flight 25, signal-lamp 116, surface-wake 128
- L3: cold-watch 182, environment 121, instant-replay 192, mechanics 50,
  mess-watch 53, mission-objective 57, sonar-imager 303, track-estimates 93
- L4: combat-geometry 32, early-end 110, patrol-reports 40, pressure 39,
  recon 204, seafloor 20, suspicion 52, vehicle-status 30
- L5: convoy-watch 204, hostile-tracks 116, hull-contacts 167
- L6: air-support 124, missions 312, systems 350
- L7: torpedo-run 185; L8: combat 225; L9: patrol-contacts 126, patrol-create 70
- L10: patrol-restore 213, patrol-tick 291

Sixty modules, 5,667 lines, measured from `typescript/sim.ts`. Rendering
helpers the scene evaluates every frame (surface height, environment) keep a
TypeScript copy for the renderer, checked against the Elm version by the same
harness, as the GLSL sea already is.

## Risks the owner accepted

A large rewrite; frame time across the port; save compatibility; and seeds
that replay the same patrol within each implementation but may drift slightly
between the TypeScript and Elm versions over a long patrol.

## Exact arithmetic (2026-11-27)

Floating point now matches to the bit after all, so differential tests compare
with exact equality, signed zeros and NaN included. `Sim.Math` reproduces
V8's `Math.hypot` and JavaScript's `%`, each checked on about 240,000 inputs.
Elm has no `exp`, `expm1`, `tanh` or `cbrt`, and its `e ^ x` differs from
`Math.exp` on 92% of inputs. The original port used the same `Math.pow`
formulas in both languages. The renderer now links to the compiled Elm
functions directly. An independent formula test checks the worker and renderer
on more than 40,000 inputs per operation, including signed zeros, NaN and both
infinities. A source check also prohibits unqualified calls to the four native
built-ins in shared simulation modules.

The JSON save writer calls `Sim.Finite.savable` directly. JavaScript runs the
native JSON replacer so `toJSON`, boxed numbers and formatting keep their
normal behavior. The tests cover the full exponent range and confirm that a
rejected value leaves storage and download state alone.

Two more differences surfaced while porting acoustics, and `Sim.Math` covers
both:

- Elm's `max`, `min`, `abs` and `clamp` are not JavaScript's for NaN and
  signed zeros (`max 0 (-0)` is -0, `max (0/0) 1` is 1, `abs (-0)` is -0).
- The optimizing compiler emits `x == 0` as `!x` and `x /= 0` as `!!x`, which
  treat NaN as zero; comparisons with other literals stay `===`.

Simulation modules use `M.max`, `M.min`, `M.abs`, `M.sign`, `M.clamp` and
`M.isZero`, and a test fails the build on a bare Basics version or a bare
comparison with 0 in `elm/Sim/` (outside `Sim.Math`).

**Captain names stay in TypeScript.** `captainName` normalizes to Unicode
NFC, which Elm's String cannot do. The page normalizes a captain's name before
the patrol sees it, and the Elm save decoder will accept the stored name as
already normalized, which the TypeScript validation guarantees for every save
written so far.

## Simulation boundary (2026-11-27)

The L0 list above came from an import walk that passed through the save
validator and one mixed module, so it counted page code as simulation:

- `sonar-imager` held both transmitter state, which the enemy's suspicion and
  the save read, and the recorder paper display. The simulation half is now
  `sonar-transmitters`, ported as `Sim.SonarTransmitters`; the paper display
  and `sonar-strip` stay in TypeScript with the renderers.
- `photos` is the archive of rendered images. The simulation never reads it
  (objectives count `s.photos`, which holds ship IDs); the page records
  captures and stores the archive under its own key. It stays in TypeScript,
  and the page will hold the archive beside the Elm model, so megabytes of
  image data never cross the ports each frame.
- `captain` stays in TypeScript for the reason above.

Both reach the simulation only through `patrol-restore`. When save decoding
moves to Elm, the page will split the archive and captain name off a save,
validate them with the TypeScript, and hand Elm the rest.

A test fails the build if any module the simulation reaches uses Three.js,
the DOM, a canvas, browser storage or `navigator`.

Level 1 so far: `Sim.ReconPhotos`, `Sim.ConvoyTracking`, `Sim.WreckSurvey` and
`Sim.Periscope` read their criteria straight from `PatrolMission`, so the
differential tests also confirm the generated catalog matches the Elm
records. Vessel kinds live in `Sim.Vessel`. `applyScopePose` poses the mast
model and stays with the renderer.

`Sim.RescueOperation` and `Sim.Carrier` follow. `carrierGroup`, which builds
whole ship records, waits for the Elm ship type: a ship carries 47 fields in
the TypeScript (the intersection of every vessel slice), and the vessel
dynamics modules settle what most of them mean, so `Sim.Ship` will be
designed with them. Until then the ports take extensible records naming the
fields they use, as the TypeScript slices do. `carrierDeck` is the
renderer's. Site kinds live in `Sim.Site`.

Three more modules mixed display state into the simulation, and each is now
split: the stern spray emitter (`stern-spray.ts`) and the wake's foam ribbons
(`wake-ribbons.ts`) are render buffers, and the instant replay recorder
listens on `replay-events.ts`, the channel the simulation announces replay
moments on. In the Elm port those announcements become events the update
returns, as the acoustics' receipts already are. The boundary test now also
fails on any class or typed array the simulation reaches.

`Sim.SurfaceMotion` brings the seeded hash the whole patrol draws from.
`Sim.Math` gained `imul` (Elm's `*` multiplies as doubles) and `toInt32`
(JavaScript's `| 0`, which is what Elm's `truncate` compiles to), each checked
against JavaScript on 20,000 inputs and every 32-bit edge.

**Porting trap: compound assignment.** `y += a + b` computes `y + (a + b)`,
not `(y + a) + b`, and the two round differently. The coast port first got
this wrong and differed in the last bits on 36 of 12,224 chart points. Keep
the whole right-hand side grouped. Every `+=` ported so far adds one term.

`Sim.PatrolCalendar` turns day numbers into dates with Howard Hinnant's
civil-from-days algorithm, the proleptic Gregorian calendar JavaScript's
Date uses, checked across the century boundaries of the 400-year cycle.
`Sim.Coast` builds a seed's coastline once (`coastline`) for the model to
keep, where the TypeScript memoizes it.

**Porting trap: strings.** Elm's string functions read characters and
misread unpaired surrogates (`Char.toCode` gives NaN for a lone high
surrogate; folding over a lone low surrogate swallows its neighbor).
JavaScript code that hashes IDs reads UTF-16 code units, so the simulation
reads text through `Sim.Text.codeUnits`, exact for every string.

## Dual implementation until the cutover (owner decision, 2026-11-27)

The game keeps running the TypeScript simulation until every module is
ported, then switches at once. Until then a ported module's rules exist in
both languages, and the owner has asked to be reminded of it whenever they
request a gameplay feature or fix. For any such change:

1. Tell the owner the change will be made twice, in the TypeScript the game
   runs today and in its Elm twin.
2. Change both. Each mirrored TypeScript module names its twin on its first
   line (`// Mirrored in elm/Sim/X.elm ...`); a test fails if a mirrored
   module lacks that line.
3. Extend the module's differential test (`tests/sim-*.test.mjs`) to cover
   the new behavior, so the two cannot drift.

A change to a module not yet ported needs only the TypeScript; the port
then carries it over.

## Checkpoint at one third (decided with the owner, 2026-11-27)

Once a third of the simulation's code lines are mirrored in Elm
(`node scripts/elm-port-progress.mjs`), porting stops, and we decide together,
on evidence, whether to complete the port or abandon it. The agent brings
the evidence below and its own recommendation. On 2026-11-27 the
figure was 20.4% (913 of 4,465 lines, 25 of 59 modules). The remaining
modules are the larger, stateful ones (systems, missions, the patrol tick,
restore, combat), so the evidence should say how far the leaf experience
predicts them. Bring:

1. **Pace.** Lines mirrored per working hour from the port commits, and how
   it changed as modules grew.
2. **Correctness cost.** The traps found (JavaScript arithmetic Elm lacks,
   the optimizer's `== 0`, unpaired surrogates, compound assignment,
   simulation modules carrying display state) and whether new ones still
   turn up; mutation survivors and what they revealed.
3. **Speed.** Elm against TypeScript per call for the hot paths already
   ported (acoustics, chart depth, surface motion, propulsion), and an
   estimate of a whole tick against the 2 ms frame budget.
4. **Size.** The optimized, minified Elm simulation against the TypeScript.
5. **Dual-change burden.** How many owner requests touched mirrored modules
   while both existed, and what each cost.
6. **The switch.** What remains beyond porting: saves, the frame loop through
   ports, replay events and sounds as update results, the renderer reading
   Elm state.
7. **Options.** Complete; abandon (delete the Elm simulation and keep the
   strict TypeScript, which the splits and boundary tests already improved);
   or anything in between, with the cost of keeping two simulations.


**Early speed reading (2026-11-27, Node 24, optimized Elm, best of five
after warm-up; nanoseconds per call, identical results in both):**

| Function | Elm | TypeScript | Ratio |
|---|---|---|---|
| `chartDepth` | 371 | 190 | 1.95 |
| `surfaceMotion` | 615 | 411 | 1.50 |
| `propulsion` | 498 | 157 | 3.17 |
| acoustics update, 96 heard sounds | 5,024 | 594 | 8.45 |
| `hash01` | 41 | 14 | 2.85 |

Arithmetic runs 1.5 to 3 times slower in Elm, from curried calls, record
copies and the exact-arithmetic wrappers. List-heavy code is worse: the
acoustics update makes five passes over its list where the TypeScript makes
two, and could skip them when nothing is due. A whole TypeScript tick takes
0.03 to 0.06 ms early in a patrol, and substeps are capped at 0.25 s, so
even 20x compression runs about two ticks per 60 Hz frame. At the worst
ratio measured, a tick would still fit the 2 ms budget several times over.
The checkpoint should repeat this with busy battle ticks and a committed
benchmark.

The acoustics gap was mostly the port's own design. A literal translation
made five passes, each allocating; one pass from the newest sound back took
the update from 5.0 to 2.6 µs, and returning the list untouched when nothing
is due or stale took it to 1.6 µs, 2.3 times the TypeScript (and that figure
includes the benchmark's own list-length passes). Ported code should be
written for Elm's data structures, not transliterated.

**Porting trap: number formatting.** JavaScript's `toFixed` rounds the exact
binary value half up, so `(0.15).toFixed(1)` is "0.1"; rounding `x * 10` gets
such cases wrong. Five simulation modules format numbers with it, so
`Sim.Text.toFixed` reproduces it exactly with Dekker's error-free product,
checked on 80,000 values and 42,000 near-ties.

**Porting trap: comparisons.** Elm emits JavaScript's `<`, `>`, `<=` and
`>=` only when one side is a literal. Between two variables it calls
`_Utils_cmp`, which counts NaN as greater, so `a > b` and `a >= b` come out
true when either is NaN, where JavaScript says false. `<` and `<=` keep
JavaScript's meaning. Found by a surviving mutant in the weapon geometry;
34 comparisons were flipped (`b < a` for `a > b`), NaN cases now cover the
ones a NaN state could reach (pressure level, wreck visibility, survey
completion), and a test fails the build on any `>` or `>=` in `elm/Sim`
without a literal on its right.

**For the save decoder.** `Json.Decode.maybe` and `oneOf [ field, succeed
default ]` treat a present but malformed field as missing. The harness uses
them on well-formed test data; the Elm save decoder must instead fall back
only when a field is absent, as the TypeScript validation does.

**Environment (2026-11-27).** The sea shader's wave sum and the underwater
daylight moved to `typescript/sea-shading.ts`: only the renderer uses them,
so they stay TypeScript after the cutover. The unused `SEA_GLSL` was removed.
The mutation check of `Sim.Environment` was stopped by the session's
low-memory guard after 26 of 50 mutants: 23 failed the tests, two were
equivalent (the first front's blend guard, now removed from the Elm, and the
dawn/dusk hour threshold, where no hour between 11 and 12 has mid daylight),
and `weather-order` reported nothing. The other 24 have not run.

## Checkpoint revised: run toward the hard parts (2026-11-27)

A side agent pointed out, and the owner agreed in the spirit of "run toward
the problem, not away from it", that leaf-first ports the easiest standalone
pieces first, so the pace of the first third understates the rest. What
remains holds the largest, most tangled modules (systems, missions, the
patrol tick, save restore, combat), two shared data shapes the port has so
far worked around (the 47-field ship record and the sonar contact record),
and the switch of the game loop itself, which no line count includes. The
port had already started steering around the contact record.

So the checkpoint no longer fires at a third of the lines. Before it:

1. Design the shared ship and contact records, with save decoders that
   reject exactly what restore rejects (the JSON decoders must fall back only
   when a field is absent, never when it is malformed).
2. Port track estimates and one large tangled module on them, logging time.
3. Spike the cutover: drive real ticks through Elm in the browser and
   measure the boundary's per-frame cost.

The checkpoint then brings a bottom-up estimate per remaining module and for
the switch, not the early pace multiplied by three.

## Tooling: a timed-out test is not a passing test (2026-11-27)

Node's test runner, stopped by `timeout`, prints its summary with the
unfinished tests counted as canceled and `fail 0`. The mutation script read only
the fail count, so a mutant whose test was canceled looked like a survivor;
`delivered-stops` in the signal lamp was one. Tests ran long because
`assert.deepEqual` on a batch of thousands of differing results builds a
full diff, which took minutes and plenty of memory, and may have added to the
pressure that stopped the environment run. The tests now compare batches with
`sameResults` (the same strict equality, reporting the first differing call),
mutants fail in about five seconds, and the script counts a run as a survivor
only when it finished with no failures and nothing canceled.

## Hard-part log (agent wall-clock, for the checkpoint)

| Item | Time | Notes |
|---|---|---|
| Ship record (`b8f478b`) | about 30 min | type printed by the checker, survey of saves, decoder and parity tests; found two type holes |
| Contact record (`4689d7b`) | about 12 min | reused the ship method; found restore's migrations |
| Missions: layout, objective, fleet battle (114 lines, one Elm module) | about 25 min | matched on the first run; 51 of 51 mutants killed |
| Rescues and surveys (119 lines, two Elm modules) | about 40 min after the audit and site record | setup matched at once; two test fixes; four restore gaps fixed first; 65 of 65 mutants killed |
| Convoy and allied lamp watch (188 lines, three Elm modules) | about 30 min | matched once the test dropped a bookkeeping flag; 58 of 58 mutants killed |
| Contact reports, ping and photographs (114 lines, two Elm modules) | about 25 min | matched once the test passed both languages the same look; a restore gap fixed first; 52 of 52 mutants killed |
| Orbital reconnaissance (196 lines, three Elm modules) | about 20 min after the TypeScript fix | matched on the first comparison; save checks tightened in the TypeScript first; 69 of 74 mutants killed, the other five equivalent |
| Combat (209 lines, four Elm modules) | not measured (written across a context break) | matched once the test stated the one deliberate difference (a player torpedo's launcher and aim); two TypeScript save checks fixed first; 61 of 62 mutants killed, the last equivalent |
| Torpedo runs (130 lines, four Elm modules) | about 60 min | matched on the first comparison; 54 of 55 mutants killed, the last equivalent |
| Air support (115 lines, two Elm modules) | about 40 min | matched on the first run; found and fixed a TypeScript bug first (a surfaced boat's bomb depth); 55 of 55 mutants killed after four input gaps closed |
| Early end (90 lines) | about 15 min | matched on the first run; 18 of 19 mutants killed, the last equivalent under the real mission catalog |
| Cold watch (176 lines, five Elm modules) | about 45 min | matched on the first run; 108 of 108 mutants killed after the tests met rarer encounters and coastal passages |
| Hostile hunters (107 lines, two Elm modules) | about 30 min | one representation difference (null against Nothing), normalized; 41 of 41 mutants killed after two input gaps closed |
| Mission objectives (49 lines) | about 15 min | matched on the first run; 13 of 13 mutants killed after two test gaps closed |
| Mess watch (48 lines) | about 20 min | matched on the first run; 34 of 34 mutants killed |
| Fleet action (118 lines, four Elm modules) | about 25 min | matched on the first run; the mission handler threads through the state in order |
| Systems (327 lines, seven Elm modules) | about 35 min | every function matched on its first full run; the slices compose the earlier ports (pressure, power plant, periscope, hull geometry) unchanged |
| Boat and drone records | about 20 min | systems and limits as records with exhaustive accessors; restore's eight boat migrations inventoried, not ported |
| Sound record | about 13 min | fits the acoustics' `Heard` record as it is (`id : Int`, `power : Maybe Float`), so the ported update runs on saved sounds |
| Hull contacts | about 20 min | identity became roles, mutation a threaded fold, `hurt` a parameter; three modules to stay under 500 lines; the Carrier port's `Int` hits met the ship record's `Maybe Float` |
| Track estimates | about 15 min | first port on the shared records; the omniscient chart's exact marks became their own type, since they are not contacts |

The early leaf ports ran about 10 to 20 minutes each for 30 to 150 lines.

**Track estimates.** The omniscient chart's exact marks carry no bearing,
confidence or method, so they are `Exact` entries beside `Observed`
contacts rather than contacts. A reconnaissance track's untyped fields are
trusted only with the right type, as the TypeScript's `typeof` checks do;
one difference remains: a track naming a kind the game does not have leaves
the contact's kind as it was, where the TypeScript would copy the string.
Recon builds tracks from real ships, so no patrol can produce one.

## Cutover spike, part one: the boundary (2026-11-27)

`scripts/elm-boundary-bench.mjs` sends busy patrols' ships and contacts
(saved ten minutes in) through an Elm worker's ports, decoding them with the
shared records' decoders and encoding them back, 200 to a batch so the
figure is the work, not the port's scheduling. Node 24, optimized Elm:

| Patrol | Ships | Contacts | Save | Ships and contacts | `JSON.stringify` of the save | Elm round trip | Share of a 60 Hz frame |
|---|---|---|---|---|---|---|---|
| Fleet action | 9 | 2 | 19.7 KB | 4.9 KB | 0.083 ms | 0.256 ms | 1.5% |
| Carrier hunt | 4 | 4 | 18.7 KB | 3.3 KB | 0.085 ms | 0.156 ms | 0.9% |
| Convoy defense | 7 | 6 | 30.9 KB | 5.3 KB | 0.142 ms | 0.265 ms | 1.6% |
| Convoy attack | 6 | 6 | 17.7 KB | 4.4 KB | 0.080 ms | 0.205 ms | 1.2% |
| Reconnaissance | 7 | 7 | 17.3 KB | 4.6 KB | 0.081 ms | 0.206 ms | 1.2% |

Reading: the Elm round trip runs about 2.5 times JavaScript's own
serialization. Scaled to the whole save, sending all of it across every
frame would cost roughly 1 to 1.5 ms, affordable but not free. If Elm owns
the state, only the outbound half crosses each frame, and a snapshot of what
the renderer draws would be far smaller still. Part two, the same in a
browser with real ticks, needs headless Chromium, which the session's
low-memory guard stopped; restarting it waits for the owner.

## The large sample: hull contacts and systems (plan, 2026-11-27)

Chosen because `systems` is the largest module (350 lines) and depends only
on `hull-contacts` (166) and the replay channel, while `combat` and the
patrol tick sit on long chains of unported modules. What makes it hard:

- `resolveTraffic` compares bodies by identity (`a === s`, `body === s.site`)
  across the player's boat, the site, ships and throwaway wreck copies. The
  Elm port names each body's role instead (boat, site, ship by index,
  wreck copy) and threads one state through the pairs in the same order,
  since a ship pushed in one pair is the ship the next pair sees. Hits on a
  wreck copy are discarded, as the TypeScript discards the copy.
- It calls back into `systems`' `hurt`, which the Elm takes as a function
  parameter so its effect lands at the same moment; replay moments become
  returned events.
- `systems` owns the player's `Boat` record, the third shared shape, which
  the port takes as an extensible record naming the fields each function
  uses, as the TypeScript slices do.

**Hull contacts, done.** Differential tests cover 6,000 hull pairs, keel
limits and shoal pushes over real shoals, and 1,200 traffic scenes resolved
pair by pair: the boat among ships of every kind, sites (one of them
drifting), settled wrecks, collisions on cooldown, sheared periscopes,
groundings and civilian losses with and without the boat to blame. Of 31
mutants, two survive by explanation: the near-parallel determinant guard
(both branches reach the same closest points) and the tie-break between two
equally deep part pairs (an exact floating tie needs a measure-zero
arrangement). The TypeScript's `a !== s.site` in the vertical push is
redundant, since a site weighs nothing unless it floats; the Elm drops it.

**Seams between slice-based ports (evidence for the checkpoint).** Ports
that each took an extensible record naming only their own fields chose
types independently, and the shared records expose the disagreements:

- `Sim.Carrier` takes `directHits : Int` (the TypeScript's `?? 0`); the ship
  record holds `Maybe Float`. Hull contacts adapts at the call.
- `Sim.Pressure` takes `repairLimits` as a record with a `hull` field and
  `Sim.PowerPlant` takes `systems` as a record of named systems, while
  `Sim.HullContacts` took both as `Dict String Float`. Records win: a missing
  or misspelled system fails to compile instead of reading NaN at run time
  (the fleet's omission rule), and the older ports already use them.
  `Sim.HullContacts` now names the one system it touches. A first attempt
  went the other way, moving `Sim.Pressure` to a map (`3fcadcf`); it was
  undone once the power plant showed the pattern.

Each seam is small, but the integration work is real and grows with the
number of ported modules; a line count never shows it.

**Systems pulls in more shared records (2026-11-27 14:05).** Every module
`systems` calls is ported, but `systems` itself needs three shapes no port
has pinned down: the player's boat (the `Boat` interface, about 60 fields),
its drone (about 25), and the acoustic sound. The Elm acoustics takes sounds
as an extensible record (`Heard a`) and never ported `emitSound`; the
TypeScript's sounds carry open extra fields (`own`, `shot`, and the
`droneHit` flag `systems` reads). Each must be surveyed and decoded as the
ship and contact records were. This is the pattern the checkpoint should
weigh: the large modules each pull in shared shapes, and those shapes are
where the remaining cost concentrates, more than in the lines themselves.

## Systems ported (2026-11-27)

`systems.ts` (327 code lines, the largest module) is mirrored in seven Elm
modules, each under 500 lines: `Sim.Systems` (system damage, `hurt`, onboard
explosions), `Sim.DroneOrders` (launch, recall, drone damage and loss),
`Sim.BoatMotion` (the tick: propulsion, steering, depth keeping, the plant),
`Sim.DamageControl` (air, fuel leaks and fires, flooding, repairs),
`Sim.SeabedContact` (landing and scraping), `Sim.DroneFlight` (the drone's
tick), `Sim.DroneReturn` (the return lane) and `Sim.DroneCollisions`.
`replay-events.ts` became `Sim.ReplayEvents`: the TypeScript announces to a
listener found by object identity, the Elm patrol appends to an outbox the
game will drain, and the tests compare the outbox against what the
TypeScript's listener received. `Sim.Status` gained the compromised, expired
and convoy-lost statuses with an exhaustive list. About 35 minutes from the
first module to green tests, on top of the records designed earlier; every
function matched on its first full run except one test-data slip.

The differential tests run every saved patrol through each function, plus
scenarios for every branch, with rare random events (vapor explosions, fire
starts, cook-offs) forced by searching for random-stream seeds whose first
draw falls below the event's odds. Both sides go through JSON, as saves do.

Lesson: run `elm-review --fix-all` only on code whose callers exist. Run
over modules written ahead of their users, it deleted their unused
constructors and functions; fix specific rules with `--rules` instead.

Mutation check of the systems port: 43 mutants, 42 killed, one equivalent
(`|turn| < |yaw|` against `<=` in the yaw overshoot: equality with matching
signs means `turn` and `yaw` are the same number, so either choice gives the
same heading). The first pass left 15 survivors, every one a test-input gap,
not a port difference: thresholds no case sat near (flooding at its cap,
the recall clearance, the power watch, the flood alarm, the scrape log, the
link alarm, pressure-wave reach, the hatch stage, a slow hull contact), seeds
on only one side of each fire's odds, and, worst, ship and casualty
collision cases that never reached the collision code, because those hulls
lay beyond the drone's 100 m link and the drone was lost first. Each gap got
a case placed on its threshold, the boat now sits 40 m from every collision
test point, and a guard asserts a drone does strike a ship.

## Compare numbers exactly, never through JSON (2026-11-27)

The systems tests passed both sides through JSON before comparing, which
turns NaN and both infinities into null and -0 into 0. A port that produced
Infinity, -Infinity or -0 where the TypeScript produced NaN or 0 would have
passed: three planted mutants of exactly that kind survived. The tests now
copy results with `exact` (tests/sim-harness.mjs), which keeps every number
and drops only undefined keys, and `sameResults` compares with
`isDeepStrictEqual`, whose `Object.is` semantics keep NaN, Infinity,
-Infinity, 0, -0 and null apart. A self-test in sim-math holds the comparison
to that, and hits of infinite size joined the cases. (The hurt test first
asserted that its NaN results reached the comparison as NaN; those results
were a bug, fixed below.) All three mutants now fail the tests. JSON
stays only where the thing under test is itself a save (record codecs, save
validation).

## Fix TypeScript bugs first, never copy them (owner rule, 2026-11-27)

When porting turns up a bug in the TypeScript, do not reproduce it in Elm.
Fix it in the TypeScript first, with a regression test that fails before the
fix, then port the corrected behavior, so the differential tests hold both
languages to the right answer rather than the same wrong one. Bugs found in a
module already ported are fixed in both, TypeScript first.

First case: `hurt` rejected hits of size `<= 0`, which NaN passes, so a NaN
hit left the outer hull and the flooding NaN, and an infinite hit flooded the
boat while `damagePart` spared its pressure hull. The port had copied this.
`hurt` now rejects any hit whose size is not a finite number, as
`damagePart` and `damageSystem` already did (tests/equipment.test.mjs holds
the TypeScript to it; the differential test's guard asserts such hits change
nothing).

Candidates for the audit of modules ported before this rule:
- `power || 1` in acoustics.ts, mirrored in `Sim.Acoustics`: a sound of zero
  power counts as full power. Probably meant `??`; check its callers.
- Guards of the form `x <= 0` or `x < limit` on values that can be NaN.
- `||` defaults on numbers, non-null assertions (`!`), and the partial
  operations (division, `sqrt`, `acos`, `log`, `exp`, `**`) where their
  inputs are not already bounded.

## Fleet action ported (2026-11-27)

`fleet-action.ts` (118 code lines) became four Elm modules: `Sim.FleetAction`
(the battle), `Sim.FleetTheater` (layout, side counts, echo affiliation),
`Sim.FleetVolleys` (volleys in flight) and `Sim.FleetActionSaves`. The
mission's per-event handler is a function threaded through the state in the
TypeScript's order. About 25 minutes of work, matched on the first run; no
TypeScript bugs found in it. Mutation check: 52 mutants, 51 killed. The one
survivor relaxes `arrives <= launched` to `<` in save validation, which is
equivalent: the rules before it require `launched <= time < arrives`, so with
a finite time (restore guarantees one) the check can never decide. The first
pass also left the 1800 m turn-back distance unchecked, since the far units
stood 2,600 m out; theaters with units at 1,760 to 1,840 m now pin it.

## Audit of modules ported before the rule (2026-11-27)

Swept the 40 TypeScript modules carrying the Mirrored marker at d5ba3a1,
plus fleet-action.ts, for the shapes the NaN-hit bug had: `||` defaults on
numbers, non-null assertions, early returns that NaN slips past, and partial
operations (`sqrt`, `asin`, `acos`, `log`, `**`).

Fixed, each in the TypeScript first with a regression test that failed
before the fix, then in Elm, with the differential tests widened to cover
the case (they failed against the unfixed Elm, as they should):
- `hurt` (d5ba3a1): NaN and infinite hits.
- `damageDrone`: the same `amount <= 0` guard; a NaN or infinite hit damaged
  nothing (`damagePart` refuses it) but still logged a drone impact.
- `perceivedSound`'s `power || 1`: a zero-power sound played at full power,
  an infinite power gave the unclamped gunfire and thunder path an infinite
  gain, and a negative power a negative one. Power is now loudness: a finite
  power floored at zero, and 1 when missing or not finite. Every sound the
  game emits has a positive literal power, so none of this was reachable in
  play.

Checked and left alone: `|| 0` on optional depths, altitudes, pitches and
speeds (absent or NaN becomes 0, and 0 stays 0); `Math.sign(speed ||
targetSpeed || 1)`, a deliberate direction fallback; non-null assertions on
static mission lookups, `point!` (only bow hits, which need a point, reach
it), `estimateAt` straight after `fixContact` stores a finite fix, the fleet
action's targets (validTheater guarantees them) and weather lookups over
their own keys; `sqrt` in `pushOffShoal` (slopes under 1e-8 return first) and
the wake (exposure only grows from 0), `asin` in the signal lamp (only when
range exceeds radius), `tanh` (clamped past ±20); early returns on state that
restore validates as finite.

What a sweep like this cannot find: wrong formulas or logic that both
languages share. The differential tests only prove the two agree, so those
need gameplay tests and review.

## Mess watch ported (2026-11-27)

`mess-watch.ts` (48 code lines) became `Sim.MessWatch`, with aircraft phases
as the closed type `Sim.AircraftPhase`. About 20 minutes; matched on the
first run; all 34 mutants killed. The port's neighbor fix: `activeVolleys`
now takes the nested `convoy.shot` and `traffic.volleys` fields the patrol
really has, where the fleet-action port had flattened them. Under the
fix-TypeScript-first rule, new games now start with `shock: 0` instead of
leaving the declared number undefined until the first tick. The project's
arithmetic test caught a `/= 0` (Elm compiles comparisons with zero to
JavaScript truthiness); `M.truthy` mirrors the TypeScript's truthiness test.

## Mission objectives and hostile hunters ported (2026-11-27)

`mission-objective.ts` (49 code lines) became `Sim.MissionObjective`, about
15 minutes, matched on the first run; 13 mutants, all killed once two test
gaps closed (an "exactly at the gate radius" point placed with sine and
cosine missed the radius by rounding, and the rescue and survey stand-ins
could not see a changed tick).

`hostile-tracks.ts` (107 code lines) became `Sim.HostileTracks` and
`Sim.HunterReports`, about 30 minutes, matched on the first run except one
representation difference (TypeScript's `tracking: null` for a hunter that
gave up, Elm's `Nothing`), normalized as the ship-record tests already do.
Restore guarantees every hunter report a depth, course and speed, so the Elm
report requires them, turning that invariant into a type. 41 mutants, all
killed once the inputs gained hunters just either side of each weapon's
reach and a zero-length tick (an alert lands on exactly 42 only by chance
after an update). The systems helpers for the debrief, the random stream and
sound now take only the fields they use, and sounds can carry an altitude.

## Cold watch, early end and air support ported (2026-11-27)

`cold-watch.ts` (176 code lines) became five Elm modules: `Sim.ColdWatch` (the
tick, landings and the player's signals), `Sim.Stands` (shared types and
helpers), `Sim.StandDecisions` (each ship's turn), `Sim.TrafficEncounters`
(the schedule and arrivals) and `Sim.TrafficSaves` (save validation), about
45 minutes, matched on the first run (`f817ece`). The patrol's callback is a
typed signal called in the TypeScript's order, because the patrol draws impact
ids from the same sequence as volleys. Mutation testing killed 80 of 108
mutants at first: the long replays rarely met damaged, flooded or disabled
ships, carriers, recent attacks on the player, narrow temperament bands or
coastal passages. 5,000 random single turns, 900 arrivals placed mostly near
the coast (some in shallows or ashore, so that groups find no passage), and
four more save breakers closed the gaps; all 108 now fail the tests
(`66dbbd3`). The tests had also hardcoded half a day as 43,200 seconds; a
game day is 2,880, so they read it from the calendar now.

`early-end.ts` (90 code lines) became `Sim.EarlyEnd`, with `Sim.PatrolPhase`
typing the patrol's objective and extraction phases, about 15 minutes, matched
on the first run (`73b83de`). Of 19 mutants, 18 fail the tests once a briefed
target's hull can sit between 0 and 1. The last turns the foundering carrier's
"any briefed target doomed" into "every briefed target doomed", which cannot
differ while the only mission with that rule briefs a single carrier: an
equivalent mutant under the real catalog.

`air-support.ts` (115 code lines) became `Sim.AirSupport` (the sortie, its
report and requests) and `Sim.AircraftFlight` (flying it), with
`Sim.Ordnance` typing blasts and gun rounds for combat to share, about 40
minutes, matched on the first run (`0818c0b`). Porting it turned up a
TypeScript bug, fixed first (`48db130`): a depth bomb's fuse read
`report.depth || 40`, meant for legacy reports saved without a depth, so a
report of a boat on the surface (depth 0) set the bomb for 40 m instead of
the 15 m minimum. It now reads `?? 40`, with a regression test for a surfaced,
a deep and a legacy report. All 55 mutants fail the tests once the inputs
reached each threshold: an island base over open water (restore checks only
that the base is finite), a falling plane ending a tick between -10 and -5 m,
a plane flying home on a tick short enough that the 10 m arrival floor binds,
and a strafing cooldown ending a tick between 0 and 0.1 s.

## Torpedo runs ported (2026-11-27)

`torpedo-run.ts` (130 code lines) became `Sim.Torpedo` (the torpedo and its
launch), `Sim.TorpedoCourse` (steering), `Sim.TorpedoStrike` (strikes) and
`Sim.TorpedoRun` (each moment's run), about 60 minutes including the harness
work, matched on the first comparison (`8f20c9f`). An enemy torpedo's
launcher and aim live in its owner, so a player's torpedo cannot carry them.
The strike calls both the boat's damage and the carrier's alarm, so the
shared patrol harness grew to decode the mission, torpedoes, aircraft,
blasts, gun rounds, noisemaker and reports, and the difficulty record gained
its air-support switch.

The first full gate failed where the local run passed: the build replaces
`src/` with compiled modules, and the test imported the TypeScript source
directly, so its replay listener sat on a second copy of the replay module
and heard nothing. Importing through `src/` like every other test fixed it.

Mutation testing killed 42 of 55 mutants at first. The long runs never met a
torpedo near its 180-second life, a submarine or ship missing its depth or
noise, a ping falling due between 2.4 and 2.5 s (quarter-second ticks keep
ping ages on a 0.25 grid), climbs and dives through a hull's top or bottom
face, ships riding low, a run reaching its run-out exactly, or a diverted
torpedo striking its intended neutral. Wider runs and 1,500 constructed
single ticks now kill 54. The last makes a torpedo recheck a noisemaker it
already checked; the diversion roll is a hash of the torpedo and the
noisemaker's time, so the recheck always repeats the first answer: an
equivalent mutant.

Porting `combat.ts` turned up two TypeScript fixes, made first: the deck gun
silently refused an aim that was not a finite number (`f5d0c77`), and a
saved torpedo's id passed validation as any finite number, though ids come
from the integer weapon sequence.

## Combat ported (2026-11-27)

`combat.ts` (209 code lines) became `Sim.Combat` (the boat's torpedoes and
deck gun, an enemy's torpedo, and each moment of combat), `Sim.GunRounds`
(shells in flight), `Sim.ShipDamage` (flooding, sinking, collapse and
settling) and `Sim.TorpedoSaves` (checking and completing saved torpedoes),
at `1e833e0`. It was written across a context break, so its time was not
measured. The shared patrol harness now decodes contacts, tubes, the deck
gun and the crew's quiet watch.

Porting found two more TypeScript gaps, fixed first: a saved torpedo's id
passed as any finite number though ids are whole (`9d6b0f1`), and its
intended target and lock were never checked as ship ids (`4eeeb53`). One
deliberate difference remains: a player's torpedo has no launcher or aim in
Elm, so a damaged save giving one those fields loses them, where the
TypeScript keeps them unread.

Mutation testing killed 45 of 62 mutants at first. The played patrols never
put a boat between 90 and 100 m at a launch, a warship just past the run
setting, an opponent 5 to 6 km from the deck gun, a submarine 8 to 10 m down
under a plunging shell, a boat 2 to 3 m down under strafing, a splash 120 to
150 m from a ship, a shell striking between 4 and 5 m above the waterline,
the carrier struck before her aircraft were up, a doomed carrier or a listing
ship flooding, or a wreck crossing the depths at which it collapses. Wider
inputs and 1,200 constructed single ticks now kill 61. The last removes the
charge's "has an air time" test, which `elapsed < air` already implies
because `elapsed` is never negative: an equivalent mutant.

## Orbital reconnaissance ported (2026-11-27)

`recon.ts` (196 code lines) became `Sim.Recon` (the task, its request, radio
link and panel), `Sim.ReconPasses` (each moment: uplink, overpass, two
exposures, processing and the transfer home) and `Sim.ReconSaves` (a saved
task read with every check restore makes), at `3a2ec96`, about 20 minutes
after the TypeScript fix, and matched on the first comparison. An image's
size and an area's footprint are fixed, so the Elm types do not store them;
the encoder writes the constants back. A phase missing a time its update
reads holds where it is, which saves now refuse to reach.

Porting found the save checks too loose, fixed first (`4216822`): a
photographed ship's kind, name, military flag and side, a frame's weather
name, an identified track's fields and a daytime scene ship's kind went
unchecked, and a saved tasking, imaging or processing phase could lack the
start time its update reads, which JavaScript then read as zero.

Mutation testing killed 53 of 74 mutants at first. The played tasks never
requested a square 19 to 20 km out, on a finished patrol, with a negative
clock, or while a task was busy past its cooldown; never met a storm between
0.5 and 0.6, daylight between 0.25 and 0.3, cloud between 0.35 and 0.4,
light rain under thin cloud, or the clouds' floors; never photographed a sunk
ship, exposures under a second apart, or a delivery after a long cooldown;
and never saved a negative wave scale or a completed task without its
receipt time. Constructed requests and moments now sit on each, and 69 mutants fail the tests. Five
mutants are equivalent: the link's floor at zero depth (a negative depth
reads the same), the panel's guard against a NaN progress (saves cannot hold
one), a queued task's link check (the uplink step already returns the task
untouched when the link is down), unique track ids (implied by the scene
ships' checks), and the refusal of a negative clock (saved cooldowns are never negative, so the cooldown check already refuses it).

## Contact reports, the ping and photographs ported (2026-11-27)

`patrol-contacts.ts` (114 code lines) became `Sim.ContactReports` (a ship
sighted, heard or ranged, the fix each method earns, and lamp fixes) and
`Sim.PatrolContacts` (the periscope's view, the active ping, photographs,
the noisemaker and depth charges), at `a78006b`, about 25 minutes after
reading began, and matched once the test passed both languages the same
look. Its `fire` is combat's `launchTorpedo` and needed no port. The shared
patrol harness grew to decode the contact numbering, the convoy's shot, the
fleet battle, traffic, the search area, ping timers, torpedo tracks,
photographs, noisemakers left and the boat's alert.

Porting found a restore gap, fixed first (`c6cfb65`): a saved ship's depth
was never checked, so a submarine saved without one would have an active
ping estimate a NaN depth for her. Restore now requires a finite depth when
present and one on every submarine.

Mutation testing killed 41 of 52 mutants at first (one pattern did not
apply). The played patrols never sighted a ship close aboard, met a
submarine deeper than 300 m, a boat between 15 and 16 m, a search site 1.4
to 1.5 km off, torpedoes 5 to 6 km away, fleet volleys in flight near the
ping's reach, a disabled opponent in earshot, a contact already holding a
guess at its side, or an incidental merchant in the reticle. Wider inputs
and constructed photographs now kill all 52.

## The wolf in the henhouse and the allied lamp watch ported (2026-11-28)

`convoy-watch.ts` (188 code lines) became `Sim.ConvoyWatch` (the convoy's
setup, its lamp, the hunter's raid and the escort's charges),
`Sim.AlliedWatch` (friendly ships signaling fixes) and `Sim.ConvoySaves`
(the save checks and the station lamp's message), at `9a4d11b`, about 30
minutes after the contacts commit. It matched once the test stopped
carrying a bookkeeping flag on blasts into its inputs. The escort's charge
is marked by the id the drop returns rather than by counting back from the
sound sequence, which the first draft did.

Mutation testing killed 34 of 58 mutants at first. The played henhouse never
hailed from between 1 and 2 m, from the edges of the hail's reach by day or
night, copied at the edges of scope or tower depth, the lamp's range or with
a damaged periscope, met a torpedo arriving on the tick or at a sunk ship, a
disabled escort, or a charge at the edge of reach or odds; the allied watch
never swept near its reach, offered a fix near its freshness limit, held an
uncopied message near three minutes, waited for the convoy's own report, or
began fresh; and one random breaker per save left most save checks unmet. A
constructed-edges test and every breaker on every save now kill all 58. Its
first fix cases were dead on arrival: at time zero a 42-second-old fix is
older than a fresh watch's last issue, so the quiet chart now starts ten
minutes in, and the test asserts that fixes are issued.

## Rescues and surveys ported (2026-11-28)

Porting began by auditing `missions.ts` against restore, which found four
gaps, each closed in the TypeScript first with a regression test
(`f41acfa`, `b61c69c`): survivor counts could be fractional (0.5 remaining
becomes -0.5 after a transfer and the rescue never finishes), a site's kind
need not match its mission, a survey's find was never checked as text, and
a site's speed was never checked though nothing gives a site speed. The Elm
site then became a precise record (`39ab312`) in place of a general hull
body whose depth, kind and name were all optional.

The rescue and survey code moved unchanged into its own module,
`operation.ts` (119 code lines), mirrored by `Sim.Operation` and
`Sim.OperationWork` at `f781466`. The objective panel and seed helpers moved
to `mission-panel.ts` (`0c5a251`), outside the simulation, and the mission
target checks to restore, their only caller (`ebb19a2`). Setup matched on
the first run; the tick and photograph tests needed two test fixes: the
ROV's constructed conditions had to pass through restore, which zeroes a
destroyed part's repair limit, and one rescue had to stay away long enough
for its casualty to founder with survivors aboard.

Mutation testing killed 56 of 65 mutants at first. The played operations
never saved an operation restore refuses, approached before a long patrol
found its site or over a site shallower than the approach depth, started a
rescue with a route set, lost a survivor exactly on the deadline, settled
a casualty exactly to the lost-below mark, passed more than 32 m above the
wreck, or aimed the camera at exactly its reach or a side exactly the
separation from one recorded. A constructed-edges test now covers each,
comparing the operation decoder's verdict with restore's; the exact mark
needs a site where the chart reads exactly 20 m, found by bisection. All 65
mutants fail the tests.

## A new patrol's layout, the objective and the fleet battle ported (2026-11-28)

What remained of `missions.ts` (114 code lines) became `Sim.Missions` at
`8dc0920`: a new patrol's seeded layout for every mission, the objective with
any rescue or survey worked as it is judged, and the fleet action as the
patrol hears, marks and replays it. `Sim.Carrier` gained `carrierGroup`,
which its port had left in TypeScript though the module was marked as
mirrored. All three tests matched on the first run, about 25 minutes after
the mission target checks moved to restore.

Mutation testing killed 49 of 51 mutants at first: no layout seed drew a
second hunted submarine's odds between 0.30 and 0.36, and no missed shot
arrived between 2 and 3 m deep (a missed volley keeps the aim point it was
fired at, so a miss on a submarine lands deep). Seeds found by search and
constructed misses now kill all 51.

## The world record (plan, 2026-11-28)

What remains is the integration layer: creation, restore and save, the tick
and `sim.ts`. All of it works on one record, so the next step is an Elm
world record holding every field the TypeScript world holds. At `8dc0920`
the TypeScript world carries 108 top-level keys across every mission, fresh
and after five minutes of play; the harness's patrol record already holds
all but 18:

- the photo archive and photo sequence, which stay with the page as the
  boundary note says;
- the scope and tower aim (`scopeAngle`, `scopeSteerBearing`, `towerAngle`,
  `towerPitch`), lightning (`lightning`, `nextLightningAt`) and the sea's
  `wavePhase`;
- `imagers`, `recon` and `reconArchivedSequence`, `soundBearings`, `wake`,
  `watchWarnings` and `shells`;
- `version` and `plantVersion`;

plus the optional `imagingTime`, `newYearWatch` and `patrolId` (the captain's
name also stays with the page). Elm types exist for all of them
(`Transmitters`, `Recon`, `Shell`, `WakeSample`, `Warnings`, `Strike`).

The record moves from the harness into `Sim.World`. Its decoders mostly live
in harness modules that import the patrol harness themselves (the hostile
tracks harness decodes shells, for one), so they move down into the
simulation modules beside their types, where restore will need them anyway.
The harness's patrol becomes an alias of the world, so every existing
differential test keeps decoding through it. A round trip then checks the
save half: a TypeScript save decoded and re-encoded by Elm, compared with
the save itself minus the page's fields.

## The world record and patrol creation (2026-11-28)

`Sim.World` holds the whole patrol (`dade90b`): the harness's patrol record
moved into the simulation, with the 16 missing fields and the optional
imaging time, New Year watch and patrol ID. The harness's patrol is now an
alias of it. The saved difficulty also carries six interface switches the
simulation never reads (`showSuspicion`, `omniscientChart`, `orbitCamera`,
`instantReplay`, `enemyReplay`, `torpedoCam`); a save must keep them, so the
Elm difficulty record holds them as opaque switches. A round trip decodes
120 saves, from every mission's short and long patrols at several points in
play, and encodes them again: each comes back as the save itself, apart from
the page's fields and a ship's lost track, which the game saves as null or
not at all alike.

`Sim.PatrolCreate` (`9e51fb9`, 62 code lines of TypeScript) builds a new
patrol in that record. The fresh boat, drone and combat stores the
TypeScript builds in `systems.ts` and `combat.ts` had no Elm counterpart
though those modules are marked as mirrored; they are constants, now
written out in the creation module. Creation matched on its first run
across 104 patrols (every mission and an unknown one, edge seeds, every
kind of briefing choice, nonsense included). The soundings and the watch's
warnings, which the tick calls, are tested directly with earlier warnings
standing, since creation only ever starts without them. One test assertion
first read the oldest log entries: the log keeps its newest first.

Mutation testing killed 35 of 40 creation mutants; the other five are
equivalent. Three change starting values the mission layout always
overwrites (the Cobalt's starting position, the boat's heading, the
extraction point); one drops the watch's check for an earlier battery
warning, which is redundant since with none the earlier level reads as
zero and no level is lower; and one changes the long patrol's heading for
fleets whose patrol areas share an x coordinate, which never happens, since
the fleet action's two areas always lie 1,080 m apart east to west.

## Restore and save (plan, 2026-11-28)

`restore` (about 230 code lines with the mission target checks) parses a
save and, in a fixed order, migrates older saves in place (filling fields
added since, sometimes from other fields: an older patrol's extraction
timer from its time, its outer hull from its hull, the drone's targets from
its pose, the start day from the seed, the plant's new systems from the
engine, an old fleet action's torpedo load, blast ids from the sound
sequence, pre-torpedo-run weapon blasts into incoming runs, old contact
labels, the crew's quiet time from torpedoes in flight) while checking each
field, often against fields already migrated, and against a fresh
patrol's template. Save is `JSON.stringify`.

The Elm port follows the same order in two stages. First, decode the save
into a record holding each field as absent or a value of the right shape,
since absence drives every migration. Then a pure function applies the
migrations and checks in the TypeScript's order, yielding the world or
nothing. Many checks already exist in Elm from earlier ports (transmitters,
torpedo tracks, debrief, reports, reconnaissance, tube times, repair limits,
traffic, the allied watch, the search, warnings, contact fixes, torpedoes,
incoming runs, designations); `validMissionTargets` moved into restore for
this. The page splits off the photo archive and captain's name first.

Testing compares restore's verdict and result on current saves from every
mission, on each field damaged in turn, and on saves made older by removing
fields each migration fills, so every migration and every refusal is
exercised. Mutation testing follows, as for every port.

## The patrol tick before restore (plan, 2026-11-28 02:15 EST)

The tick goes before restore: it composes the ported modules into a whole
step, so a differential test can run identical patrols in both languages
under scripted inputs (scope, tower, drone, imaging, time compression) and
compare the whole save after every tick, the strongest end-to-end check
available; restore's migrations are independent plumbing. `step` splits a
frame into quarter-second ticks; `tick` updates the sea, lightning, route,
boat and wake, then each ship in turn (contacts, hostile tracks, clues,
sweeps, attacks, movement), then traffic, the fleet action, the convoy and
allied watch, the search, hull contacts, contacts' aging, reconnaissance,
combat, blasts, shells, acoustics with the patrol's receipts, the drone,
the watch's warnings, sightings and wrecks, tracking, and the objective and
the patrol's end. In Elm each stage is a world transform; the ship loop
folds over indices, writing each ship back before the next, since the
TypeScript mutates ships in place while later calls read the list.

Audit first, per the owner's rule: no TypeScript bug found on a first read
of the tick and its three helpers (the patrol sweep, the receipt of heard
sounds, the traffic signal).

## The patrol tick (2026-11-28, `4b88d02`)

`Sim.PatrolTick` (276 code lines of TypeScript, 457 of Elm, with
`Sim.PatrolShips`, `Sim.PatrolHearing`, `Sim.PatrolHazards` and
`Sim.PatrolEnd` beside it) composes the ported modules into a frame of play
in the TypeScript's order. Three things shaped it:

- The TypeScript changes ships in place while later calls read the list, so
  the ship loop writes each ship back into the world before every call that
  is handed both, and before moving to the next ship.
- Several ported modules take a narrower record than the world: the traffic
  watch wants a plain traffic record, hull contacts an outbox of collisions,
  reconnaissance an optional record, the sky an optional environment and a
  plainer strike, the suspicion rules plain difficulty numbers, convoy
  tracking a sonar figure. The tick passes a view of the world to each and
  copies back what it changed; collisions become replay marks afterwards,
  in order, since nothing else in hull contacts marks the replay.
- Elm compiles `a >= b` between variables to `!(a < b)`, true for NaN, so
  every TypeScript `a >= b` is written `b <= a`.

`updateAcoustics` and `observeTorpedo` had never been ported, though their
modules are marked mirrored; the tick uses the existing pure
`Acoustics.update` and `TorpedoWatch.observe` and applies the receipts and
blasts afterwards, which is equivalent because no receipt or blast adds a
sound (the TypeScript loop would otherwise hear it the same tick).

The differential test plays every mission, short and long, in random and
stormy weather, frame by frame with scripted orders and actions between
frames (dives, sprints, pings, torpedoes, the gun, the drone, decoys,
photographs, reconnaissance requests): 576 frames, each starting from the
patrol as a save restores it. A second test drives constructed moments:
each way a patrol ends, extraction opening, a search located three ways,
escort shells, waypoints, a collision with the boat, a reconnaissance
packet, an expiring noisemaker, an older save without a wave phase, and
frames that move nothing. Each frame compares the live patrol through
`exact`, so -0, NaN and the infinities count; a first version compared the
save's JSON, which turns -0 into 0, and flagged an Elm -0 the TypeScript
held too. The random play's reconnaissance requests had all been refused
until the test used the required 10 km footprint. The tick matched on its
first run.

Mutation check (114 mutants across the five tick modules): 87 failed the
tests at first and 25 survived, each a branch no frame of random or
constructed play reached. A third test (`46ea297`, `60916be`) now sets up
the one condition each branch turns on, between its threshold and a nearby
wrong one, and asserts the TypeScript took the branch: thin morning fog
found by searching start hours, sounds whose ids hash into the window
between the right odds and a wrong one, a strike seed found by stepping the
generator, a passing sub whose id makes it challenge at 5.3 km, and so on.
Two cautions from it: a scenario's assertion must observe its own
scenario (the first traffic check was met by an escort's challenge
elsewhere, and the sub never pinged), and a time rate that is not a number
reaches code that only `|| 1` protects, so the test sends one. Final: 111
killed; one equivalent (the received packet's time feeds only checks that
pass for any time from capture to now); and two lines no test could see
because they never change anything, now removed from both languages
(`3f29226`): the tick's hull check after moving the boat, which already
marks the patrol lost, and the Elm tick copying back ships a
reconnaissance pass returns unchanged.

## Restore ported (2026-11-28, `82eba9f`)

`Sim.PatrolRestore` resumes a saved patrol from untrusted JSON in the
TypeScript's order. `Sim.SaveFields` reads JSON as JavaScript does (finite,
safe integer, truthy, and a fill for `=== undefined` beside one for `??=`);
`Sim.RestoreFields` and `Sim.RestoreStores` bring an older save up to date
as JSON; `Sim.RestoreChecks` checks it field by field and against a fresh
patrol's template. Only then is the world decoded, with the simulation's
own codecs (moved out of the test harness at `a80042b`), and the typed
checks and migrations run. Working on JSON fields first keeps the
difference between an absent field and null, which drives every migration.
Where the TypeScript assigns properties into a truthy primitive or an array
(a strict-mode TypeError, caught as a refusal), the Elm refuses as well.

The differential tests found four TypeScript gaps, each fixed
TypeScript-first behind a failing test:

- A falsy route, site or operation (0, false, an empty string) was kept;
  now refused, and an older save's missing route becomes null (`47ffd01`).
- Each record's further fields were kept in any type: a ship's disabled
  switch as text, a contact's sighting method as a number, a sound's
  perceived loudness as null, an aircraft without its phase, a fraction for
  an id. `typescript/save-fields.ts` names each record's further fields with
  their types; a null clue, parley, wreck mark, fix or sweep area is
  refused; an older save missing air support's last report, an operation's
  find or the reconnaissance packet gains null (`59c29ec`). Two record tests
  that had recorded the Elm decoders as stricter now expect both to refuse.
- A blast of any kind, or none, was kept, with its id, fuse, switches and
  air drop in any type; now only depth charges and bombs, in their types.
- An older save's weapon blast that had already exploded was kept as a
  blast of a kind the game no longer makes; it is now dropped with its
  fading cloud, while one still to arrive resumes as a torpedo in the water.

One difference is only representational: a contact fix's null velocity or
uncertainty, which the TypeScript keeps as null and reads as absent (`??`)
wherever it is used, decodes in Elm as absent; the comparison treats the
two alike.

The differential tests restore every mission's saves, short and long,
fresh and after play (72); each top-level field missing or replaced by
junk of every JSON type (14,165); older saves with each migration's fields
removed singly and all at once, an old fleet action's torpedo load, blasts
without ids or fuses, weapon blasts exploded or not under every truthy and
falsy switch, each blast field missing or of another type, torpedoes
without a crew watch, and a site without a hull; and every nested field to
depth four in the first two entries of each list, damaged in turn, with
fractions and negatives for numbers and junk added to each record's absent
optional fields (87,748). Each compares the restored patrol exactly, or
both refuse.

## The switch (plan, 2026-11-28 04:35 EST)

With the tick and restore ported, 58 of 62 modules (97.9% of the
simulation's code lines) are mirrored; the rest stay with the page by
design (the photo archive and the captain's name) or are the facade
(`sim.ts`, `world-slice.ts`). What the page does with the patrol today:

- It holds the patrol as one mutable object, `state`, and reads it
  everywhere: the renderer, the instruments, the audio, the HUD, about 30
  helper functions.
- It writes 19 player-controlled fields directly (26 places: helm orders,
  silent running, the engine, the route, the scope, the tower, the gun's
  aim, the run setting, the diesel mode, the imagers, repair priority), and
  the input helpers in `controls.ts` write the same kind of fields from keys.
- It calls about 15 simulation actions (ping, photograph, fire, decoy, the
  drone, the deck gun, the scope order, reconnaissance, a rescue's start,
  survey photographs, ending a patrol early, the log), each with an Elm twin.
- Each frame it calls `step` with a hook run after every quarter-second tick,
  which captures the instant replay (a picture every 0.1 s of patrol time)
  and advances the sonar paper; the replay also listens for replay events.
- It saves with `JSON.stringify` and restores through `restore`, splitting off
  the photo archive and the captain's name.

Proposed design: Elm owns the patrol in a worker; the page keeps a
read-only mirror.

1. `Sim.Patrol` (the port of `sim.ts`) exposes the simulation as pure
   functions over the world: create, restore, save, each action, and a step
   that returns, for each tick, its replay marks, its invalid numbers, and
   the world as it stood after that tick.
2. A worker program holds the world and answers commands through one port
   pair. After each command it sends the world, encoded in the save's shape,
   which the page adopts as its mirror, so every reader keeps working
   unchanged. Elm's ports deliver the reply within the `send` call, so code
   that reads right after acting sees the result.
3. The page's player-controlled fields become orders: the page keeps
   writing them on its mirror as today, and each step sends that fixed set of
   fields, which Elm applies before stepping. Actions become commands.
4. Per-tick worlds feed the replay recorder and the sonar paper, in order
   with the replay marks. At 1x a frame is one tick, so nothing extra
   crosses; at high compression a frame carries a few.
5. The page saves the mirror and restores through the worker, keeping the
   photo archive and captain beside it, as the boundary note planned.
6. A query flag selects the Elm simulation until it has been played in a
   browser; then it becomes the default and the TypeScript simulation is
   deleted.

Verification before any browser: a differential test drives the worker
through the page's adapter and the TypeScript side by side over whole
patrols (create, orders, actions, steps, save, restore), comparing every
mirror exactly. The browser check (the boundary's per-frame cost in real
ticks, and play) waits on the owner's answer about restarting headless
Chromium.

## `sim.ts` ported as `Sim.Patrol` (2026-11-28, `b0ed069`)

`Sim.Patrol` is the simulation as the page drives it. `step` returns a
frame tick by tick, each tick's world with the replay marks and invalid
numbers it announced, taken out of the world's outboxes; `act` takes each
of the 14 page actions and returns the result the TypeScript returns (a
switch, a survey result, an early end's outcome, or nothing as null) with
the world and its announcements. `Sim.PatrolCommand` reads the frame input
and actions as JSON and writes outcomes back in the save's shape, ready for
the worker. Twelve actions took the Elm world as it is; reconnaissance and
the early end take narrower records (an optional reconnaissance record, a
rescued count as a number), so the facade passes a view and copies back
what changed, as the tick does.

The differential test plays every mission, short and long, taking each
action in turn before each frame (296 actions, 148 frames), then sets up
each action random play seldom completes (a merchant photographed, a
rescue begun below and on the surface, a survey photograph, an early end
with part and none of the objective, a decoy with none left). Both matched
on the first run. With `sim.ts` marked, 59 of 62 modules (98.1% of code
lines) are mirrored; `captain` and `photos` stay with the page.

## The worker and the page's adapter (2026-11-28, `5454ad7`)

Built as planned, with one correction to the plan: Elm's ports do not
answer within `send`. Each outgoing port's effect manager starts with, and
returns to after every batch it delivers, `_Process_sleep(0)`, a
zero-length timer, so a port delivers at most one batch per turn of the
event loop; a second command in the same turn is answered only after the
timer fires. A synchronous page cannot drive a stock worker command after
command. Three ways forward:

1. **Drop the timer in the worker's own compiled program** (what the code
   does now). `scripts/elm-sync-ports.mjs` replaces that one line of the
   runtime, failing unless the code is exactly as expected, so an Elm
   upgrade that changes it fails the build. Only the worker's program takes
   it; the page's UI programs keep stock ports. Nothing reenters Elm from a
   reply (the adapter only stores it), which is what the timer guards. The
   page keeps its synchronous control flow, so the switch stays small.
2. **Make the page asynchronous around the simulation**: one batched
   command per frame (the frame's actions and its step), results handled
   when the reply arrives, rendering one frame behind. Stock Elm, but
   app.js's synchronous uses of action results (about 20 call sites, toasts
   and view changes) each become a reply handler.
3. **Move the UI into Elm first** (an existing plan item), so the UI calls
   the simulation directly and only rendering crosses a port, where
   asynchrony costs nothing.

Recommendation: 1 now, behind the query flag, with 3 as the long-term
direction it does not preclude.

The differential test plays every mission, short and long, continuously
both ways (the TypeScript game's patrol, and the page's mirror of the
worker's) with the same orders, actions and frames, and matched on every
action result, every tick the per-tick hook sees, every replay mark and
invalid number, the identities the page relies on (the patrol object,
ships by id, unchanged log lines), and save then restore. Continuous play
matters beyond the per-call tests: it would catch state the TypeScript
keeps between frames that a save does not carry, such as shared references
between records; none turned up.

## Restore's mutation check (2026-11-28, `203d20d`)

56 mutants across the five restore modules, run first against the three
fast restore tests (about 30 s each) and then, for survivors, against the
nested fuzz (about 150 s each). The fast tests failed 30. Most survivors
were bounds no save reached, so a boundary test now tries each bound just
inside and just outside the TypeScript's, at values a nearby wrong bound
treats differently (a scope travel of 1.5, an imaging time half a second
ahead, 29 wake marks, a bearing of 360, a 221-character debrief line, a
31-character patrol id, a fuel fire of 24.5, a tube ready 50 s ahead, start
day 366, a repair limit of 100.5, 2^53 where a safe integer belongs), plus
the saves missions' own checks turn on (a convoy extracting with transports
afloat, an unarmed sub hunt quarry, a carrier's fractional fighters, a
partial or withdrawn patrol outside its objective phase, a legacy crew
watch dated from launch, older warnings on a low battery). The test's
first version named two missions by the wrong ids; creation fell back to
the reconnaissance patrol, so the cases checked nothing until a listing of
each case's verdict showed it. Final: 52 fail; four are equivalent, each
refused or defaulted by a later check (torpedoes decode as an integer, a
non-record drone is refused by its migration, every template number field
decodes as a number, and an array read as an empty record reaches the same
refusal or default).

## The page behind `?sim=elm` (2026-11-28, `5a879e3`)

The page imports its simulation from `typescript/simulation.ts`, which
routes creation, restore, the frame step and the 14 actions to the
TypeScript, or to the worker's adapter once the page hands it over. With
`?sim=elm` the page loads `sim-worker.js` (the worker's own bundle, 1.0 MB
optimized and unminified, built with its ports answering at once and
precached for offline play) and hands it over before the first patrol;
without it nothing changes. Save slots restore through the same module.

The worker holds one patrol, but the page can restore others (a slot
checked, an import validated) and go back. The adapter tracks which patrol
object the worker holds and loads a different one into it before stepping
or acting on it. Undefined fields are left out of commands, and an order
the page may leave undefined (the route, the scope's steering bearing, the
drone's nose pitch) reads as none, as JavaScript reads it; a first test of
the page-side module found the log's optional kind sent as undefined.

Not yet done: playing it in a browser. That needs either the owner or
headless Chromium, whose restart after the low-memory guard stopped it
waits on the owner's answer. Until then the TypeScript simulation stays
the default.

## A frame's cost through the worker (2026-11-28, Node 24, optimized Elm)

`scripts/elm-frame-bench.mjs` plays busy patrols ten minutes in and times
a frame both ways: the TypeScript step on the patrol, and the page's step
through the worker (orders sent, the step, the world encoded after each
tick, the page's patrol object refreshed). Medians of 300 frames, in ms:

| Patrol | Save KB | 1x TypeScript | 1x Elm | 16x TypeScript | 16x Elm | Elm share of a 60 Hz frame, 1x and 16x |
|---|---|---|---|---|---|---|
| Fleet action | 19.7 | 0.038 | 1.298 | 0.050 | 2.323 | 7.8%, 13.9% |
| Carrier hunt | 18.7 | 0.045 | 1.176 | 0.072 | 2.293 | 7.1%, 13.8% |
| Convoy attack | 17.7 | 0.028 | 1.245 | 0.070 | 2.474 | 7.5%, 14.8% |
| Reconnaissance | 17.3 | 0.035 | 1.185 | 0.072 | 2.237 | 7.1%, 13.4% |

(The convoy defense patrol had ended by ten minutes in, so it measured
nothing and is left out.) Of a 1x frame's 1.2 ms, the worker's step with
encoding the world takes about 1.0 ms and refreshing the mirror about
0.27 ms; the port round trip itself is negligible. A 16x frame has two
ticks, and every tick's world is encoded for the per-tick hook, so its
cost doubles. Affordable for a trial (the renderer and its browser work
dominate a frame), but 30 times the TypeScript step, and the obvious
savings are there to take before the Elm simulation becomes the default:
encode intermediate ticks only with what the replay recorder and sonar
paper read, and skip re-encoding records a tick did not change. The
browser figure still waits on a browser.

## Page writes the orders missed (2026-11-28)

A scan of the page's modules for writes to the patrol found two outside
the orders. The crew's ambience records the day it wished the boat a happy
new year (`newYearWatch`, a saved field), so the greeting does not repeat
after a reload; under the worker that write would be lost at the next
reply, and the greeting would start again every frame on New Year's Day.
And the page assigns a patrol its id when it starts (`state.patrolId ??=`),
which a first scan missed by matching only `=`, `+=` and `-=`; lost, the
id would be reassigned whenever that line ran. Both are now orders. The
adapter's guard (`onStray`) would have named either at run time under
`?sim=elm`; the scans found them first.

## The switch's mutation check (2026-11-28)

52 mutants across `Sim.Patrol`, `Sim.PatrolCommand`, `Sim.PatrolOrders`,
the worker, the mirror refresh, the adapter and the page-side module. 41
failed the tests at first. The survivors were frame inputs the tests never
sent (a paused or modal frame, a frame over a minute, imaging sweeps, a
lamp in view), a photograph never at the reticle's edge, a rescue never
ended early with crew aboard, a mirror never asked to tell -0 from 0, and
a test bug: the adapter test's "random" diesel mode always drew the
default, so that order never changed anything. With those added, 50 fail;
two are equivalent (the step's first emptying of the outboxes, which every
world reaching it already has empty, and an action's replay marks, which
no action announces).

## The page goes asynchronous (owner, 2026-11-28 09:15 EST)

The owner chose to make the page asynchronous around the simulation rather
than keep the one-line patch to Elm's port timer. Asked about the costs,
the agent named: what the screen shows trails the player's orders by about
one frame; the player's input can race a step in flight (a reply carrying
the world from before a click could overwrite it, and a button checking a
stale world could accept a second click); the TypeScript game, still the
default, takes the same path until the cutover; and some call sites are
rewritten now and again when the panels move into Elm. What it buys: the
simulation can run in a real Web Worker, so its 1 to 3 ms a frame leaves the
page's thread (the Elm "worker" is today a headless Elm program on the main
thread), and when a step runs long the page keeps drawing and skips a step
instead of stuttering; and Elm's runtime runs unpatched. The agent
recommended going all the way to the real Web Worker.

The design, chosen so the races cannot happen rather than be avoided:

- One command in flight. Each command waits for the reply to the one before
  it.
- Every write keeps its place in the page's order. A call carries the
  orders the page changed since its previous call, read when it is called
  (not when it is sent), applied on top of the orders the worker last
  reported. On each reply, the page's orders the worker has not yet applied
  (later calls' and those written since the last call) are laid back over
  the reply's last world, so a reply never overwrites one. Every outcome is
  therefore the synchronous page's, in the page's own order, which is what
  a test can compare against the TypeScript. A first version read the
  orders when the command was sent; the page's `photograph(...)` followed
  by `state.photoCooldown = 4` showed the flaw before it shipped, since the
  write would have reached the worker ahead of the photograph.
- A frame sends a step only when none is in flight; otherwise its time
  joins the next step, so the simulation keeps real time without queueing
  work. The checks that follow a step (sounds, toasts, time compression
  dropping) run when its reply lands, against a snapshot taken just before
  the reply is applied.
- Actions resolve with their result when the reply lands; the page acts on
  the result then. The simulation, not the page's enabled check, decides
  whether an action succeeds, so a stale check costs only a refused action.
- The TypeScript simulation applies each call at once and delivers its
  result as a resolved promise, so the page's code is the same in both
  modes and the default game keeps its timing and its exact order. The
  cost: a page that reads the patrol right after a call, expecting the
  call's effect, works in the TypeScript mode and not under the worker, so
  the browser check plays every mission in both.
- The worker is a classic Web Worker: the stock Elm bundle with a few lines
  relaying messages to its ports. Tests drive a transport whose replies
  arrive only when the test releases them, so no test depends on timing.

The page went asynchronous in `d6a5ea2`, with the worker's program still on
the page's thread, then moved it into a Web Worker: `sim-worker.js` is now
the stock compiled program followed by the relay in
`scripts/sim-worker-script.mjs`, and the port patch is gone. A test runs the
shipped file in a stand-in for a worker's global scope, cloning everything
that crosses as `postMessage` does, and plays three patrols tick for tick
against the TypeScript. If the worker cannot start, the page logs why and
the TypeScript runs the patrol. Stock replies mostly arrive within 0.05 ms
of the command in Node; a few wait on a 1 ms timer.

Played in headless Chromium with the worker in a real Web Worker, every
mission runs with a quiet console. A step's round trip, from the call to
its effect on the page's patrol object (posting, the worker's step and
encoding, posting back, the refresh), takes 1.0 to 2.5 ms at 1x and 1.9 to
4.8 ms at 20x, well inside a 16.7 ms frame. The page's own thread spends
0.2 to 0.5 ms a tick receiving the world and refreshing its patrol object;
the rest now runs off it. Before the move, the page's thread carried the
whole 0.7 to 1.5 ms (1x) and 1.4 to 3.1 ms (20x).

## Only what changed crosses (2026-11-28)

With the simulation off the page's thread, the cost that mattered was the
page's own: receiving each tick's world and refreshing its patrol object.
Under Chromium's CPU throttling, which stands in for slower phones, that
share grew to 1.5 to 5.8 ms a tick at 6x, and a 20x frame carries two
ticks. Most of a world does not change from one tick to the next: in busy
patrols ten minutes in, the acoustics (up to 21 KB) change on about a third
of ticks, the wake on half, the log rarely, while ships, contacts and the
boat's own numbers change every tick. So the worker's relay now compares
each world's top-level fields with the last it sent and posts only those
that changed, with the ones removed, and the whole world after a create,
restore or load. The adapter refreshes only those fields, keeps the
worker's own orders from the replies rather than from the page's object,
and lays the page's pending orders back by direct assignment.

Keeping the worker's orders from the page's object would have been wrong
here, and only here: an order a reply omits would read back as the page's
pending write, and a call queued before that write would have carried it.
A test queues two calls behind a step, writes after them, and checks that
neither carries the write; it fails against that version through the
shipped worker and passes on the page, as expected. The key adapter tests
now run both ways: against the program on the page, sending whole worlds,
and through the shipped worker file, sending changes.

Measured in Chromium (median of 100; ms):

| Patrol | Sent per tick | Page's share, whole worlds (1x, 4x, 6x) | Page's share, changes (1x, 4x, 6x) | Step round trip, 1x and 20x |
|---|---|---|---|---|
| Reconnaissance | 4.4 of 11.5 KB | 0.4, 1.0, 1.5 | 0.1, 0.1, 0.1 | 1.4, 2.6 |
| Fleet action | 9.2 of 41.7 KB | 0.8, 3.2, 4.7 | 0.2, 0.6, 1.0 | 2.0, 3.8 |
| Convoy defense | 5.8 of 23.5 KB | 0.5, 2.0, 3.0 | 0.1, 0.3, 0.4 | 1.6, 3.0 |

The throttling applies to the page's thread; the protocol would not reach
the worker's, so the worker's own time is unthrottled in these figures.
The worker still encodes each whole world; that cost is off the page's
thread, and a step's round trip stays well inside a frame.

## Replaying real play (plan, 2026-11-28)

A side agent's note, which the owner endorsed: the differential tests show
the Elm simulation equal to the TypeScript only for the inputs they make up,
and every fault the page found came from an input no test had made: the
null observation the page sends away from a feed (which froze both
submerged missions), the new year greeting's and patrol id's writes, and an
order the relay dropped when the simulation applied it and returned it to
its old value within one reply. Before the TypeScript simulation is
deleted, the tests should also replay inputs recorded from real play.

- Recording: the page's simulation module logs each call (create, restore,
  step with its frame input, each action with its arguments) and the page's
  orders at that moment, as changes from the last call. Orders are the only
  fields the page writes (the adapter's guard holds it to that), so the
  calls and the orders are everything the page puts into the simulation.
- Sources: headless Chromium sessions of every mission working the real
  controls, and the owner's own play under `?record`, which saves the
  recording for the corpus.
- Replay: a test drives the TypeScript and the worker (on the page and
  through the shipped file) from each recording and compares after every
  call, the per-tick hook's worlds included.
- The oracle after the TypeScript: each recording keeps a digest of the
  TypeScript's world after every call, so once the TypeScript is gone the
  replay still checks the Elm against what it did.

## The tools these checks use (2026-11-28)

The browser checks, the mutation runner and every mutant list now live in
the project, so each result here can be rerun:

- `scripts/browser-check.mjs`: plays every mission in a browser, under
  either simulation, and reports the console; under `?sim=elm` it also
  times a step through the worker.
- `scripts/browser-panels-check.mjs`: works each panel moved to Elm and
  asserts what the player sees, the phone layout included.
- `scripts/browser-frame-bench.mjs`: the page's share of a tick and a
  step's round trip, with the CPU throttled.
- `scripts/cdp.mjs`: their DevTools protocol client. Each needs Chromium
  started with `--remote-debugging-port` and a built site served by
  `scripts/serve.mjs`.
- `scripts/mutate.sh` and `tests/mutants/`: each mutation check's list, run
  against HEAD in a disposable worktree (see `tests/mutants/README.md`).
- `scripts/verify-release.sh`: follows a pushed commit through CI to the
  live site.

### The relay's orders, mutation-checked (2026-11-28)

`tests/mutants/async3.mutants`, against fc43281: 6 of 8 killed at first.
Both survivors were missing tests, not faults in the code. Each concerns an
order that a reply reports gone, which the adapter must then forget:

- `es-reported-unset` kept the old value in the adapter's base when a reply
  left an order out. A call queued behind the one that removed it would
  send it back.
- `ws-orders-unset` had the relay report as gone only the fields it had
  sent before. A load's reply bypasses the adapter, so after the page
  removed an order from a patrol the worker was not holding, nothing told
  the adapter the order was gone, and again a queued call sent it back.

The route test could not catch either: a cleared route crosses as `null`,
a value, not as a removal. The new test, "an order the page removes stays
removed for a queued call", kills both, with and without a patrol switch.

### The environment mutation check, finished (2026-11-28)

The owner approved resuming the check the low-memory guard stopped.
`tests/mutants/environment2.mutants` is the first list
(`environment.mutants`) brought up to the current code, at 41cc635: six
patterns follow code that moved (the keel, spray and scope eye to
`Sim.BoatSensors`; the daylight and moonrise lines reformatted), and the
first front's blend guard is gone, removed earlier as equivalent. Each
mutant took about 3 s.

- 47 of 49 killed at first, `weather-order` among them (3 failures). Its
  first run printed no test summary at all, so that run itself failed
  rather than its tests passing; the cause is not known, and it now fails
  on every run.
- `dawn-dusk` survives, equivalent as noted above: no hour between 11 and
  12 has mid daylight.
- `strike-end` (a strike still flashing at exactly 0.75 s) survived: in
  the test's corpus every strike at an edge shares its sky with a younger,
  brighter one, and its ages are rarely exact. A lone strike at each edge
  of the flash (0.75 s, just younger, just struck, not yet struck) now
  kills it and `strike-start`, and the test pins which of them flash.

## Replaying real play, built (2026-11-28)

`?record` makes the page record every simulation call through the
TypeScript simulation (`typescript/play-recording.ts`): each call's
arguments (a step's frame values without its hooks; a restore's save
without the page's own fields, so no photo images or captain's name), and
the orders the page set or removed on the patrol since its last call. In
the console, `quietDepthsRecording.save()` downloads the recording.
`scripts/record-play.mjs` plays every mission in headless Chromium under
`?record`, working the controls a player uses, and writes the recordings
to `tests/recordings/`.

### Engines compute transcendental functions differently

The first recording would not replay in Node: at call 13 a contact's
bearing differed in its last digit. Nothing was missing from the
recording. Chromium 158 and Node 24 disagree on 2 to 18% of results of
`sin`, `cos`, `tan`, `exp`, `log`, `atan`, `atan2`, `asin`, `acos`,
`cbrt`, the hyperbolic functions, `log10`, `expm1` and `log1p` (20,000
arguments each; `sqrt`, `pow` and `hypot` agreed). Against 60-digit
references from `bc`, Chromium's result was the correctly rounded one in
all 199 disagreements checked, Node's one unit in the last place off:
Chromium has moved to correctly rounded math, and Node's V8 13.6 has not.

What this means:

- The game is not deterministic across engines today: one seed and one
  sequence of inputs give different patrols in Chromium 158, in Node 24,
  and very likely in Firefox and Safari, which have their own libraries.
  Single-player play does not notice. Lockstep co-op across devices would
  drift apart, and a recording replays exactly only under the math it was
  recorded with.
- The differential tests still prove what they claim: the TypeScript and
  the Elm call the same `Math` functions with the same arguments, so they
  agree in whichever engine runs both.
- Correct rounding has one answer, so engines that adopt it agree. Node
  will match Chromium once it ships that V8, and simulation math built on
  correctly rounded functions of its own (PDEA's coming transcendental
  functions, say) would be identical everywhere.

### So a recording keeps an oracle per engine's math

A recording keeps its inputs once and, apart from them, an oracle for each
math implementation it has been replayed under: each call's result or
failure, and a digest of the world after every action and every 30th
step. Oracles are keyed by a fingerprint of the engine's transcendental
results. The page writes the oracle for its own engine;
`scripts/add-replay-oracle.mjs` adds one for Node's by replaying through
the TypeScript (needed again whenever Node's math changes, while the
TypeScript exists), as `record-play.mjs` does for each recording.

- At record time, in the browser it was recorded in, `record-play.mjs`
  replays each recording through the TypeScript, which shows the
  recording missed nothing the page put in, and through the real Elm
  worker; both must reach the page's oracle.
- In `./test`, `tests/play-replay.test.mjs` holds the TypeScript to Node's
  oracle, then the Elm, on the page and through the shipped worker file,
  to the TypeScript's world and result after every call.
  `tests/play-recording.test.mjs` records a session in Node and replays it
  in both simulations.
- Controls: a recording with one order removed fails "the TypeScript
  reaches the recording's oracle"; the Elm ping's cooldown changed from 15
  to 14 fails "call 39 (ping) leaves the TypeScript's world".

The first recording also showed the page stepping a negative `dt` (-0.08
s) on the frame after the briefing closed: an animation frame's timestamp
can precede the moment the page last set its clock. Both simulations skip
a step with `dt <= 0`, so nothing was lost, but the page's own clocks ran
backward that frame; the page now clamps a frame's elapsed time at zero,
and the format test checks that no recorded step goes back in time.

## Restore refuses values the simulation can never reach (2026-11-28)

The owner decided that restore should refuse impossible values, the
TypeScript first. Restore checked the boat's numbers only for being
finite. It now also refuses a save with any of these below zero: time,
ping age, either cooldown, shock, flood, battery, oxygen, fuel, hull,
alert or noisemakers. It also refuses battery, oxygen, fuel, hull or alert
above 100, and a fraction of a noisemaker. Each bound is one the simulation
holds by construction (battery to its bank and fuel to its tank, both at
most 100; oxygen, hull and alert clamped to 100; the rest only count down
to zero or up from it). Upper bounds stop at the 100 ceilings that have
always held, so no older save is refused. A failing test came first (it
failed at "pingAge -1 is refused"; negative time was already refused,
since many recorded times may not exceed it), then the TypeScript, then
`Sim.RestoreChecks`. The bounds test now compares each edge and impossible
value between the two restores; with the Elm check removed it fails, 14 of
83 differing.

## The Elm simulation is the default (2026-11-28)

As the owner decided, the page now runs the Elm simulation in its Web
Worker unless the address carries `?sim=ts`, which runs the TypeScript
until the owner has playtested the Elm and the TypeScript is deleted. A
recording (`?record`) still runs the TypeScript, whose oracle it keeps. If
the worker cannot start, the TypeScript runs the patrol. All twelve
missions played with a quiet console under the new default in headless
Chromium, and three under `?sim=ts`. The service worker caches every file
of the site, the worker included, so the default works offline.

### The replay and the restore bounds, mutation-checked (2026-11-28)

`tests/mutants/replay.mutants` and `restore-bounds.mutants`, against
ee2c71f: 27 of 31 killed at first. Three survivors were missing tests,
now added to `tests/play-recording.test.mjs`: no recording held -0, NaN
or an infinity, so reading them back unchanged went unseen (a round trip
of each); a replay compared only digests could miss a call whose result
differs (an oracle with a tampered result); and the recorded session
passed no hooks, so recording a step's hooks along with its values went
unseen (the session now passes both). The fourth, the Elm restore's
whole-number check on noisemakers, was dead code: the world decoder
already reads them as an `Int`, so it is gone from the Elm, while the
TypeScript, which has no decoder, keeps its check.

## Scenario saves as fixtures (2026-11-28)

The owner asked that tests start from saved game states. Until now the
tests built their saves in code and the recordings began from fresh
patrols, and the wider scripted sessions showed the cost: playing up to a
rescue or an early end took minutes at 20x and still missed. A rescue
needs its site found by a ping in range before the approach can be
plotted, and an early end needs the boat surfaced inside the pickup
circle.

`scripts/make-scenario-saves.mjs` now writes `tests/saves/<scenario>.json`
by playing the TypeScript simulation with the orders a player gives (the
page's route, speed and depth orders and a ping), never by editing the
patrol, so each save is a state the game can reach:

- `surface-rescue-on-station`, `undersea-rescue-on-station`: the site
  found, the approach plotted as the operation card plots it, all stop on
  station.
- `recon-at-pickup`, `shadow-at-pickup`: home plotted as PLOT EXTRACTION
  plots it, surfaced inside the pickup circle, the early end offered.

`tests/scenario-saves.test.mjs` restores each in both simulations, checks
it is the moment it claims, and gives the order that moment is for (begin
the rescue, end the patrol), holding the Elm, both ways, to the
TypeScript's result and world. `scripts/record-play.mjs` resumes each save
in the page under `?record` and gives the same order through the page's
own controls, so the replay corpus covers both. New moments are added the
same way: a function that plays to the moment, a name ending in the kind
of moment, and its order in the test's table.

## The phone's helm and drawers in Elm (2026-11-28)

The last planned interface stage, in four Elm views: the vital figures
(`MobileVitals`, built from strings before), the fixed helm (`MobileHelm`:
the figures, the steps, the speed lever, the ROV's all-stop), the footer's
drawer tabs and time rate (`MobileFooter`), and the sub drawer's actions
(`MobileBoatActions`: engine, silent running, all stop, noisemaker, damage
control, diesel routing). The page words them, says what may be used, and
checks each order as a command when it arrives. It keeps three things:
the held steps' pointer capture (an Elm view cannot capture a pointer;
the listeners moved to the document, so they work Elm's buttons too), the
drawers' opening and closing (the stylesheets follow the body's
`data-drawer`), and the backdrop and close buttons. A group of drawer tabs
under the stations that every stylesheet hid was removed.

The first build crashed in the browser as it started: two of the new views
declared ports already declared by other views (`boatReading`,
`boatOrder`, `footerReading`). Each module compiles alone and nothing in
Node loads the bundle, so the gate passed. `tests/elm-bundle.test.mjs`
now fails when two views in the site bundle share a port. The panels check
works every part at a phone's size; the ROV's variant of the helm is
covered by the wiring test only.

## The patrol report in Elm (2026-11-28)

The result dialog's contents are an Elm view (`PatrolReport`), the
ANOTHER PATROL button included, so the dialog holds only the view's mount
and takes its accessible name from the view's heading. The wording, a
long chain of special cases in `app.js`, moved word for word into
`typescript/patrol-report.ts`, where `tests/patrol-report.test.mjs` reads
it for patrols ended the ways a player ends them: early at the pickup
(the scenario saves), by running out the clock deep and silent, by diving
past the hull's limit, and by being hunted down at periscope depth. Moving
it under strict types showed `debrief` was typed optional though create
and restore always set it (now required), and that a survey's find can be
missing (shown empty, as before). The page opens the dialog on the
animation frame after Elm draws the report, so it opens on this report and
its heading takes the focus; the panels check resumes the recon pickup
save, ends the patrol, reads the report and asks for another patrol.

### An intermittent console message (2026-11-28, open)

One run of `scripts/browser-panels-check.mjs`, the first after the patrol
report's check was added (under the Elm default, on a fresh build), ended
with the console not quiet. The command that ran it filtered its output,
so the message's text was lost. Sixteen runs since were quiet, including
two run straight after rebuilds to repeat the conditions. Ruled out: the
browser's HTTP cache (the preview server sends `Cache-Control: no-store`)
and a stale service worker (each run clears the site's storage first).
Candidates still open: a timing-dependent warning from the Elm adapter (a
field written outside the orders), the report dialog's delayed opening
meeting the briefing's reopen path, and the browser's own warnings under
load. Every run now keeps its full log until the message recurs.

## The watch strip in Elm (2026-11-28)

The phone's strip under the top bar (the ship's date and time in UTC, the
patrol's elapsed time, the depth limit) is an Elm view, `WatchStrip`; the
page words the three figures each frame and sends them. The panels check
reads it at a phone's size (shown, the date as `12 JUN 1972 0600Z`, the
elapsed time running, the limit in meters).

## The periscope's tools in Elm (2026-11-28)

The periscope's three groups (the alignment options; the mast's raise or
lower and photograph; the magnification, which the tower's binoculars
share) are drawn by one Elm view, `PeriscopeTools`, which the page starts
three times with the group's name as its flags; the page still moves each
group by its id between the phone's station actions and the view, and a
name the view does not know is drawn as an error rather than as some
other group. The alignment options' open state now lives in the view.

Two bugs found while moving them, both fixed here, each first shown red in
headless Chromium on the build before the change:

- The photograph button's key was fixed markup (`<kbd>F</kbd>`), though
  settings let a player rebind Photograph; after a rebind to Y the button
  still said F. It now shows the bound key, as the mast's button did.
- The magnification readout was a button whose click called
  `changeZoom(1)`, multiplying the magnification by one: it did nothing.
  Nothing records what it was meant to do; it now returns the optics to
  their lowest magnification, the usual meaning of tapping a camera's zoom
  readout (agent's choice, 2026-11-28, easily reversed if the owner meant
  otherwise).

`scripts/browser-station-tools-check.mjs` works the tools at desktop and
phone sizes: the mast, the magnification to its limit and back, the
alignment options, a photograph and its recharge, the rebound key, and
which groups show at the sonar and the tower.

## The sonar's tools in Elm (2026-11-28)

The sonar station's tools (the active ping and the plot's ranges, or an
imaging sonar's profile, scan, and the Scribbler's clear and live
controls) are an Elm view, `SonarTools`. The ping and the scan are
commands, checked when they arrive; the profile, the strip and the range
are the operator's choices, as before, now each checked against what it
may be (a known profile on an imaging sonar, a range from `SONAR_RANGES`,
the strip controls on the Scribbler). The range buttons are drawn from
`SONAR_RANGES`, so a new range appears without new markup. The hydrophone
display is a canvas the page draws and stays there. The station tools
check was run on the build before the change as a baseline, then after:
the same readings, the console quiet. The Scribbler's Live control, shown
only while browsing an old strip, is covered by the wiring test alone.

## The ROV's tools in Elm (2026-11-28)

The ROV's four groups (the station's launch, return and photograph
buttons with the key hint; the monitor that follows a launched ROV from
any station; the instruments over its feed; the touch steering hint) are
one Elm view, `RovTools`, started once per group like the periscope's.
All four are worded in one reading sent from `updateExtras`. The launch,
return and photograph are commands, checked when they arrive; the
photograph also requires the ROV's station now, which its button already
did by showing only there.

A bug, shown red in headless Chromium on the build before: the page
replaced the photograph button's whole text each frame (`SURVEY PHOTO` or
`PHOTO`), deleting the `<kbd>` its markup held, so the button never showed
its key, rebound or not. It now shows the label and the bound key. The
deck gun's trigger has the same fixed key label; the plan holds it as the
deck gun's part of the station tools. The steering hint shows only on a
touch phone with the ROV under remote control, which the browser check
does not reach; the wiring test covers it.

## The deck gun's tools in Elm (2026-11-28)

The deck gun's tools over its sight (the trigger, the aim at the
selected target and the sight's status) are an Elm view, `GunTools`. The
trigger stays a held control: the page's document listeners find it by
its `data-key` and capture the pointer, and the view shows it enabled and
held from its reading. With the trigger drawn by Elm, every held control
belongs to an Elm view, so the page's loop that set their `disabled` and
`held` state directly is gone. The aim is a command, checked when it
arrives.

The bug the plan recorded, shown red in headless Chromium on the build
before: the trigger's key was fixed markup (`<kbd>J</kbd>`), though
settings let a player rebind Fire deck gun; rebound to Y, it still said
J. It now shows the bound key. The convoy defense offers the sight no
target at its start, so the browser check confirms the aim stays
disabled without one and leaves the aim command to the wiring tests.

Update (2026-11-28 21:00 EST): the browser scripts now keep their own
complete log of every run, in `logs/browser-checks/` (ignored by git, the
newest 200 kept, older ones moved to the Trash), so capturing the message
no longer depends on how a run is invoked. `scripts/cdp.mjs`, which every
browser script imports, writes each line as it happens: all the script
prints, every page console message and exception in full with its time
(info-level messages too), the stack of a failure that ends the run, and
its exit code; each run prints the log's path on exit. A control proved it
before use: a script that planted a 500-character console error and a
page exception, then failed, had its output cut to one line by `head -1`;
its log still held both messages untruncated, the lines printed after the
cut, the failure's stack and the exit code. The owner agreed to keep
watching for a recurrence rather than stop work (2026-11-28 20:52 EST).

## The browser checks run in the build (2026-11-28)

Until now the browser checks, which play the built site in headless
Chromium and prove each interface stage, ran only when started by hand;
`./test` and CI ran text-matching wiring tests that could not see a
button fail, and a port clash once crashed the page while `./test`
passed. They now run in the site package's `installCheckPhase`, against
the exact `$out` just built, so `./test`, `nix build` and CI all run them
(side agent and owner, 2026-11-28 20:58 EST).

- `scripts/browser-checks.mjs SITE_DIR` serves the site and starts a
  headless Chromium (`CHROMIUM`, the pinned nixpkgs build, 157, in the
  build) on free ports with a fresh profile, runs each check, prints a
  failing check's full log and Chromium's own output, and stops both by
  process group. `scripts/browser-check-list.mjs` finds the checks by name
  (`browser-check.mjs`, `browser-<name>-check.mjs`), so a new check cannot
  be left out. In `browser-check.mjs`, each mission must advance at least
  two patrol seconds at 1× and 80 at 20×, and the displayed clock must
  catch up. A patrol that ends early must have played at both rates.
  The check credits each completed step to the rate sent to the worker.

  In Intercept, seed 19830604 reports new contacts at three patrol seconds.
  A contact from an outstanding 1× step could cancel a 20× order before
  the first accelerated step. The observer then saw no rate transition.
  The test clock now drains that step and its notices before the check
  clicks once. The check waits for both the page rate and the selected
  button before releasing the clock. Each subsequent observed slowdown
  permits one new order. A dropped order fails even if the button shows
  an optimistic selection. `tests/test-clock.test.mjs` forces each ordering
  with the seeded contact and a held worker reply.
- The build gives Chromium a fonts configuration (DejaVu), since the
  notices' overflow check measures text. nixpkgs has Chromium only for
  Linux; elsewhere the build prints that the browser checks did NOT RUN.
- Cost: about three minutes more per build (every mission 156 s, the
  panels 18 s, the station tools 14 s in the sandbox), and Chromium in the
  build's closure.

To keep a busy CI machine from flaking them, the interface checks no
longer wait fixed times. With the simulation answering from a worker and
Elm drawing on the next animation frame, a fixed pause is a guess; under
load (Chromium pinned to one core shared with a busy loop) both checks
failed within seconds. Every reading after an action now waits for its
expected answer (`eventually` in `scripts/cdp.mjs`: the same exact
assertion, retried until it passes or a bound runs out with its own
complaint), and `beginPatrol` waits for the chosen mission before
starting. Two cases needed more:

- The toast's timer is timed by the page's own clock: a MutationObserver
  records when the toast shows and hides, the second noisemaker is ordered
  from the page 1 s into the first toast, and the toast must stay up at
  least 5.2 s from its first showing (the first toast's own timer is
  4.5 s). Load can only delay the hiding, which cannot fail it.
- The game drops time compression to 1x itself when it logs a contact or
  damage (a "New contact" at 00:03 in both the convoy defense and the
  survey), which the old fixed pauses had dodged by luck. A rate press is
  judged against the rate shown just before it, and one the game's log or
  a toast shows was overtaken is pressed again; each of the phone's steps
  (1x to 5x, 5x to 20x, 20x to 1x) must still be seen.

After the change both checks passed four of four runs under the same
one-core load, and a unit test (`tests/browser-checks.test.mjs`) fails if
an interface check uses a fixed pause again or if a check script is not
found (both controlled by planting the fault).

### The intermittent console message, found (2026-11-28, closed)

The runner's fresh profile reproduced it every time (two of two): the
panels check set the scenario save from `build-provenance.json`, a page
of the site with no icon, so Chromium asked for `/favicon.ico`, which the
site does not have, and logged the 404. A long-lived profile remembers the
failed icon, which is why it showed once, on the first run after that
step was added, and never on the sixteen reruns in the same browser. The
check now sets storage from a blank page on the site's origin that the
DevTools connection itself serves (`setStorage`, with an inline icon);
the same fresh-profile runs pass, two of two.

## The chart's tools in Elm (2026-11-28)

The chart's tools (zoom in and out, center on the sub, clear the route,
plot home, place the recon area) are an Elm view, `ChartTools`, which the
page still moves by its id. Clearing the route, plotting home and placing
the recon area are commands, checked when they arrive; zoom and centering
move only the chart's view, as before. The station tools check gains the
chart, run first on the build before the change as a baseline: the zoom
read from the header (1.0x, 1.4x, back), plotting home and clearing the
route read from their toasts, and the recon area's placement prompt on a
patrol with satellite support.

### The first CI build with the browser checks failed (2026-11-28, open)

GitHub's runner failed `e606af8`: in the all-missions check, after seven
missions each began in about a second, the page did not show the briefing
for the eighth (undersea-rescue) within 30 s, with nothing logged: no
console message, no exception, and only Chromium's start-up D-Bus noise.
The panels and station tools checks passed on the same runner. It did not
reproduce here, in the build or with Chromium on one contended core
(146 s, passed). `until` used to swallow what the page showed, so
`scripts/cdp.mjs` now reports a renderer crash (`Inspector.targetCrashed`)
and, on a timeout, the last evaluation error and the page's address,
ready state, open dialogs and body classes. The next CI run carries them.

### The runner filled the temp directory (2026-11-28 22:20 EST, fixed)

`scripts/browser-checks.mjs` made a fresh Chromium profile in the system
temp directory for every run and never removed it; after a day of runs,
15 of them (about 1 GB) sat in `/tmp`, which is RAM on the owner's
machines and shared by every agent, when that volume filled. They were
listed in `logs/tmp-cleanup-2026-11-28.txt` and moved to the Trash. The
runner now stops Chromium and the server, waits for them to exit (killing
what lingers past 10 s), and removes its profile, on success and failure
alike; a run since left none behind. (Most of the volume was other
projects' scratchpads, reported to the owner, not touched.)

#### Found: a canceled start, and the page now recovers (2026-11-28 23:20 EST)

Ten all-missions runs on four cores, each with a fresh profile, failed two;
the new report showed the page loaded (`ready: complete`) with no dialog
open and no mission buttons: the game's script had never run, on the first
load of a fresh profile as well as later ones, so no saved patrol was
involved. `scripts/start-stall-probe.mjs` loads the game in fresh tabs until
one stalls and reports why. In the stalled loads:

- the simulation worker did not exist, so `app.js` never reached
  `new Worker`; the page had fetched 83 of the 142 files a good start does,
  everything missing being deeper in `app.js`'s imports;
- the browser itself had canceled the requests for `app.js`'s imports
  (`net::ERR_ABORTED`, `canceled: true`) 14 ms after they began, all at
  once; Chromium does not log a cancellation, which is why nothing was
  heard;
- the server, logging every request, saw none of them: the offline service
  worker the page installs (`typescript/install.ts`) served them from its
  cache, so the cancellation happened in the browser's service worker path;
- with DevTools bypassing the service worker, 800 of 800 loads started,
  against four stalls in about 1,300 loads without the bypass;
- the `app.js` script element fired an `error` event, and one more load
  started normally.

Why Chromium cancels them is inside Chromium (one fit: the worker's host
process going away while it serves a page); a player reloading the game
could meet the same thing and see a game that never starts, with nothing
said. The page now recovers: `typescript/start-guard.ts`, a classic script
placed first so it runs before the deferred modules, reloads the page once
when `app.js` or `mission-picker.js` fails to load, remembering the retry in
session storage; a second failure within 30 s, or no session storage, shows
"The game could not load. Reload the page to try again." instead, so it
cannot loop. `tests/start-guard.test.mjs` runs its own source against
stand-ins for the page.

Proof: the stall probe, run against the build with the guard for 1,500
loads on four cores, saw every load start; the guard had recovered six
of them (loads 411, 713, 896, 909, 1154 and 1407, the mark it leaves in
session storage), each starting in under half a second. Without it those
six would have been stalls, as four were in about 1,300 loads before. The
CI failure on `e606af8` was one of these.

### The gate failed under the machine's load (2026-11-28 23:35 EST, fixed)

With other projects' builds driving the machine's load to 72, the gate
failed nine Elm differential tests with "Could not compile
elm/SimHarness.elm" after exactly 120 s each. The compile itself had no
time limit: test files run in parallel processes, each compiled the Elm
it needed behind a lock directory (Elm's build state is shared), and a
waiter gave up after two minutes. Under load the queue was longer than
that. The build now compiles each Elm program the tests run once, before
they start (`SimHarness`, and the worker's raw output it already built),
and names the directory (`QUIET_DEPTHS_COMPILED_ELM`); `elmSource` reads
from it, and a program missing there fails at once rather than queuing.
No test process in the build waits on the lock any more, and the gate
runs faster (5 m 13 s, from 6 m 37 s).

## The order sheet in Elm (2026-11-29)

The exact helm order sheet the phone's helm opens is an Elm view,
`OrderSheet`, worded by `orderSheetReading` in `typescript/panel-readings.ts`
(tested per axis, sub and ROV): its title, the field's and slider's limits
(the helm axes' own), the requested value in the sheet's units (the sub's
speed as throttle percent) and the actual figure. Its orders go through the
same conversions as before and are checked as commands; the page still
places the speed presets in it on a phone.

The field needed care, and the browser check (run first on the old build as
a baseline: an exact depth typed key by key, `12.5` typed one character at
a time while readings arrive) caught the first Elm version erasing the
decimal. Elm sets an input's `value` whenever it differs from the live
field, not only when its own virtual tree changes, so a view that showed
the reading, or any value of its own, while the player typed would
overwrite them. The view now shows exactly what the field last reported
while it has focus (a number field reports a half-typed `12.` as empty,
and the view, holding that empty value, leaves it alone) and the reading
once it loses focus.

## Settings and the sound toggle in Elm (2026-11-29)

The settings dialog's contents are an Elm view, `SettingsPanel`: the ROV
pitch inversion, which applies to touch too, and the keyboard section
(the status line, each shortcut with its key, and resetting them), which
touch-only devices hide. `tests/device-profile.test.mjs` now reads those
two parts from the view. The page keeps the dialog itself, words the
status, and listens for the replacement key while a shortcut is chosen;
its checks of a key (allowed, already taken) are unchanged.

The sound toggle in the top bar is an Elm view, `SoundToggle`, worded by
`soundToggleReading` in `typescript/panel-readings.ts` (tested). Its icon
is SVG, which needs the SVG namespace; the project has no `elm/svg`, so
the view uses `VirtualDom.nodeNS` from `elm/virtual-dom`, which `elm/html`
already depends on: `elm install` moved it from indirect to direct at the
same version (and rewrote `elm.json` in its own four-space style), so
nothing new is fetched or bundled. The audio status the toggle carries as
data attributes for inspection comes in its reading. The old code wrote
the string `undefined` into `data-last-acoustic` when a received sound had
no type (`Receipt.type` is optional); the reading leaves that attribute
off instead.

`scripts/browser-settings-check.mjs`, a new browser check, works both, run
first on the build before as a baseline: choosing a shortcut, a key
already taken, a key not allowed, a key rebound (focus returning to its
shortcut, the binding kept across a reload), the inversion, resetting,
closing; then, on patrol, the sound toggle pressed with real clicks, so
the browser lets the page start audio (the audio context reports
`running`, with engines playing). The station tools check's rebinding
helper now waits for the drawn shortcut before choosing it: Elm draws the
list on the next animation frame, before the next paint, where the page
had built it at once.

The station tools check took 88, 43 and 95 s in three builds that night,
against 16 to 23 s before, while the panels check held at 17 s. Run
locally (alone, after the settings check, as all four in sequence, and
with no audio server, as in the sandbox) it took 18 to 21 s even at a
load of 130. The slow builds ran while other projects' Zig builds, also
Nix builds, held the load at 78 to 150; the browser checks run inside the
build and share its CPU with them, and the station check renders the most
in software (periscope, ROV, deck gun). The next build, at a load of 40,
took 17 s. The runner now prints a passing check's longest waits from its
own log (`slowestWaits` in `scripts/browser-check-list.mjs`), so a check
that becomes slow says where, in the build and in CI, where its log does
not survive.

### A held order: the settings check's flake (2026-11-29 01:25 EST, fixed)

Preparing the push evidence rebuilt the settings stage's commit, and the
new settings check failed: after the reload, the Photograph key was still
Y but the ROV pitch inversion was off. Looping the unchanged check against
the same build failed 8 of 60 runs, always the same way.

`scripts/elm-order-probe.mjs` found the cause. It clicks the inversion and
reads storage in the same instant: after the keyboard rebinding, the page
had not stored it in 7 of 60 loads, though the checkbox's `change` event
had fired, checked, on the same element. Exposing Elm's dispatch flags
(served through a rewriting server, `logs/instr-serve.mjs`, not a copy of
the build) showed them clear at the click; in those loads the order
reached the page 4 to 35 ms later, exactly when the page's next zero-delay
timer ran. elm/core's outgoing port manager returns `_Process_sleep(0)`
after every batch of effects, so after any update of a view (here the
reading the rebinding sends) each of its port managers sleeps until the
next timer, and an order sent meanwhile waits in its mailbox. Nothing is
lost: the next timer delivers it, in order.

The check clicked the inversion, read the checkbox (which the browser
flips at once), and reloaded; when the reload committed before the timer
ran, the order went with the old page. For a player the wait is one timer
between a click and the page acting on it, far below human reaction, so
the design stays; the checks, which act faster than any player, now wait
for the page's reply rather than a control's own state. The same probe
showed the station check's `rebindToY` had the same latent race: choosing
a shortcut and pressing a key at once missed the key in 13 of 40 loads,
masked only by the polling before it. Fixed: the settings check waits for
the inversion to be stored, `rebindToY` for "Press a key for", and the
panels check for the order sheet to close. Proof: the fixed check passed
60 of 60 runs against the same build and browser, and the unfixed check,
run straight after under the same load, failed 5 of 60.

The lesson for every check: after acting on an Elm control, wait for the
page's answer (its wording, its stored state, a reading drawn back),
never the control's own native state, before an action that depends on it.

## The briefing in Elm, a part at a time (2026-11-29)

`scripts/browser-briefing-check.mjs`, run first on the build before as a
baseline, works the briefing's own parts as a player would: the captain's
name typed and the records following it (two captains seeded into
storage, one with a service star), the roster; the seed renewed, copied
(the clipboard holds it; the check grants the clipboard permission so the
copy cannot fall back), mistyped and refused at Begin Mission, then
chosen; and, reopened mid-patrol, the current patrol (captain and seed),
its seed copied, its setup reused, and resuming.

The seed is an Elm view, `SeedEntry`. The page holds its text and status.
Elm writes an input's value whenever it differs from the live field, and
an order can reach the page a timer after it is sent ("A held order"), so
the field shows exactly what the player typed and keeps showing it until a
reading reports every edit handled (the sequence numbers the helm's
sliders use), never an older reading. Begin Mission refuses on the
parser's verdict (`parsePatrolSeed` accepts exactly what the field's
`[0-9]*` pattern does once trimmed, now tested) and calls `reportValidity`
only to show the browser's message, so it does not depend on Elm having
drawn the trimmed text. The check passed 30 of 30 runs against the build.

The same rule showed a glitch in the settings view: when the inversion's
order was held, any redraw before the page's reading put the checkbox
back for a frame. The view now takes the new state at once.

The captain's entry is an Elm view, `CaptainEntry`: the name field
(offering the captains who have served), and the records of the captain
named and of all captains, which the page words from the name it holds.
Its field keeps the player's typing by the same rule as the seed's, now
one shared module, `TypedField`, which both views use. Beginning a patrol,
a game backup and a restored backup read and write the page's name and
suggestion; beginning a patrol now refreshes the records at once rather
than at the next briefing. The briefing check passed 30 of 30 runs
against the build.

The current patrol is an Elm view, `CurrentPatrol`: its captain and
mission, its seed (pressing it copies the seed), reusing its setup,
continuing it, and the status line. The page words it from the patrol
the briefing shows each time the briefing opens. Continuing was bound by
`bindBriefingNavigation` to the `#resume` element when the page started,
which would have tied it to Elm never recreating that button; it is now
the view's order, the briefing's only way to continue a patrol, and the
navigation binds only Begin Mission, closing, and Escape. The briefing
check passed 30 of 30 runs against the build.

The transfer's notice and its replace question are an Elm view,
`TransferPrompt`, whose root takes no box (`display: contents`) so its two
parts stand where the page had them. The page words both and acts on the
answer; asking puts focus on Cancel at the next frame, once the view has
drawn the question. The briefing check now also works the transfer,
baselined on the build before: the patrol saved to a slot and exported
(downloaded through DevTools), imported into an empty slot (no question),
then into the saved slot, which asks first, with focus on Cancel
(canceled, replaced, and dropped when the briefing closes). Importing
opens a file chooser, which the browser shows only on a real click;
DevTools intercepts it and answers with the exported file.

Two things the check had to learn, both from the build before. The slots
sit in a closed `<details>`: Chrome keeps layout boxes for its contents,
so they measure, but neither paints nor hit-tests them; a script's
`click()` works on them and a real click does not, so the check opens
"Save slots and transfers" first, as a player would. And the dialog's
`close` event, which drops a pending question, comes a task after the
dialog closes, and the page's handler leaves the question if the briefing
is open again by then; a check that reopens at once can outrun it, so the
check waits for the question to go before reopening. The briefing check
passed 30 of 30 runs against the build.

## The orbit camera in Elm (2026-11-29)

The orbit camera's controls are one Elm view, `OrbitTools`, started for the
top bar's ORBIT toggle and for the tools shown in orbit (the transmission
readout, TorpedoCam's follow buttons, leaving, pausing, zooming), worded by
`orbitToolsReading` in the new `typescript/orbit-tools.ts` (tested: the
follow buttons in launch order, only the player's running torpedoes, only
in orbit with TorpedoCam on; the toggle's availability and key; the
transmission wording). The page rebuilt the follow buttons only when the
torpedoes in the water changed, so a press was never lost; Elm's diff keeps
each button's element, which gives the same. Entering orbit puts focus on
Pause at the next frame, once the tools are drawn.

`scripts/browser-orbit-check.mjs`, new and run first on the build before
as a baseline, works them as a player would: the toggle and its title,
entering orbit (focus on Pause), pausing and resuming, zooming, the
transmission readout while the Scribbler transmits, a torpedo fired at a
military contact and followed by its button, back to the sub by the 0 key,
leaving (focus back on ORBIT), and V both ways. Looped against the build,
it first failed 8 of 30 runs: the patrol had a random seed, and with some
seeds no military contact showed within 30 s. It now types a fixed seed
into the briefing (seed 1972; copying it shows the page has it) and
passed 30 of 30 runs, and still passes against the build before.

## Recon and photographs in Elm (2026-11-29)

The recon panel, the photographs view and the photo dialog's contents are
Elm views (`ReconPanel`, `PhotoGallery`, `PhotoDialog`), worded by the new
`typescript/evidence-readings.ts` (tested: the panel's stage and what it
needs next, a photograph's details by camera, the gallery newest first).
`photoMetadata` moved there from the page unchanged. A recon request is
checked as the command it was when it arrives. The gallery's cards are
keyed by photograph, so a card keeps its element and loaded image as
others arrive; since each card carries its image, the page sends the
gallery only when the archive or the view changes, as it rebuilt it
before. A photograph opens once the dialog view has drawn it.

`scripts/browser-recon-check.mjs`, new and run first on the build before
as a baseline, works them on a fixed seed (now `beginSeededPatrol` in
`scripts/cdp.mjs`, which the orbit check shares): the panel at the start,
choosing the square on the chart with a real click, requesting the task
and its first stage, the photos view empty, a periscope photograph, its
card, opening and closing it. Its first draft toggled the periscope,
which this patrol begins with raised, and then waited on the old state
before the toggle's order arrived, so the photograph was refused; the
check now waits for the camera to be ready instead. It passed 30 of 30
runs against the build.

## Status lines in Elm (2026-11-29)

The pause button, the power and helm status, the phone's boat resources,
the service record, the instant replay's event and the message an optical
station shows when its view is offline are one Elm view, `StatusLines`,
started per group, worded by the new `typescript/status-readings.ts`
(tested). The page keeps their latest words and sends them once a frame,
or at once when the service record or the replay's event changes. The
phone's resources line read the power status back out of the page's
markup; it now takes the power status the page holds.

A bug found on the way, shown red first: the lowered periscope's message
said "Press P to raise it." whatever key the mast was bound to. The
message now names the bound key. `scripts/browser-status-check.mjs`, new,
failed on the build before at exactly that step (rebinding the mast to Y
still said P) and passes on this one; it works the service record, the
pause button both ways, the power and helm status, the offline message
and its key, and the phone's resources line. The instant replay's event
needs a hit to replay and is left to the wiring test.

Looped, it failed 1 of 30 runs with a console warning: the offline
worker's registration was aborted. The check had loaded the page once to
read the service record and then cleared storage again for the seeded
start, which unregisters service workers while the first page was still
registering its own. The service record's element is drawn while the
briefing is closed, so the check now reads it after the one clear in the
seeded start, and passed 40 of 40.

A regression of mine, found while surveying the next stage and fixed: the
recon stage's page patch (commit 890939d) replaced the photo click
handler's line with a copy of the next line, the loop that makes the loss
layer's bubbles, instead of with nothing, so the loss layer made 72
bubbles rather than 36. The status check now counts them (it showed 72 on
that build and 36 on this one), and a static test requires the loop once.
No other adjacent line in the page repeats.

## The sonar's ping, and what stays the page's (2026-11-29)

The sonar's ping button is an Elm view, `PingButton`, worded by
`pingReading` (tested): ready with the key that pings, or recharging with
the seconds left; a ping is checked as the command it is when it arrives.
The status check, baselined on the build before, presses it. With the
page no longer writing markup, its HTML-escaping helper went too (Elm
escapes text).

What the page still writes directly is not interface Elm should draw, and
stays the page's by decision:

- graphics surfaces the page renders every frame: the 3D world, the
  tactical plot, the hydrophone trace, the periscope and lens overlays and
  the damage flash (a canvas or WebGL surface is drawn, not described);
- presentational effects with no interaction: the hull cracks, the loss
  layer and its bubbles, the drawer's backdrop;
- the speed presets' fieldset, a container the page moves between the
  helm and the phone's sheet around the telegraph's own Elm view;
- data attributes on the viewport (station, weather, lightning, the sim's
  clock) that the stylesheets and the browser checks read.

Every control and every worded part of the interface is now an Elm view
worked by a browser check, which closes the stage "Move the remaining game
UI to Elm". Next on the plan: app.js to strict TypeScript, now that it
mostly wires views to the simulation.

## app.js to strict TypeScript, in stages (planned 2026-11-29)

With the interface in Elm, app.js (about 1,280 code lines, over the
fleet's 500-line limit) mostly wires views to the simulation and draws
the page's canvases. It moves to strict TypeScript a part at a time, each
part a typed module of its own under `typescript/` with its `src/` shim,
taking the page state it reads as parameters rather than reaching for
module globals, each stage worked by the browser checks before it lands:

1. The canvases: the sonar display and the chart (`drawSonar`,
   `drawChart`, `visualAircraft` and their helpers), given the patrol, the
   chart's camera, the zoom, the selection and the instrument.
2. Save transfers and slots: importing, applying, refreshing the slots,
   restoring a backup.
3. Input: pointer steering, the keyboard's shortcuts and held keys.
4. The frame loop and `updateUI`'s readings, which then leave a small
   typed entry module that starts the views and wires their orders.

The tests that read app.js's source text follow the code they pin to its
new module. The replay frames' World shape (the original item) is settled
when the frame loop is typed, in stage 4.

### Stage 1 paused on a question (2026-11-29 06:05 EST)

A first pass moved the canvases (`drawSonar`, `drawHydrophones`,
`drawChart`, `drawScope`, `drawGun`, about 160 lines, plus
`drawReconArea`, which the chart calls) into `typescript/page-canvas.ts`
verbatim, the page state each reads passed in a `CanvasScene`. Strict
TypeScript then found 25 real disagreements, nearly all one kind: the
modules the drawing calls each declare their own contact shape
(`track-estimates.ts`'s `Contact` has `side?: string`, `fleet-action.ts`'s
`affiliation` wants `'friendly' | 'hostile'`, `signal-lamp.ts` and
`contact-readings.ts` have theirs), and the patrol the page draws comes
from the Elm simulation's adapter, not from any of them. Typing the
canvases honestly means choosing the one world shape the page is typed
against, and several of those modules belong to the TypeScript
simulation that is deleted after the owner's playtest. The pass was
reverted, unlanded (the draft is kept, ignored, under
`logs/canvas-stage-draft/`).

The plan for proving the move stands: draw with the old functions (from
the commit before, through `git show`) and the new module on the same
patrol states into a recording 2D context, and require the same draw
calls, which is the same pixels.

Question for the owner: type the page against a page-facing world type
of its own (the shape the Elm adapter returns, which the presentation
helpers would then accept), or wait until the TypeScript simulation is
deleted and type against what remains? The first can start now; the
second avoids typing modules that are about to go.

### Stage 1 built: the canvases, against the page's own world (2026-11-29)

Your answer: type the page against a world type of its own, now.

- `typescript/page-shape.ts` writes a value's shape once, as a small runtime
  schema (`num`, `str`, `bool`, `oneOf`, `nullable`, `optional`, `list`,
  `record`) from which the TypeScript type is inferred, so the type the page
  is checked against and the check a test runs cannot disagree. `validate`
  reports mismatches by path and which optional fields, words and nullable
  alternatives a value showed. No dependency.
- `typescript/page-world.ts` is the patrol as the page reads it, field by
  field as `elm/Sim/WorldEncoder.elm` and the encoders it calls write it,
  naming only what the page reads (the canvases so far); later stages add to
  it.
- `tests/page-world.test.mjs` restores saves through the Elm worker, each a
  real patrol with fields set to a value the worker can write (the worker's
  restore checks reject what a real save could not hold), and requires every
  world to fit and, together, to show all 70 coverage points. The words come
  from the Elm functions that write them (`sideName`, `kindName`,
  `sightingName`, `modeName`, `profile`), not from the shape. Four broken
  shapes each fail it: a wrong type, a missing word, a declared field no
  world shows, a missing drone mode. Its first version passed a shape with a
  word left out, because it made its saves from the shape's own list; reading
  the words from Elm fixed that. `tests/play-replay.test.mjs` also holds the
  25,067 worlds of the recorded play to the shape.
- `typescript/page-canvas.ts` holds the sonar display, the hydrophone trace,
  the chart (with the recon square), the periscope reticle and the gun sight,
  given a `CanvasScene`; `app.js` builds the scene once a frame and went from
  1,382 to 1,220 lines, and six imports that earlier moves had left unused.

What strict typing found, all fixed as types that say what the code already
did, without changing behavior:

- `contact-readings.ts`: a saved fix may lack its velocity and error
  settings (Elm decodes them as `Maybe`); `usableFix` already checked each
  number, so its parameter is now `SavedFix`, narrowed to `Fix`.
  `estimateAt` reads bearing, confidence and age only through `|| 0`, so it
  accepts contacts without them.
- `track-estimates.ts`: `chartContacts` is generic over the contact and ship
  it is given, and names the omniscient chart's `ExactContact`, which has
  none of an observed contact's estimates. A ship may lack a depth.
- `signal-lamp.ts`: a bearing's `identified` is optional, as contacts carry it.
- `environment.ts`: a saved environment may have a null sailing day and no
  chart seed, as Elm writes them; `makeEnvironment` always sets both.
- The draft I set aside this morning had a bug the types caught: it passed
  the patrol's time to the sonar's torpedo marks but not the chart's, so
  chart marks would have stopped fading after 8 s. Both pass it now.

Deliberate differences, each in a state recorded play does not reach: the
chart skips the fleet-action areas when a patrol has no battle (it threw);
a fix without velocity draws no motion line and reads `COURSE / SPEED ?`
(it drew nothing and read `NaN KN`); the bearing line is never drawn for an
exact contact (unreachable, since an exact contact has a range); the
periscope names only identified contacts that have a name (it threw).

Proof of the move, `logs/canvas-equivalence.mjs` (one-time, kept with the
logs): it draws sampled worlds of all 17 recordings, each also with the
rarer things added (torpedo tracks fresh and stale, sound bearings, a convoy
pin, the drone out, a ping sweep, a fixed sub, an identified ship, the
omniscient chart), in 13 views, with the old functions from the commit
before and with the new module into a recording 2D context: 16,510
drawings, every call identical. Three broken canvases each differ in 2,540
to 2,988 drawings. Its first run compared no chart at all, since both sides
threw at the relief's offscreen canvas; a stand-in `document` fixed that.

Two mistakes of mine on the way, each caught by every browser check: an
unused-import check missed names used through a spread
(`...operationReading(`), and removing them broke the page (the three
imports are back); and the frame's `const scene` for the canvases shadowed
the 3D renderer's `scene` in the same function (now `canvasView`). The
Node tests cannot catch either, since they never run `app.js`; typing
`app.js` itself, the later stages, makes both compile errors.

For the TypeScript simulation's deletion: the canvases call helpers that
live in simulation modules mirrored in Elm (`chartContacts`, `estimateAt`,
`sonarReading`, `affiliation`, `matchingBearing`, `reportRadius`,
`scopeWashed`, `scopeBearing`, `operatingFraction`), synchronously each
frame, which the worker cannot answer. They stay as page code when the
simulation goes, or the worker sends what they compute.

### Stage 2 built: save slots and transfers (2026-11-29)

- `typescript/page-saves.ts` holds the briefing's six slots (refresh, save,
  load), the patrol and whole-game JSON transfers with the question asked
  before an import replaces anything, and reopening the session a
  whole-game import reloaded into. The page hands in what these read and do
  through a typed `SavesPage` (the briefing's patrol, the live one, the
  photo library, the slot portrait, the briefing's seed and captain, the
  Elm views' ports); the station's settings (view, zooms, sonar papers)
  stay the page's until stage 4 and come in as functions. `app.js` went
  from 1,220 to 1,108 lines.
- Types made truthful on the way: `writeSlot` takes what it uses, an active
  patrol to serialize, not the TypeScript simulation's whole `World`;
  `importedSession` returns the record `installBackup` wrote; the page's
  world gains `status` (the eight words `elm/Sim/Status.elm` writes, each
  restored through the worker in `tests/page-world.test.mjs`: every status
  on a recon patrol, the convoy's loss on the convoy mission) and the
  patrol's seed.
- Behavior is unchanged but for two states nothing reaches: a thrown
  non-Error now shows its text instead of handing the view `undefined`, and
  an unknown mission throws a named error where `.name` of nothing threw.
- Coverage came first (fd32b1b): the briefing check now exports the whole
  game, changes it, imports the backup after its question and requires the
  reload to restore it. Its seeded captain records had keys the game never
  writes (`n1`, `a1`), which a backup's import rightly refuses; they carry
  32-hex patrol ids now. Then three broken saves modules, each swapped
  into a copy of the built site: no restored notice and no replace question
  each fail the check; a backup that skipped restoring the briefing's setup
  passed, until the check also required the seed and captain as exported.
- The tests that read the moved code follow it: the transfer prompt's
  answer and focus, the seed a backup records, and the mission picker's
  ports, which the page now partly hands to the module (the port test
  reads both files).

### Stage 3a built: pointer input (2026-11-29)

- `typescript/page-pointer.ts` holds the station's pointer input:
  - periscope, tower and gun drags;
  - chart pan, waypoint click and the recon square;
  - orbit drag;
  - drone steering by mouse (compact layout) and by touch;
  - wheel and two-finger zoom, and sonar paper scrolling;
  - the helm's held step buttons.

  The page hands in a typed `PointerPage`. The live patrol is typed as
  whatever the order helpers in `controls.ts` take
  (`Parameters<typeof steerDrone>[0]`), so it follows them when they are
  typed against the page's world. The module returns `cancelDrag` and
  `resetSonarZoom` for the five places the page reset `drag` and the sonar
  zoom remainder. `app.js` went from 1,108 to 1,033 lines and dropped the
  imports stages 2 and 3a left unused.
- The move was proven by a one-time differential harness
  (`logs/pointer-equivalence.mjs`, gitignored, kept with its results).
  - **Setup:** the old handlers from `app.js` at the commit before and the
    new module each got a fake viewport and document, the real two-finger
    binder, and the same seeded event sequences.
  - **Comparison:** after every event, the patrol, chart, orbit, sonar
    range, recon placement and every page call had to agree.
  - **Result:** 6,000 trials and 45,053 events, with no difference. The
    exercised effects include every drag, the waypoint and recon clicks,
    pinch and scroll gestures, every wheel rate and held press and release.
  - **The harness is not blind:** eight broken modules each fail it, among
    them both 6 px thresholds, the scope rate, the recon square size, the
    line height, the zoom remainder and the scroll-only gesture.
- Permanent coverage is `tests/page-pointer.test.mjs`: eleven deterministic
  Node tests against expected numbers, with no browser and no clock. The
  same eight broken modules each fail them too. Two tests had to be
  tightened before that held: a click 5.1 px from the press, and a pinch
  on the paper.

### Stage 3b built: keyboard input and shortcut remapping (2026-11-30)

- `typescript/page-keys.ts` holds two parts.
  - `shortcutSettings(storage)`: the bindings and the drone's pitch
    inversion, read at start-up where app.js read them, with `label`,
    `rovKeyHint`, `setInversion`, `assign`, `reset` and `save`.
  - `pageKeys(page)`: the settings view's ports, choosing and remapping a
    shortcut in the dialog, and the window's keys (replay keys, stations,
    pause, the orbit camera and torpedo digits, held helm keys, one-shot
    commands), plus blur, hiding the page and pagehide. The page hands in a
    typed `KeysPage`.
- The nine `keyLabel(bindings.X)` reads in `updateUI` became
  `shortcuts.label('X')`, and the context and the drone's swipe text read
  `shortcuts.inverted()`. `app.js` went from 1,033 to 981 lines and dropped
  the six shortcut imports it no longer uses.
- The move was proven the way 3a was (`logs/keys-equivalence.mjs`,
  gitignored).
  - **Setup:** the old start-up lines and keyboard block and the new
    module each got fake storage, window, document, settings dialog and
    Elm settings view, and the same seeded sequences of keys, keyups,
    blurs, visibility changes, settings openings, orders and remap keys.
  - **Result:** 4,000 trials and 41,774 events, with no difference in the
    patrol, held keys, storage, bindings, inversion, hint, labels or page
    calls.
  - **The harness is not blind:** nine broken modules each fail it.
- Permanent coverage is `tests/page-keys.test.mjs`: eleven deterministic
  tests. Eight of the nine broken modules fail them. The ninth reverses
  storing the bindings and re-sending the pause key. Those are two
  synchronous, independent writes, so that order is deliberately not
  pinned.

### Stage 4, first slice: the contact list's reading (2026-11-30)

- `updateUI` drives about 30 Elm views and touches the DOM directly, so it
  moves in slices. The pure reading builders go first, into
  `typescript/page-readings.ts`, typed against the page's world;
  `updateUI` keeps sending them. The first is `contactsPanelReading`: each
  contact's mark, name, what is known of it (a lamp fix's age, a possible
  submarine on the convoy's lamp bearing, its side or class), range and
  relative bearing, plus each torpedo track.
- The page's world type gained the contact's optional `passiveAt`,
  `passiveBearing`, `passiveX` and `passiveY`, which the lamp match reads.
  The Elm contact decodes and sends them. `tests/page-world.test.mjs` now
  restores a contact carrying them through the worker, so the coverage
  check holds them to the shape.
- Proof: a one-time harness (`logs/contacts-equivalence.mjs`, gitignored).
  - **Setup:** the old lines and the new function read 1,011 sampled worlds
    of recorded play, plain and with lamp, side, class, range and track
    cases added, and each world was read with three selections.
  - **Result:** 6,066 readings, all identical.
  - **The harness is not blind:** five broken versions each fail it.
- Permanent coverage is `tests/page-readings.test.mjs`. The same five
  broken versions each fail it, after one tightening: a track 8.5 s old,
  between the "Last heard" cutoff and a second after it.

## The toast's timing, proved in milliseconds (2026-11-29)

A side agent noted that an earlier change of mine loosened the toast check:
to survive a busy machine it required only that the toast stay up at least
5.2 s, then waited up to 30 s for it to hide, so a toast stuck for 20 s
would have passed. You set the direction: shorten the delay through test
configuration and prove the behavior, rather than wait seconds because the
game was configured to; a test should run as fast as it can.

- `?toast-ms=N` sets the toast's display time (`typescript/timing-settings.ts`,
  tested: whole milliseconds from 1 to 60000, anything else the real
  4.5 s). The Elm toast takes it as its flags and shows each message's
  number as `data-seq`, so two messages of the same words are told apart.
- The panels check loads the page with 200 ms. Two waypoints are plotted
  on the chart 150 ms apart, from inside the page; the page's pointer
  handler raises each toast at once. The second plot's timer is set before
  the first plot, so the newer toast always arrives while the older one is
  up. By construction, at any load: nothing hides the toast from the first
  plot until 200 ms after the second; every toast drawn is hidden, or
  replaced, by the first frame after its own timer (a probe set after the
  toast's timer waits 200 ms and a frame, and Elm draws first in that
  frame); and when a frame falls after the older toast's timer and before
  the newer one's, the newer toast is still shown there.
- A flake on the way, run down before going on: one run failed "the
  noisemaker's toast shows". `scripts/frame-gap-probe.mjs` measured the
  checks' browser drawing a frame every 117 to 133 ms (median), 467 ms at
  worst, under a load of 82 (the 3D world renders on the CPU through
  SwiftShader), and in 1 of 6 runs the noisemaker's 120 ms toast arrived and
  expired between two frames: its words drawn, never shown. The game is
  right; the check had assumed a frame within 120 ms. Every rule above holds
  at any frame rate, the noisemaker's words are required drawn (shown or
  not), and the display time is 200 ms with the plots 150 ms apart, so a
  frame usually falls in the window where an early hide would show.
- Results: 30 of 30 runs passed, and the direct check of the newer toast ran
  in all 30. Three broken toasts each fail it: an older timer hiding a newer
  toast, a toast ignoring the configured time, and a toast that never
  hides; the unbroken bundle built the same way passes. The build before
  this change fails it too (it ignores the setting). The panels check went
  from 18 s to 13 s; its longest wait, 5.5 s on the toast, is gone.

Two findings for the owner, not changed here: the time-rate presses in the
same check press again when the game itself drops compression to 1× on a
new contact (a retry conditioned on the page showing the game acted, up to
ten times), and the main browser check plays each of the 12 missions for a
fixed 2 s at 1× and 4 s at 20×, about 72 s of its 100 to 120 s.

### Two tests, as the owner described (2026-11-29)

You split the toast's proof in two: one test that it shows up, at a long
display time, stopping the moment it is seen; and one that it goes away,
with the time cut by test configuration and a look afterwards to make sure
it is gone. The panels check now does exactly that:

- It shows up: on the first patrol's page, at the real 4.5 s, the page
  clicks the noisemaker and answers the moment the toast is drawn shown
  (about 0.2 s in). A frame always falls inside 4.5 s, even at the 470 ms
  worst frame gap measured under load.
- It goes away: the survey patrol's page shows toasts for 100 ms
  (`?toast-ms=100`), and the waypoint trial above runs there with the plots
  90 ms apart. The look afterwards is at the first frame drawn after the
  timeout, not at a fixed 0.2 s: on a busy machine a frame may not have
  been drawn by then, and the screen would still show the toast.

30 of 30 runs passed at a load of 15 to 23, and in 29 of them a frame fell
after the older toast's time and before the newer one's, so the newer
toast was seen still up there.

The owner's answers to the two questions: hold the game clock still during
the button-only steps (in progress), and leave the main browser check's
fixed play as a sanity check during this higher-risk phase, marked as a
future optimization.

After the cutover the main browser check starts each mission with a fixed
seed. It counts patrol seconds from completed worker steps at each requested
rate and verifies that the watch catches up. The standard run covers two
seconds at 1× and another 80 at 20×. A contact that returns the patrol to
1× allows a single new acceleration request. An early patrol report can
finish the check only after both rates have run. A missed click, stalled
worker or frozen watch must fail the check.

### The clock held still for button-only presses (2026-11-29)

Your answer, built: `?test-clock` (`testClockAllowed` in
`typescript/timing-settings.ts`, tested) lets a check hold the patrol's
clock. While held, the frame loop starts no step and saves up no frame
time, so releasing it does not land one long step. `hold()` answers once a
step already in flight has landed, since its events may still drop the
time rate, and gives the patrol's time; `release()` gives it again. The
panels check holds the clock around the desktop's 5× press and the phone's
three rate presses, judges each press once, and requires the patrol's time
unchanged across the hold. The conditioned re-press, up to ten presses
whenever the page showed the game had acted, is gone.

30 of 30 runs passed. A page whose hold does nothing fails the check ("the
patrol's clock held still": 3.27 s before, 3.93 s after). A first attempt
at that broken page removed only the step guard and still passed: with no
frame time saved up, the steps it started were empty, so the clock stood
still anyway. Both guards hold it, each alone enough.

### The newer toast's rule, moved to Node under a fake clock (2026-11-29)

A side agent noted that the goes-away trial's check of the newer toast
counted only when the browser drew a frame inside the 90 ms between the
older toast's time and the newer one's; otherwise it logged that no frame
fell there and passed. The rule that nothing hid the toast early had the
same hole without saying so: a wrong hide at the older toast's time, drawn
only after the newer one's time was up, looks like a timely one. Neither
can be made reliable in a page with short timings, since a busy browser
draws a frame only every 100 to 500 ms. You said you prefer Node for this
kind of determinism.

Built:

- `elm/Toast.elm` exposes its `init`, `update` and `subscriptions`, and its
  `main` is made of them. `elm/ToastHarness.elm`, test-only like
  `SimHarness`, runs the same three in a `Platform.worker` and, after every
  update, reports what the view would draw: the words, whether they are
  shown, and the message's number. The test build compiles it with
  `SimHarness`.
- `tests/toast-timing.test.mjs` drives it under `node:test`'s fake clock,
  which moves only when the test ticks it. Five tests, about 1 ms each, no
  real waiting: a toast is up at 99 ms and gone at 100 ms; 4.5 s from the
  flags; an older toast's timer leaves a newer toast up for the newer one's
  whole time; the same words again start their time over; a clear hides the
  toast at once, and a cleared toast's timer leaves the next one up.
- Elm's outgoing port manager sleeps 0 ms after each batch, so a port's
  value arrives after a 0 ms timer. Under the fake clock, each reading
  first runs the timers due now, which does not move the clock.
- Three broken toasts each fail it: the timer's number check removed (3 of
  5 tests fail), a fixed 4.5 s ignoring the flags (4 of 5), and a clear
  that keeps the old number (1 of 5).
- `tests/alerts.test.mjs` pins that the page's `main` is the same `init`,
  `update` and `subscriptions` the harness runs, in place of the source
  patterns the timing tests now prove by behavior.
- The browser's goes-away trial plots one waypoint and keeps only the rule
  that holds at any frame rate: at the first frame after its 100 ms, the
  toast is gone or a newer one replaced it. My first version waited for
  the toast to be drawn shown and timed out in the gate: under load a
  100 ms toast can show and hide between two frames, and Elm then draws
  only its new number, hidden. The probe starts on the number again, as
  before. The shows-up test, at 4.5 s, is the one that proves a toast is
  drawn shown.
- Results: the gate passed (819 tests, all 8 browser checks; the panels
  check took 12 s). The panels check passed 20 of 20 runs with the new
  script and 10 of 10 against the new build, at loads of 13 to 24; in 7 of
  those 30 the 100 ms toast was never drawn shown, and the rule still
  judged it. A site whose page ignores `?toast-ms=` fails the trial.

While auditing the browser checks for other checks that skip themselves, I
found one more: the phone's notices paged only `if` they overflowed. In all
20 runs they did, from the convoy's lamp hail ("Wren hails us. Hold her
lamp in your scope or tower binoculars within 2.3 km."), which is too long
for a phone. The game raises that hail once, near the patrol's start, holds
its notice back for the 18 s its own report shows, and keeps it up until the
lamp is read, which the check never does. Under load a frame advances the
patrol by up to 0.5 s and frames come at most about 470 ms apart, so patrol
time keeps up with real time. The check now requires the overflow, waiting
up to 60 s for it, and always pages. The other conditions in the browser
checks choose a mode or put a control in a known state; none skips a check.

Why not jsdom: it would be a new dependency, and the harness needs no DOM,
because the view is a one-line function of the model whose markup the
static test pins and the browser check draws. jsdom has no layout and no
WebGL, so checks that need a real page (sizes, overflow, the 3D views,
pointer positions on the chart) would stay in the browser anyway. The
pattern to follow: prove each timing rule against the view's own `update`
under a fake clock in Node, and leave the browser only what needs one.

## Recording under the Elm simulation: the design (2026-11-29)

`?record` runs the TypeScript simulation today, because the recorder wraps
a synchronous call. The Elm adapter (`typescript/elm-simulation.ts`)
already has what a recording needs: each call's order changes, computed
when the page makes the call (`own`, by the order places a test holds
equal to the recorder's `ORDER_FIELDS`), and calls run in the order made
(`jobs`).

1. The recorder gets two halves, `begin(name, patrol, args, changes?)` and
   `end(token, outcome)`; its synchronous `call`, used by the TypeScript
   path, is built from them. Under Elm the changes are the adapter's own
   per-call ones, not a diff the recorder takes.
2. The adapter takes the recorder as an option. It begins each call when
   the page makes it and ends it when the reply lands, digesting the
   reply's world before the page's later, unsent orders are laid back
   over it, which is the world a replay of that call produces.
3. The page records under the Elm simulation by default; `?record&sim=ts`
   keeps the TypeScript path while it exists.
4. A test records play through the Elm adapter on the Node harness and
   replays the recording through the TypeScript simulation and the worker,
   requiring the same results and digests; `scripts/record-play.mjs` then
   adds recordings made under Elm to `tests/recordings/`.

### Recording under the Elm simulation, built (2026-11-29)

Built as designed above, with one change found on the way. `?record` now
records under the Elm simulation (`?record&sim=ts` keeps the TypeScript
path); the page makes the adapter with the recorder as its `reports`.

- The simulation module records both paths through one `run`, by the same
  names and arguments a replay calls; the recorder's `callAsync` takes
  the adapter's per-call order changes (`sent`) and the world as the
  worker holds it once the reply lands (`landed`). A recorder under Elm
  without the adapter's reports fails at the first call rather than
  recording wrong orders.
- An adapter fix, red first: a step that takes no time gets a reply with
  no world, so the adapter never learned that the worker had taken that
  call's orders, and sent them again with the next call. Re-recording real
  play under Elm showed it as a `patrolId` order the TypeScript recording
  lacks. The worker holds every order a call carries, so the adapter now
  starts its record of the worker's orders from those sent; the re-recorded
  play then matches the original call for call.
- Why the reported world is computed rather than read off the page's
  object: when a reply carries a world, the adapter makes the page's
  object equal to it before laying the page's later orders back, so the
  two agree; when a step takes no time there is no world, and the page's
  object still holds orders written after the call. The test writes
  orders around a zero-length 30th step and a ping; digesting the page's
  object instead fails it, on both the page and the shipped worker.
- Evidence: `tests/elm-recording.test.mjs` re-records the convoy mission's
  real play under Elm (same 783 calls, arguments and orders; the TypeScript
  reaches every world and result), tests the writes in flight, and pins the
  page's wiring. In a real browser, `scripts/record-play.mjs` recorded the
  recon mission under Elm (1,956 calls, 76 digests); the same browser
  replayed it through both simulations without parting, the console quiet,
  and Node's TypeScript replays it too. It joins the corpus as
  `tests/recordings/recon-recorded-under-elm.json.gz`.

## The cutover (owner, 2026-11-30 13:04 EST)

The owner played the Elm default ("PLAYTEST: SUCCESSFUL!") and asked for
the cutover: "Let's do the cutover. The original Typescript
implementation will remain in git history." On the rules the page
shares with the simulation, the owner chose the recommended option A, in
which the worker computes them and TypeScript only paints: "yes to this:
A. The worker sends the page what those rules compute" (13:22 EST). The
owner confirmed that the tests are ported too ("We have to port the
tests too, no?").

What the TypeScript simulation still carries (measured 2026-11-30):

- **Its closure:** 64 modules, reached from `typescript/sim.ts`. Page and
  renderer modules import from it in 150 places
  (`logs/import-edges.lua edges src/app.js typescript/sim.ts`). Some of
  those are game rules the page reads, which move to the worker. Others
  are presentation geometry the renderer evaluates every frame, such as
  sea height, terrain, hull dimensions and wave components. Those stay
  TypeScript, since WebGL draws them. Each is held to its Elm twin by a
  test, with Elm as the oracle. The captain, photo archive and saves are
  the page's by design.
- **Tests:** 54 files (432 tests, about 5,900 lines) check game behavior
  on the TypeScript alone. 40 more compare Elm functions with the
  TypeScript on seeded inputs.

Stages:

1. **A synchronous Elm-backed test facade** (`tests/elm-sim.mjs`). It has
   the TypeScript simulation's names and call shape, so a test can write a
   field, step and read the result. Each call sends the world as it stands
   to the Elm harness and merges the reply back in place. The harness
   answers within the send once its compiled outgoing-port manager no
   longer sleeps a turn between messages. That is a test-only transform of
   the compiled JavaScript, and the computation is unchanged.
2. **Port the 54 behavior files** to the facade with their assertions
   unchanged. A test that fails on Elm is a difference to investigate.
   Controls: each file keeps its test count, and a broken facade must fail
   them.
3. **Freeze the 40 comparison files.** Every input they send the Elm side
   is recorded with its TypeScript-verified answer, and one replay test
   holds Elm to them. Recorded answers only detect change, so gameplay
   changes get behavior tests of their own.
4. **Page readings from the worker:** remove the page's calls into
   simulation rules. The worker sends what those rules compute.
5. **Delete** the TypeScript simulation, the adapter's TypeScript mode and
   the dual-change rule. Recordings then take their Node oracle from Elm.
   The owner's playtest recording, if they kept one, joins the corpus
   first, while the TypeScript can still verify it.

### Stage 2 built: the behavior tests run on Elm (2026-11-30)

All 54 behavior-test files (470 tests) now run on the Elm simulation, and
none of them change their count.

- **`tests/elm-sim.mjs`** is a drop-in for the TypeScript simulation's
  API: create, step, every action, save, restore, contacts and depth
  charges.
  - **Calls are synchronous.** A test-only transform of the compiled
    harness removes the one-turn sleep of Elm's outgoing-port manager,
    so the harness answers within each call. The computation is
    unchanged.
  - **Merging keeps identity.** Each call sends the world as it stands
    and merges the reply back with the page's own merge
    (`typescript/world-mirror.ts`), so held records keep their identity.
    Most harness functions return only the fields they change, sometimes
    a record with only some of its fields. Those replies are laid over
    record by record and remove nothing. Only a step or an action
    replaces the whole world.
  - **Replay marks and invalid numbers** pass on as the page's adapter
    passes them.
- **`tests/elm-modules.mjs`** gives each simulation-only module function
  the TypeScript's signature, defaults and in-place behavior, built on
  the harness. Where the TypeScript took a callback (the cold watch's
  signals, the acoustics' arrivals), the harness returns a log and the
  wrapper replays it to the callback with the patrol's own objects.
- **What stays on TypeScript.** 69 of the imported functions are also
  called by the page (sea height, environment, readings), so their
  tests keep testing the shipping TypeScript until stage 4 moves those
  callers to the worker. Functions whose only page-side caller was the
  adapter's TypeScript mode count as simulation-only. The page's actions
  among them (`requestRecon`, `fireDeckGun`, `aimGunAt`, `orderScope`,
  `endPatrolEarly`) run through the facade as the adapter runs them.
- **Harness additions** (test-only Elm): `earlyEnd.constants`,
  `acoustics.constants` and `acoustics.emit`, which emits on any record
  holding the sound fields, in the air or water, with a missing power
  counting as 1. Also `watchWarnings.batteryWarning`,
  `operation.updateSurvey`, survey rules that take the criteria they are
  given, and `isVisible` with an overridden optical range. It refuses any
  other change to the environment. For these, `Sim.EarlyEnd` exposes
  `pickupRadius`, `Sim.Acoustics` the two sound speeds, and
  `Sim.WatchWarnings` `batteryWarning`.
- **Records built by hand were completed.** The TypeScript read a
  missing field as undefined, while Elm's decoders require it. Each
  completion uses the value the game gives a new record, and only for
  fields the code under test does not read:
  - `freshShip` and `heardContact` in the facade;
  - an aircraft's `takeoffUntil` and `bombDropped`;
  - a report's course, speed and time;
  - an imager test's pursuit setting;
  - a hunter's kind and heading.
- **Two assertions changed**, each for something the Elm world cannot
  show:
  - `patrol-watch`: the TypeScript left a shot's final 200 m on the
    removed object. The test now requires the shot to run until its next
    advance would pass 200 m, and no further.
  - `persistence`: a restored patrol lists its fields in Elm's encoder
    order, so two saves are compared parsed, not as strings. JSON keeps
    no distinction a parse would lose.
- **Controls:**
  - **Counts:** run file by file, the 54 files hold 470 tests at HEAD on the
    TypeScript and 470 ported, all passing both ways.
  - **Broken facades fail them.** A step that does nothing fails 145 tests,
    in-place calls that merge nothing fail 15, and actions that discard their
    world fail 100. Each test had a 30 s limit, since a test that loops until
    the world changes would otherwise spin forever under a do-nothing step.
- **The owner's playtest saves:** two survey saves from the owner's
  playtest, at 3:39 and 13:57 (the drone returning after it hit the
  wreck), are in `tests/playtest-saves/`. They were resumed through the page's own
  import and played two minutes on both simulations. The digests matched
  at all 13 points (as resumed, then every 10 s). The TypeScript's digests
  are pinned in `tests/playtest-saves/digests.json`, and
  `tests/owner-saves.test.mjs` holds Elm to them. They are saves, not
  recordings, so they cannot join the replay corpus; no recording of the
  playtest was found.

### The goldens stay on their branch (owner, 2026-11-30 16:02 EST)

Stage 3 recorded every input the 40 comparison files send the Elm side,
with the TypeScript's answer, on branch `cutover-goldens` (`12b8545`,
built by a helper agent; 201 replay tests pass on Elm, with controls).
It comes to about 30 MB, and its answers depend on this Node's `Math`
results.

The owner chose to leave it unmerged on that branch: "Leave it in the
branch, but make a note on PLAN.md to remove it in the future once we
fully cut over, citing the core_math_wasm impending thing." The owner's
deterministic math will change those last digits, so most answers would
need re-recording, and with the TypeScript gone they could only come from
Elm itself.

What this means for the cutover:

- The branch can still check the Elm simulation locally while the
  cutover proceeds. Merging yolo into it and running its replay tests
  shows whether a change moved any Elm answer the TypeScript verified.
- On yolo, when stage 5 deletes the 40 comparison files, these remain:
  - the 470 behavior tests now on Elm;
  - the replay corpus and its oracles;
  - the owner's playtest saves;
  - the page adapter's and worker's own tests.
- A `PLAN.md` item deletes the branch and its worktree once the cutover
  is complete.

## Engine deletion, first increment (2026-11-30)

The page now always installs the Elm worker. The TypeScript patrol barrel,
creation, contacts/actions, tick, and restore implementations are removed,
along with their browser stubs. A failed worker startup reports a visible
message and aborts startup. Calling the disconnected adapter rejects.
Storage writes JSON directly; renderer and controls import geometry directly.
The page's soundings geometry has a small explicit presentation helper.

The six comparison files that depend directly on the removed engine are
retired. Their recorded inputs and TypeScript-verified answers remain on
cutover-goldens, unmerged by the owner's decision. Remaining comparison tests
continue protecting the TypeScript rules still called by the page until those
readings move to the worker. This increment deliberately keeps their coverage.

Adapter tests compare both asynchronous transports against the synchronous
Elm harness, preserving order queues, in-flight writes, tick hooks, invalid
numbers, identity and delta replies. This checks the boundary, not an
independent implementation of the rules. The historical browser recordings
still pin TypeScript-verified results and digests. Four scenario saves also
pin before/after digests and results captured from the unchanged TypeScript
worktree at 80f43cf, in tests/scenario-outcomes.json. Newly added recording
oracles come from Elm and do not claim independent TypeScript verification.

Remaining work: move the page's rule readings to worker replies and remove
their TypeScript functions, transitive simulation helpers and comparison tests;
then the dual-change rule ends. Deterministic math still waits on the owner's
separate project.

## Extraction readings from the worker (2026-11-30)

Verified locally: the full ./test passes 840 Node tests, all eight browser
checks, Elm formatting and Elm review.

- Sim.PageReadings computes the extraction prompt for either dialog latch,
  whether an early end is offered, partial credit and its summary. These travel
  beside each worker world, outside the saved world and replay digest.
- The adapter validates the complete reading shape and keeps it in a WeakMap
  by patrol identity. Each tick installs its readings before its hook runs;
  an action installs them when its reply arrives. Page helpers select the
  worker's answers without reading or reimplementing the game rules.
- Sim.Extraction owns the conversion from the world's integer rescue count
  to the extraction rules' Float count. The action and readings share it.
- tests/extraction-readings.json pins 108 answers from the unchanged
  TypeScript at 80f43cf. The worker's typed load path exercises all cases,
  including deliberately inconsistent objective/phase combinations that
  restore correctly rejects. Separate checks create and restore every mission,
  follow tick and held-action readings, and reject missing metadata.
- The unused TypeScript search and save-field validators are removed. Their
  data contract remains as types; the patrol timing behavior test now calls
  Elm. The original search and early-end comparisons retire as their
  TypeScript implementations go; their recordings remain on cutover-goldens.
- Complexity remains linear in the ship and photograph lists, with a fixed
  set of extraction fields. Geometry and rendering stay outside these replies.

The recording conversion also exposed a lifecycle bug: recordPlay(null) stopped
capture but left the recorder attached to adapter reports, rejecting the next
frame as an unsolicited report. The recorder now ignores future reports when
stopped, while recorded calls in flight finish and keep their final digest.
Active recorders still reject unsolicited reports. All four stop/continue
regressions fail before the fix and pass afterward, through both transports;
a fifth check retains the active guard.

## Extraction reading growth (2026-11-30)

Extraction readings run for each worker tick. The declared work is linear
in ships plus photographs, with the number of briefed targets fixed. The
bounded control measures ship-lookup predicate comparisons and List.length
steps inside the actual optimized Elm reading function. It excludes decoding,
input construction, other operations and wall-clock timing.

The instrumenter verifies every compiler insertion point. Counters attach to
lookup predicates and length-fold callbacks, avoiding Elm's minified record
field names. The input places targets at the end of the fleet. Every measured
call checks its returned credit and summary. A separate VM repeats each lookup
N times while preserving its answer; the growth check rejects that quadratic
control. Tests live in tests/extraction-reading-growth.test.mjs and run in
./test; the probe also supplies the existing ./big_o pipeline.

| Input size | Ship lookup and length steps | Photograph length steps |
| --- | --- | --- |
| 32 | 197 | 64 |
| 64 | 389 | 128 |
| 128 | 773 | 256 |
| 256 | 1541 | 512 |

Each profiler point repeats five times with identical counts. The ship ratios
are 1.975, 1.987 and 1.994; photograph ratios are all 2. The quadratic control
uses 6341 and 24965 steps at 32 and 64. These are bounded growth checks, not a
claim about all work or a proof of asymptotic complexity.

The initial observations were UNBASELINED. You approved both exact runs on
2026-11-30 ("Approve both baselines"):

- extraction_ships: 85c30cf8e3ae81c4fee82e22036762b2-extraction_ships
- extraction_photos: ce8ca53f827c45a1c2a062715125f2af-extraction_photos

The approvals create epochs 5e4e05302a6379fc6cfe80df548e3089-approve
(ships) and 39bf56a89d93304ffd74844d57c1e7cb-approve (photographs). Fresh
seed-31 observations 576f47e9582fb0770e0c26cdda1a3d3b-extraction_ships and
e3a48d01701225e8272c1732c00d5eaf-extraction_photos both PASS declared and
historical bounds, with the original counts unchanged. The extraction growth
change passed 842 Node tests and all eight browser checks. Implementation:
3d8d371; growth controls: b7d8f26. Both commits passed exact-commit Mechatron
CI and GitHub Pages deployment.

## Weapon readings from the worker

The worker computes firing bearings for its current contacts, maximum torpedo
run distance and arming time. The page selects a bearing by contact ID and
formats it; run controls and running-torpedo labels read the worker's tuning.
Readings stay outside saves and replay digests. Arrays preserve arbitrary
contact IDs, including JavaScript object-property names.

Before removing the TypeScript rules, 96 displayed bearings over twelve
worlds were captured from the unchanged cutover worktree in
`tests/combat-readings.json`. Both transports match those displays on load,
and adapter tests cover create, restore and every tick. A page object carrying
only intentionally different worker answers verifies that readers cannot
recompute the rules. Charge-altitude remains per-frame renderer geometry;
1,168 exhaustive palette and near-boundary cases retain exact Elm parity.

The unused TypeScript combat engine and torpedo-run implementation are
removed, with their two original comparison suites retired as planned. The
existing torpedo, combat, deck-gun and save behavior suites stay on Elm.
Their six historical mutation lists now target the retained suites and new
reading/geometry checks; historical kill counts still describe the original
comparison suites. The mirror check derives required coverage from every
remaining harness module, replacing the obsolete minimum module count.

The bounded growth probe counts actual optimized-Elm firing-bearing calls
only during the worker's combat reading. At 32, 64, 128 and 256 contacts it
counts exactly N calls, with five identical samples per size. A private VM
control repeats calculations N times per contact, returns the same answers,
and fails the growth bound. This measures those calls, not all CPU work.
The existing extraction counts remain unchanged. `combat_bearings` history
was initially UNBASELINED, observation
7e2699cc4268b3c2bc330643a0795047-combat_bearings. You approved that exact
anchor on 2026-11-30 ("Approve bearing baseline"). Approval epoch
3f8d1efedac58abc0970d72db4c834b8-approve is recorded. Fresh seed-31 run
236ade200f10c413c112f0d1c9ccd761-combat_bearings passes its declared and
historical bounds, with the same N calculations at each size.

Full ./test passes 841 Node tests and all eight browser checks, with Elm
formatting and review clean. The focused reading, geometry and retained
weapon behavior checks also pass. No simulation world, save, or replay
oracle was re-recorded from Elm for this change.

## ROV launch readings from the worker

The worker sends the ROV launch refusal, or an empty string when launch is
allowed. The page uses that answer for its button, bay advice and offline
camera message. The old boat/drone TypeScript engine is removed; its Boat
and Drone interfaces are preserved in `typescript/systems-types.ts`, and the
page wrapper keeps the existing typed call contract.

`tests/drone-readings.json` captures 180 cases from the unchanged TypeScript
worktree: all four drone modes, three difficulty settings, and both sides
of the speed, depth, battery, hull and mobility limits, including overlapping
failures. Both worker transports reproduce all nine possible answers.
A minimal page object with an intentionally different reason verifies that
the reader uses its snapshot. Held action replies check that eligibility
changes only when deployment lands, and every tick reads its own answer.
The launch rules themselves remain the existing `Sim.DroneOrders` rules.

The original systems comparison is retired with its TypeScript engine.
Equipment, seabed, recovery, invalid-number and patrol behavior coverage
remains on Elm, as do the play recordings and scenario-save oracles. The
seven mutation lists that named the retired file now target those retained
suites and the new ROV reading tests; no replacement kill count is claimed.

The first full gate passed all 838 Node tests but caught a browser regression
when reopening a whole-game backup. IndexedDB structured-clones its checked
current patrol across a reload, discarding the WeakMap readings and adapter
identity. Reopening now restores that stored patrol through the worker before
starting it or keeping it for Continue. A refused restore leaves the session
record and token intact for recovery. Five public-path Node regressions use
in-memory cloned storage and both real worker transports; four fail before
the fix and all five pass afterward. The existing browser backup round trip
remains required by the full gate.

The corrected full ./test passes 843 Node tests and all eight browser checks,
including the backup round trip that caught the failure. Elm formatting and
review pass. Implementation: 33dff05. The general identity lesson is retained
in MEMORIES/Cloned records need their runtime metadata restored.frontmatter.md.

## Retiring rules outside the page import closure

After weapon and ROV readings moved, the page's runtime import graph no longer
reaches TypeScript air support, cold watch, hostile tracks, hull contacts,
seabed-rest rules or combat-hit geometry. These six implementations and their
source stubs are removed. Four dedicated comparison files and the corresponding
seabed/combat-hit comparison blocks are retired with them, as planned. The
retained seafloor and ROV geometry comparisons, gameplay tests, save cases and
play recordings remain.

The world type previously derived some slices from these functions' parameter
types. Their exact record declarations now live in hunter-types.ts,
traffic-types.ts and hull-contact-types.ts. Before deleting the functions, the
TypeScript compiler accepted equality of the flattened old parameter
intersections and the replacement interfaces, including vessel records.
Controls reject omitted optional fields both at the top level and nested.
The usual WorldAgrees and ShipsAgree checks remain enabled. No game rule
implementation moved into those type-only files.

The retirement audit found mutation campaigns still naming earlier removed
comparison files. All such targets now name retained behavior, save or worker
checks. The runner validates every named test, rejects empty lists, and fails
before mutation when a live campaign's source is missing. A source-only
--check-targets mode validates all recorded lists in ./test without Git or
Perl. A control naming one valid and one absent test was accepted before the
fix and is rejected afterward; valid lists are accepted without changing the
source. Historical kill counts remain historical, and old source files that
have retired are reported explicitly by dry runs.

The retirement increment e93374c passes the full ./test gate: 831 Node tests
and all eight browser checks. The focused retained behavior/geometry checks
pass 117 tests, and the target-guard/data checks pass six more. No historical
mutation campaign was reclassified as caught or rerun to claim a new score.

## Operation readings from the worker

The worker sends the known approach marker, current station-keeping conditions
and rescue criteria. The TypeScript page reads those snapshots and copies
returned records so route or presentation changes cannot mutate the cached
answers. Rescue criteria use the same encoder as the generated mission
catalog. The catalog's generated TypeScript remains checked byte for byte.

The unused TypeScript mission and operation engines are removed. Their public
record shapes remain in missions-types.ts and operation-types.ts; a compiler
check against the unchanged TypeScript worktree accepts equality of the old
parameter intersection and the replacement mission interface. Controls still
reject omitted optional fields. Behavior tests and the scenario generator
query live rules through the Elm facade when they change a world by hand.

The first fixture run caught an input-shape mistake: absent search fields had
been converted to null. The corrected capture preserves the original optional
field, includes both patrol lengths, and removes duplicate inputs. Both worker
transports pass 306 distinct TypeScript-verified cases, including hidden sites,
range/speed/depth boundaries and all rescue criteria. Adapter tests also cover
restore and each tick; minimal page objects verify that readers use only their
worker answers and cannot mutate cached records.

The renderer's soundings assembly now has a permanent differential check:
512 varied worlds yield 1,024 boat/ROV readings against Elm, across chart seeds,
hull pitch and independent ROV positions. The existing extraction and contact
bearing growth checks and their answer-preserving quadratic controls still pass.
This adds durable coverage for geometry retained during the earlier engine
removal; it does not introduce a second gameplay implementation.

The full ./test gate passes 830 Node tests and all eight browser checks, with
strict TypeScript, Elm formatting/review, and the generated-catalog comparison
clean. Implementation: 7f3fac5. The first fixture failure was corrected in the
captured inputs, preserving the save and world validators.

## Retiring objective rule leaves

With mission and operation readings in the worker, the page no longer imports
TypeScript convoy tracking, mission objective evaluation, photographic credit
or rescue rules. Those four implementations and their source stubs are removed.
The retained world type uses the tracking listener's copied interface, checked
by the TypeScript compiler against the unchanged worktree with omission controls.

All existing photo, tracking and rescue behavior assertions remain. Their rule
calls now use the Elm facade, including caller-supplied criterion and sinking
records. The facade keeps the generated mission catalog objects' identity;
Elm selects a rescue's rules, and a generic record lookup returns the matching
catalog object. The original dedicated mission-objective comparison and the
photo/tracking/rescue comparison blocks are retired with their implementations.
Survey and periscope geometry comparisons remain in place.

The harness accepts full criterion records while preserving the old scalar
arities and named rescue inputs used by the frozen oracles. A supplied record
with a missing field is rejected; defaults apply only when a legacy argument
is absent. Controls remove every criterion and sinking field, check the old
arities, and round-trip distinct custom values through the catalog's independently
checked encoder. The focused run passes all 38 tests. Mutation campaign targets
are updated and their complete inventory still validates.

The complete ./test gate passes 828 Node tests and all eight browser checks,
with strict TypeScript and Elm formatting/review clean. Implementation:
4318005. No behavior assertion was removed when its helper moved to the facade.

## Pressure and reconnaissance readings from the worker

Pressure depth tolerance and alarm level, the reconnaissance panel, and its
search-square footprint now arrive beside each worker world. Their page modules
read only that metadata; reconnaissance square selection remains page state.
The pointer reads the supplied footprint and uses it in both the selected area
and its confirmation text. A nonstandard test footprint distinguishes that
wiring from the old literal. Saved patrols and replay digests retain their shape.

The unused TypeScript pressure and reconnaissance engines and their original
comparison cases are retired. Their existing gameplay suites still call Elm,
including pressure leaks and implosion, task requests, radio interruptions,
packets and save validation. Reconnaissance record declarations are preserved
in a type-only module and checked against the unchanged TypeScript worktree
with missing-optional-field controls. Mutation test targets remain validated;
no historical mutation score is asserted for the changed suite.

Before replacement, the old implementation supplied 90 pressure boundary
answers and 252 reconnaissance answers covering all nine phases, clear/storm
weather, seven radio-depth boundaries and two cooldown states. Both worker
transports match them. Minimal page objects prove that the readers need only
the worker answer, and a returned panel cannot mutate the cached answer.
Adapter checks cover create, restore, held action replies and every tick,
including the reconnaissance task starting and a boat rising from just outside
its pressure tolerance to safe depth. The pressure fixture, rather than a
hand-calculated rounding assumption, supplies the worn-hull expectation.

The first full gate caught a patrol-notice fixture that changed depth without
refreshing its new worker reading. It now refreshes just the pressure slice
through Elm before reading the notices; its later aircraft are deliberately
partial UI fixtures, so it does not send those through the whole-world decoder.
All notice expectations remain unchanged. The superseded gate was stopped,
and the corrected full gate passed all 832 Node tests and all eight browser
checks, with strict TypeScript and Elm formatting/review clean. Implementation:
3e4f3ff.

## Objective panel readings from the worker

The mission objective's label, text, progress and advice now come from Elm
beside each worker world. The page keeps only seed parsing and replay setup in
its mission-panel module. The projection uses the canonical mission catalog,
operation conditions, rescue criteria, survey criteria and existing decimal
formatter. A returned page record is a copy, so local display edits cannot
change cached metadata. An inconsistent rescue without its required site or
station conditions produces no objective reading; the page reader rejects it
instead of inventing an instruction.

The unchanged TypeScript supplied 560 distinct panels across all twelve
missions and both patrol lengths. Cases cover search visibility, extraction,
losses and wreck marks, photographic/tracking progress, transit rounding,
renamed/empty/missing targets, rescue assessment/holding/completion and survey
scans, camera availability and findings. Both worker transports match all of
them. Create/restore checks cover every mission, and tick checks follow a
survey through whole-second progress changes with its ROV lost. The first
moving fixture rested on the sloping seabed and slowed below scanning speed;
it was moved higher above the bottom, still within the unchanged scanner range.
Its assertion that scanning continues is preserved.

With that page import removed, the unused TypeScript survey engine and its
source stub are retired. The original survey comparison block is removed with
its implementation; periscope parity remains. All existing survey behavior,
custom-criterion and generated-catalog identity assertions remain, running on
Elm. The facade derives the survey criterion object from the shared catalog.

The first full gate caught a catalog identity bug hidden by source-focused
checks: the facade imported the TypeScript catalog directly, while the built
page imported the emitted JavaScript catalog. Equal records were different
objects. The facade now traverses the same public missions module as the page.
The strict identity assertion is retained; a structural comparison would have
hidden the defect. The corrected full gate verifies the emitted-module path.


## Standing baseline approval

On 2026-11-30 you stated: "I preapprove of all measured baselines."
Measured baselines therefore need no further approval question. Acceptance
still names the exact approvable observation and records this standing approval
as its reason. Keep measurement validity, correctness, leak checks, declared
growth bounds and independent controls as acceptance gates; do not manufacture
measurements or bypass a failed check to initialize a baseline.

The corrected full ./test gate passes 836 Node tests and all eight browser
checks, including the strict catalog identity assertion against emitted modules.
Strict TypeScript, Elm formatting/review and mutation-target validation are
clean. Implementation: 400bf30.

## Bow-tube readings from the worker

Each worker world now carries the port/starboard reload times, or null when
that tube has no round, and the next ready tube. The page reader returns a copy
of that answer. The wire schema restricts the next tube to port, starboard or
null; a deliberately invalid value is rejected. Ammunition and reload rules
are no longer duplicated in TypeScript. The unused TypeScript initialization,
validation and launch-pitch helpers are removed too; no renderer called them.

The unchanged TypeScript supplied 200 readiness cases across zero, one and
multiple rounds, equal and unequal reload times, and times just before, at and
after readiness. Both worker transports match them. Adapter checks cover
create, restore, two held launch replies and every reload tick: the selected
tube changes only when its reply lands, and countdowns advance afterward.
The first launch fixture included a contact side tag rejected by its save
contract; using a normal unidentified bearing fixes the input while preserving
save validation. The five new checks and Elm formatting/review pass.

The original bow-tube/launch-pitch comparison block is retired with its
implementation. Existing firing, reload, legacy-save, trajectory and panel
assertions remain, including the last spare round and malformed saved timers.

The full ./test gate passes 840 Node tests and all eight browser checks, with
strict TypeScript and Elm formatting/review clean. Implementation: bed2005.

## Lamp readings from the worker

The worker now supplies the selected signal source, Morse light, copied
percentage, optical range, hail and coarse pin/bearing association. The page
selects the actual world message by that source, preserving its identity,
and reads the other facts without reconstructing their rules. The unused
TypeScript convoy and signal engines and their dedicated lamp comparison
are retired. Existing gameplay and Morse assertions remain on Elm; the
convoy/world and signal record declarations pass strict equivalence checks
against the unchanged TypeScript, including optional-field omission controls.

Both transports match 472 captured TypeScript snapshots across weather,
light, changing fronts, competing message sources, Morse edges and repeats,
copy masks, pin age, fresh/stale bearings, ambiguous matches and exclusions.
A minimal page fixture deliberately supplies a worker choice different from
the old priority, and adapter checks follow held ticks through light/dark
intervals and copying progress. Partial contact fixtures use the narrow Elm
rule API to prepare their worker facts. Replay pictures never carried lamp
messages, so the renderer preserves their absence explicitly in replay view.

The original SOS test exposed an overspecified harness boundary: a flash
reads text and elapsed time, but its decoder demanded a full positioned
estimate. The core flash signature and harness now declare exactly those two
inputs, with no fabricated defaults. All original timing assertions remain;
missing elapsed time and malformed text are still rejected. Save validation
continues to require the complete saved record.

The deterministic probe counts actual optimized Elm predicates for ship lookup
and contact matching, on separate axes. It guards each instrumentation point,
uses a private compiled instance, verifies complete answers and holds the other axis fixed.
At 32/64/128/256 inputs, both axes count exactly 32/64/128/256 operations, with
five identical samples per size. A second private instance repeats filters N times,
returns the same answers and fails both growth controls. These counts cover
those predicates, not all projection CPU work.

Under your standing preapproval, measured observations
11f5169014dff75648a42abc8d285f1e-lamp_ships and
e83a6de2d48d54efe0ab9efe86c34a1b-lamp_contacts were accepted as epochs
ed9d966f13c39e8f59f19e4c5bc74df0-approve and
5b64db9c2dcd9fe1a8de16aafe0586e0-approve. Fresh seed-31 observations
61e1cbe301999b9fa55f27bac61855a4-lamp_ships and
35217b2a3680cae1152a5af071bdcd21-lamp_contacts pass their declared and
historical bounds. No additional approval question was needed.

The full ./test gate passes 842 Node tests and all eight browser checks, with
strict TypeScript, Elm formatting/review and mutation-target validation clean.
Implementation: 5d897ad.

## Periscope-wash eligibility from the worker

The worker now computes whether water or spray covers the periscope lens.
The page reads that boolean for exposure eligibility and the washed-lens
indicator. Hull motion, lens position and mast geometry remain paired with
Elm; the weather reading is still a remaining TypeScript rule.

The unchanged TypeScript supplied 672 scope-wash answers, with 300 washed and
372 clear. They cover calm/storm conditions, independent wave phases and
poses, raised/lowered orders, intermediate travel, legacy absent travel and
both sides of the lens boundary. Both transports match every captured answer.
Adapter checks follow restore, a held raise order and every travel tick,
including the lens moving from washed to clear. The first moving fixture was
shallower than the stowed lens; its depth was corrected to lie between the
stowed and raised heights, preserving the transition assertions.

The unused TypeScript mast-order and mast-advance functions and their original
comparison cases are retired. Renderer extension/eye-height parity remains,
as do hull/lens geometry and soundings parity. The existing model test now
calls the Elm command and still verifies physical travel, reversal in place,
a mid-travel save, the hidden mast and unchanged fixed masts. Existing storm
behavior assertions also query Elm and retain their original expectations.

The full ./test gate passes 847 Node tests and all eight browser checks, with
strict TypeScript and Elm formatting/review clean. Implementation: dbd8e7d.

## Canonical condition presets

The TypeScript weather/time tables are generated from Sim.Environment for the
briefing choices, replay setup and archived-photo defaults. The Nix build
independently exports the canonical definitions and rejects a stale source
catalog. The checked-in generated source is produced from the Elm exporter;
the build product is retained and consumed in place for comparison.

The data values and order match an independent snapshot of the unchanged
TypeScript. A compiler check also preserves the prior table shapes while
normalizing generated literal types. Exporter controls execute the emitted
typed data and verify arbitrary own keys, including prototype-like names,
and reject a missing canonical definition before emitting any source.

The focused run passes 48 catalog, weather, geometry and photograph checks.
The new exporter builds through Nix; the source matches its retained output
exactly. All declared systems pass flake evaluation. No dependency or compiler
version was changed. The weather-reading engine remains for the next step;
this increment only removes the duplicate preset definitions.

The first full gate caught the new exporter reusing the mission exporter's
port name. Its port is now uniquely named; the collision check is unchanged.
The corrected full ./test passes 850 Node tests and all eight browser checks.
Strict TypeScript and Elm formatting/review are clean. Implementation: 4ec6452.

## Weather readings from the worker

The worker now serializes the environment it already computes once for the
other page readings. The complete codec moves from the qualification harness
into Sim.EnvironmentReadings and is shared by both callers. The page validates
that record, keeps it outside the saved world and returns independent copies,
including both direction vectors. A rejected reply leaves the previous complete
reading intact. The public environment shape is preserved by a strict compiler
check, including an omitted-optional-field negative control.

The TypeScript weather engine and setup helper are retired. Briefing and photo
preset data still come from the canonical generated catalog. Hull motion, wave
geometry, the periscope eye and soundings remain paired with Elm; the 3,000-case
geometry comparison now supplies the same canonical environment to both geometry
implementations. Existing weather behavior assertions run on Elm, including the
original setup/6,000-sky corpora, fog, holidays and exact flash boundaries. Another
204 random setup answers and 289 complete readings were captured from the unchanged
TypeScript reference. Numeric weather answers use a relative tolerance rather
than floating-point bit goldens; enums, booleans, dates and field presence remain
exact. Both worker transports match the captured readings.

Replay pictures have a separate weakly held weather channel because they are
partial render pictures. Capture, interpolation and playback explicitly carry
it across their copies. Continuous readings and direction components interpolate
between recorded snapshots; hours and moon cycles wrap. Categorical readings
hold until the next snapshot. Flashes hold too, so a later strike never appears
before its recorded frame. Wave phase is anchored to the picture's clock, while
legacy pictures without a phase omit both clock fields. The interpolation policy
is exhaustive over the environment type and restricts each policy to a compatible
field type. Playback performs no weather-rule calculation and writes no live save.

Focused checks cover restore, held worker replies, every tick, malformed records,
direction-copy isolation, recorded-picture isolation, replay clock/cycle wrapping,
light/wind blending, flash timing and legacy absent clocks. An initial replay
clock fixture mixed a legacy picture with a phased one; separate phased and
legacy fixtures now retain the intended assertions. Strict page/worker TypeScript
and Elm formatting/review pass. Mutation targets now include the retained sky
behavior and captured readings; the older campaign's moved BoatSensors targets
also point at their current module. No historical mutation kill count is claimed.

The first full gate found one remaining fog test that edited the patrol clock
and then queried the page's cached getter. That rule assertion now queries Elm,
just like the other hand-edited weather fixtures. The paused-observation test
explicitly refreshes the worker reading after editing its clock and still
exercises the page's default geometry path. All original assertions remain.

The corrected full ./test passes 861 Node tests and all eight browser checks.
Strict page/worker TypeScript and Elm formatting/review pass. Implementation:
41a901a. This completes the five worker-reading prerequisites for the next
page-assembly typing step; other page-side rules still remain to move.

## Qualifying custom carrier criteria

Before retiring the TypeScript carrier helpers, a reproduction exposed a gap in
the Elm qualification harness: it ignored the optional fatal-hit count. With a
three-hit criterion and one previous hit, the unchanged TypeScript leaves the
carrier moving after hit two; the harness previously stopped it at the default
two-hit threshold. Existing custom-criterion behavior tests were still calling
TypeScript directly, so they did not qualify this path in Elm.

The canonical carrier rules now provide explicit-criterion functions. Their
existing entry points delegate using the mission catalog's default, preserving
production behavior. The harness passes an explicit integer criterion to hit,
flooding, incidental-damage, doomed/descent and saved-carrier checks. Only an
absent argument uses the mission default; malformed supplied values fail.

Two regression checks failed before the fix. Afterward, all 216 independently
captured TypeScript states match for two-, three- and four-hit criteria across
all six helpers. The focused 15-test carrier/sinking/sonar run also passes,
including existing carrier gameplay and default-helper comparisons. The
TypeScript helper bodies remain until their consumers' tests move to Elm;
this increment qualifies the canonical replacement first.

The full ./test passes 863 Node tests and all eight browser checks, with
strict page/worker TypeScript and Elm formatting/review clean. Implementation:
bcacf00. The previously failing criterion checks now pass without changing
their captured answers or weakening default gameplay assertions.

## Retiring carrier, calendar and warning rule copies

The TypeScript carrier module now contains only renderer dimensions and its
flight-deck outline. Its unused group, hit, flooding, incidental-damage,
doomed/descent and save-check helpers are retired. The existing carrier behavior
tests call the qualified Elm helpers, including custom fatal-hit criteria, with
all assertions retained. The public saved-vessel slice is copied into
carrier-types.ts; strict type equivalence and an omitted-optional-field negative
control preserve its previous contract.

The TypeScript calendar engine is retired too. DAY_SECONDS is re-exported from
the generated Elm catalog, whose exporter rejects a missing, nonfinite or
nonpositive clock period before emitting source. Its value is independently
checked against the former TypeScript constant. The 2,005 sailing-day answers
remain as captured integer results. Calendar tests compare dates and holidays
with the host's independent UTC date API across leap years, Gregorian century
boundaries, negative dates and the original broad date ranges. Moon cycles and
illumination are checked using a frozen reference phase table and a linear
interval scan, independently of the simulation's binary search; this retains
3,010 sampled days and before/after-table cases.

The TypeScript warning module retains its saved shape and display text. Its
unused thresholds, warning-state calculation and saved-state validator are
retired. Display-text parity remains, as do the Elm-backed behavior tests for
bottom-clearance crossings, battery hysteresis, saves and malformed warning
state. Original rule comparisons are retired with the bodies they compared;
renderer-dimension, clock-value, call-text and remaining leaf comparisons stay.

Focused checks pass for the affected behavior, independent oracles, contracts
and export boundary. The regenerated source matches the separately built Nix
catalog in its retained output link. No dependency or compiler version changes.

The complete ./test passes 868 Node tests and all eight browser checks,
including strict TypeScript and Elm formatting/review. Implementation:
811756c. The remaining TypeScript chart and disciplinary calculations stay
paired with Elm until their page readings move.

## Retiring unused recon and report mutations

The TypeScript recon packet application, contact-fix mutation and designation
helpers have no page runtime callers and are retired. The chart projection and
its comparison remain because the page still calls it. The nullable packet
patrol slice is retained explicitly for the saved World contract.

The report/log, civilian-hit and heard-wreck mutation helpers are also retired;
the final disciplinary calculation moves into the worker reading described
below. With their callers gone, the TypeScript debrief engine and its
runtime shim are retired. Saved debrief entries and the report-vessel/listener
slices remain as explicit types. Strict compiler equivalence checks against the
unchanged reference preserve all three shapes, with an omitted-optional-field
negative control. Prior source bytes and hashes were logged before retirement.

The original comparisons for the removed bodies are retired with them. A new
Elm-backed debrief check preserves 24 independently captured answers at the
empty, duplicate-window, exact-four-second, append and 48-entry trim boundaries.
Existing recon packet acceptance/rejection, report assembly, civilian/friendly
fire, saves and gameplay assertions remain. The affected focused run passes
61 checks before the disciplinary cutover; the chart comparison remains in
the final suite.

The first full cleanup gate caught a saved-record test importing the retired
designation helper. That test now calls Elm; an independent inverse using
BigInt decodes each generated label back to its index, including all 3,004
original indices and the largest safe integer. Legacy Sierra-label and saved
record assertions remain, and the corrected eight-test record suite passes.

## Disciplinary findings from the worker

The worker now projects the final disciplinary stamp and explanation into its
separate reading payload. The page validates and copies that nullable record
without inspecting ships or drawing random numbers. The harness and worker
share its codec. Existing civilian-hit and friendly-fire assertions query the
Elm rule directly, while page-wire tests match 120 independently captured
TypeScript answers through both transports, including hits at time zero,
combined infractions, both titles and unremarkable patrols. Held restores,
every tick, malformed replies and copy isolation are covered. Findings stay
outside the saved world. The original finding comparison file retires with
the final TypeScript rule body.

The new finding_ships growth case counts the two actual filter predicates in
the optimized Elm projection, with fixed-size names and incidents at both ends
of the input. Its expected complete finding comes from the unchanged TypeScript
fixture; the disciplinary seed stays at that independently captured value while
the world's setup follows the requested seed. Construction, decoding, record
mapping and string work are outside the count. SIMD is deferred: there is no
measured numeric bottleneck in this record/filter/string projection. Counts are
64/128/256/512 for 32/64/128/256 ships, with five identical samples at each size.
An independent VM control repeats the actual filters quadratically, preserves
the complete captured answer and fails the declared linear bound.

Initial observation cbb611a0249e1ab3804fbb735d6481b2-finding_ships qualified as
approvable and was accepted under the owner's standing preapproval. Its epoch
is 5fa12c20c14edd14836dbad86505c306-approve. The fresh observation
169c8a3263f73140d186f0e9084ef7f3-finding_ships passes declared and historical
bounds. All seven cases pass a fresh run after the build preparation change.

Reading probes now consume a prepared optimized Nix profiling-harness output
through a retained link. The complete local test gate uses that same artifact,
and host measurements run fresh outside the cached derivation. The shared
wrapper reuses Nix's build cache; it does not copy store outputs into source.
The pure JavaScript contact-row case keeps its existing runner. No new dependency
or compiler version is introduced. The changed Elm probe commands preserve
existing cohorts and pass their historical bounds. All declared systems pass
flake evaluation; that is not a claim of native ARM or macOS execution.

The combined full ./test passes 870 Node tests and all eight browser checks,
including strict TypeScript and Elm formatting/review. Implementation:
794aaca. All seven fresh historical growth checks pass. The original cleanup
gate failure was corrected without retaining the retired designation engine
or weakening the saved-record assertions.

## Retiring inactive equipment and mechanics helpers

The page has no callers for the TypeScript equipment initialization, damage,
repair, repair-limit decoding and hit-selection helpers; transmitter defaults
and validation; power-plant energy accounting; or saved random-state, log and
propeller-state calculations. Those bodies and their original comparison blocks
are retired. Existing gameplay assertions already call Elm for damage, repair,
energy, cavitation, logging and seeded patrol behavior and remain unchanged.

Equipment names, ordering, operating fractions and condition-label comparisons
remain, as do transmitter profiles, notices and beam geometry; live power-plant
and throttle comparisons; mechanics angles, distances and capsule geometry; and
seafloor/ROV geometry and status comparisons. The mechanics module now explicitly
marks its remaining geometry as paired with Elm. Its saved log-entry type is
unchanged, and the other retained public types and data stay available.

The affected focused suite passes 63 checks, and strict TypeScript passes.
No worker payload, performance definition, dependency or compiler version changes.

The full ./test passes 868 Node tests and all eight browser checks, with
strict TypeScript and Elm formatting/review clean. Implementation: a00f1da.

## Power-plant readings from the worker

The worker computes generator and battery output, the propulsion record and
diesel routing alongside each snapshot. The harness and worker share the
propulsion codec. The page validates and reads those values, copying returned
propulsion records, and no longer calculates generator/shaft/battery allocation
or assist. The prior plant input shape, propulsion output and routing union are
preserved by strict type equivalence, including a missing-output-field control.

The nominal electric/surface ratings are generated from Elm with the existing
page-preset catalog. Independent former-TypeScript constants and a synthetic
exporter verify their values; an invalid rating fails before source is emitted.
The throttle lever's forward/reverse mapping stays paired as input/display
geometry in throttle.ts. Mode names and their input guard remain page data.

Both transports match 570 captured TypeScript plant answers spanning all diesel
modes, generator/fuel/bank/motor/propeller health thresholds, surface/snorkel/deep
positions, fuel and battery limits, silent running and all eight routing states.
Numeric answers use a small relative tolerance. Restore, a held diesel-routing
order and every tick also match the canonical rules. The reading is outside the
saved World. Missing output fields are rejected without changing the previous
cached reading, and changing a returned output cannot change the next read.

Existing plant rule assertions now call Elm, while nominal-data, mode-guard,
throttle and renderer comparisons remain. UI tests that clone a patrol refresh
its worker reading. The audio fixture adds a partial aircraft record, so it
refreshes only the plant group through the narrow Elm API after changing engine
condition; its original gain/offline assertions are unchanged. Those checks,
the captured-answer suite, strict TypeScript, type-contract controls and Elm
formatting/review pass. No new growth axis is needed for this fixed-size record.

The full ./test passes 874 Node tests and all eight browser checks, with
strict TypeScript and Elm formatting/review clean. The generated source
matches the independently built Nix catalog. Implementation: d2fbfd2.

## ROV status readings from the worker

Worker snapshots now include deployment state, three-dimensional range,
available return speed, closing-speed and pickup eligibility, and warning text.
The TypeScript page reads a copied status record; the rule and return-speed
copies are retired. Elm's existing mode serializer and status encoder serve
both the worker projection and narrow rule harness.

Both worker transports match 600 answers captured from the unchanged
TypeScript at 80f43cf, including 120 vertical-offset cases, all four modes,
propulsion thresholds, signed boat speeds, pickup and link boundaries, and all
six warning categories. Numeric answers use a relative tolerance. Held launch
and recall replies preserve the previous reading until delivery, and each tick
matches the canonical rule. Malformed fields preserve the last valid cache,
returned objects are isolated, and optional-mobility behavior remains tested.
The prior input and output types pass a compiler equality check with an
omission control.

Hull attachment and surfaced geometry retain their TypeScript/Elm comparisons.
Tether painting checks the recorded actor mode, so partial replay pictures do
not need complete patrol readings. Existing ROV recovery assertions now call
the qualified Elm rule. No new growth axis is needed for the fixed-size status.

The full ./test passes 880 Node tests and all eight browser checks, including
strict TypeScript and Elm formatting/review. Implementation: f0f844b.

## Retiring inactive sound, clue and torpedo mutations

The page no longer calls TypeScript sound emission or acoustic advancement,
enemy clue creation/search, or torpedo echo/track updates and save validation.
Those copies and their original comparisons are retired. The remaining audio
propagation and pan geometry, suspicion label and threat-selection comparisons
stay. Threat selection now receives independently generated tracks, including
the exact arrival and eight-second freshness boundaries, without depending on
the retired tracking engine to generate its inputs.

Acoustic patrol, suspicion patrol/watcher and torpedo-watch types remain
explicit contributions to World and Ship. A compiler equality check preserves
their previous parameter shapes, including an optional-clue omission control.
The existing acoustic receipts, invalid-number, sonar-imager, instant-replay and
cold-watch assertions already call Elm and remain intact. The focused suite
passes 74 checks; the full ./test passes 878 Node tests and all eight browser
checks, with strict TypeScript and Elm formatting/review clean. Implementation:
15eebf3.

## Repair alerts from the worker

The worker now computes serious repair eligibility with the canonical power
rules. Its alert reading is separate from the saved patrol's numeric alert
level. The page's red-alert helper reads that boolean; horn synthesis remains
in the audio module. Existing repair-alert behavior assertions now call Elm.

Both worker transports match 988 captured TypeScript boundary answers, 124
active, covering every boat and drone part, condition/repair ceilings, work
allocation, flooding, water and fire, crew availability, drone modes, battery
thresholds, intake depth and generator/battery damage. Restore and per-tick
checks follow an alert clearing as sonar repairs cross 50%. Malformed readings
leave the last valid cache intact, and the original input/output type contract
passes compiler equality with an optional-field omission control.

All 16 focused reading, replay and audio checks pass. The full ./test passes
883 Node tests and all eight browser checks, with strict TypeScript and Elm
formatting/review clean. The predicate visits the fixed equipment set and needs
no growing-input axis. Implementation: 5ea5799.

## Retiring the inactive fleet engine

The unused TypeScript fleet constructor, battle advancement, classification,
save validation and friendly-lead helper are retired. The saved Battle shape
remains explicit; compiler equality checks preserve it and Volley, including
an optional-warning omission control. Volley geometry, live side counts and
affiliation comparisons remain paired with Elm.

The battle tests now run the canonical Elm rules. Their existing behavioral
assertions remain: firing and arrivals, damage at sunk targets, yielding,
outnumbered holds, handler order, sinking and turn-back boundaries. Independent
answers captured from TypeScript at 80f43cf cover 100 layouts and 2,117 selected
event/round transitions, plus 360 classification boundaries. Forty validation
breaker results were invariant across 197 valid TypeScript battle samples and
remain checked across the Elm battle corpus. The fixture compresses to 176,108
bytes and compares numeric values with tolerance, rather than freezing float
bits or complete patrols.

All 22 focused checks and the full ./test pass: 883 Node tests and all eight
browser checks, including strict TypeScript and Elm formatting/review. The
existing fleet mutation lists also run against the committed code: 53
executions reject 51 mutants. The two survivors repeat the same equivalent
flight-length mutation. For valid patrol times, earlier checks already require
launched <= time < arrives, making the additional flight-length comparison
redundant. There are no unknown or unapplied results. Implementation: ad217d5.

## Power-source status and available speed from the worker

The worker now supplies the power-source/routing status line and available
speed, including the silent-running cap. The page's powerStatus getter and
resource line read those answers while preserving resource formatting and
their previous input/output types. Compiler equality checks include an input
omission control. The underlying plant readings remain unchanged.

Both transports preserve 570 TypeScript answers across 19 distinct status
lines. Every case checks the formatted available-speed text as well as its
numeric value, so a difference at a rounding boundary cannot hide inside the
numeric tolerance. Held routing and silent-running orders preserve the prior
reading until delivery; per-tick checks confirm the new values. Malformed
readings preserve the last valid cache, and the new group stays outside World.

The first full run caught two raw zero comparisons in the new Elm projection.
They now use the established Sim.Math.isZero helper; the arithmetic guard is
unchanged. All 26 focused checks pass after that correction. The full ./test
passes 888 Node tests and all eight browser checks, including strict TypeScript
and Elm formatting/review. These fixed-size readings need no growing-input
axis. Implementation: e1f4c4e.

## Camera feed eligibility from the worker

Worker snapshots now supply eligibility for orbit, scope, tower, gun and drone
views. The page's feedActive helper selects a boolean and keeps unknown views
false without inspecting a patrol. The renderer's replay path still bypasses
live feed eligibility, so partial replay pictures do not need complete readings.

Both transports match 93 captured TypeScript combinations covering scope and
surface depth boundaries, periscope/camera condition thresholds, all drone
modes and optional orbit-camera settings. Six narrow canonical checks preserve
non-finite/negative-depth behavior and missing/null health defaults. Existing
equipment, vehicle and control rule assertions now call the same canonical
eligibility rule. The existing surface geometry comparisons remain unchanged.

A held mast order leaves the old eligibility until its reply; per-tick checks
match the canonical rule. Malformed fields retain the previous cache. Pointer
fixtures refresh readings after cloning and configuring their worlds, and the
offline-alignment fixture refreshes only the feed group after changing its mast
flag. All pointer, steering and command-guard assertions remain intact.
Normalized compiler equality preserves the original World input, view argument
and result, with an undefined-view omission control.

Elm formatting/review and strict TypeScript pass. The full ./test passes 894
Node tests and all eight browser checks. The five fixed-size predicates need
no growing-input axis. Implementation: ce819b7.

## Offline station explanations from the worker

The worker now supplies offline headlines, explanations, touch advice and the
fact that a lowered-mast keyboard hint is appropriate. The page selects the
station message, preserves the caller's visibility flag and inserts its current
shortcut label. Unknown station names retain the previous drone-message
fallback. The TypeScript explanation rules and equipment threshold checks are
retired, with their public input/output types preserved by normalized compiler
equality and a missing-touch-hint control.

Both transports preserve 6,648 captured TypeScript answers over 277 worlds,
six station selections and four visibility/key contexts. They include every
launch-refusal case, periscope and camera damage/depth boundaries, lost-drone
text with special characters and rebound shortcut labels. Held repairs retain
the previous explanation until delivery; repairing the periscope past 20%
changes the explanation and restores its keyboard hint. Returned objects are
isolated, malformed fields preserve the cache, and the group is outside World.

The full gate initially caught a device-markup check tied to the removed
TypeScript implementation line. It now verifies the actual worker/page message
output, retaining every keyboard-only, touch-hint and stylesheet assertion.
All 16 affected focused checks pass. The final ./test passes 899 Node tests
and all eight browser checks, including strict TypeScript and Elm
formatting/review. The four fixed-size messages need no growing-input axis.
Implementation: f8505b6.

## Equipment condition readings from the worker

The worker now supplies four device outputs, the pressure-hull caption, all
14 system captions, four ROV part captions and scope/ROV lens condition and
availability. Elm reuses the canonical operating-fraction and condition-label
rules. Static names and keys live in a small data module, shared with the wire
schema without a dependency cycle through the readings cache.

Controls, sonar drawing, transmission notices, boat/ROV panels and optical
capture consume those readings. Visual glass and lens effects still use the
condition value. Optical capture's internal second argument is now a lens
record containing condition and availability; it uses the worker's flag before
probing a renderer. A consumer test deliberately opposes the condition and
flag to catch a reintroduced threshold calculation. The TypeScript scalar
operating-fraction and condition-label implementations are retired.

Both transports preserve 68 independent TypeScript worlds: rotated damage and
repair-ceiling combinations plus individual hull/system/ROV mapping cases.
Held sonar repairs retain the old output and OFFLINE caption until delivery,
then cross the 20% boundary; every tick matches the canonical narrow rules.
Malformed outputs, missing system labels and invalid optic flags preserve the
previous cache. Returned lens records are isolated and equipment readings stay
outside World and saves.

Panel render fixtures retain their intentional missing/non-finite fields and
refresh only the equipment group through canonical narrow rules. Orbit-tool
fixtures now supply those readings too; their existing follow, toggle and
transmission assertions remain unchanged. The first full run caught the three
orbit fixtures without readings; corrected focused checks all pass. Normalized
compiler equality preserves boat/ROV panel inputs and outputs and equipment
data types, with a required-label omission control.

Strict TypeScript, Elm formatting/review and the final ./test pass: 903 Node
tests and all eight browser checks. The projection has fixed 14-system and
four-part inputs, so it introduces no growing-input axis. app.js remains at
884 code lines; this change replaces its calls in place, with its planned
strict TypeScript extraction handling the larger UI split.
Implementation: 2f291a6.

## Detection and torpedo watch readings from the worker

Worker snapshots now supply the suspicion label and selected incoming torpedo
fixes. The page selects the cached label and clones the returned fixes; it no
longer scans ships or filters tracks. ETA wording still formats the caller's
rate and pause context. The label codec retains the original four-value union.
The label reader now takes its patrol rather than separate level/ship inputs;
saved suspicion/watch types and the threat/ETA interfaces remain unchanged.

The canonical label rule accepts a pursuit predicate so typed ship records and
legacy narrow test inputs share it without allocating an intermediate list.
Both transports match 200 captured mixed-world answers. Frozen TypeScript
answers retain all 2,072 original threat-selection cases and 32 finite label
cases; four NaN label checks retain their previous result. Held replies preserve
the old facts until delivery, and every tick agrees with the canonical worker;
a fresh eight-second-old fix expires on the next tick. Malformed fields preserve
the cache and returned fix mutations do not change subsequent reads.

The original TypeScript label and filter comparisons are retired. Existing
instant-replay fixtures refresh readings after direct observation/time edits;
their course, ETA, stale-fix and save-validation assertions remain intact. All
53 core focused checks and 69 additional notice/audio/consumer checks pass.
Normalized compiler equality preserves the pre-increment watch and saved types,
threat inputs/results, ETA inputs/results and finite label results; an omitted
course fails the type control.

Two independent optimized probes count ship and track predicates only while
this projection runs. Each performs 32/64/128/256 visits for those input sizes,
with five identical samples per size. Separate quadratic controls retain the
answers while violating the linear bound. The owner's standing preapproval
accepts observations beb09805af75891e0ffd35bbafe7f442-watch_ships and
c9fa8ebdc18d33879dc5e9e5f0ef90b5-watch_tracks; fresh historical rechecks pass.

Strict TypeScript, Elm formatting/review and the final ./test pass: 911 Node
tests and all eight browser checks.
Implementation: 1edba37.

## Crew alert eligibility from the worker

Worker snapshots supply ordinary and off-duty alert flags. The page selects a
flag without inspecting repairs, ships, projectiles, volleys or aircraft. The
canonical combined query shares one off-duty scan and adds the mission's
standing action-stations flag for the ordinary mode, replacing two scans in
routine patrols with one. Existing scalar distance math stays unchanged;
SIMD work is deferred pending evidence of a numeric bottleneck.

Frozen TypeScript answers preserve both modes for 1,660 trigger/near-miss
inputs and the original selected-mode answers. Both transports preserve 216
independent complete worlds across every mission, including repair, range,
tracking, allegiance, aircraft and projectile cases. Held repair replies keep
the old flags until delivery; every tick matches the canonical narrow query.
Malformed flags retain the previous cache. Crew readings remain outside World.

Inactive local-launch helpers and the unused opponent predicate are retired;
400 independent launch/radius answers and all 81 opponent combinations remain
checked against Elm. The saved ship type now names the retired predicate's
fields explicitly. Normalized compiler equality preserves World, Ship, alert
inputs/results and the still-paired audio period interface, with a missing-
military-field control. Browser clock bands and clip selection continue in the
next reading increment.

Directly edited audio fixtures refresh the crew group through narrow canonical
queries. Their intentionally untyped neutral side and missing aircraft phase
map to equivalent non-friendly/active inputs without changing the fixture or
weakening the production decoder. Existing voice, holiday, snore, range,
goodnight, damage and launch-watch assertions remain intact.

Four independent optimized probes count actual distance checks for projectiles,
volleys, ships and aircraft. Each performs 32/64/128/256 checks, with five
identical samples per size; all four answer-preserving quadratic controls are
rejected. The owner's standing preapproval accepts those valid linear anchors,
and all four fresh historical rechecks pass. The final ./test passes 925 Node
tests and all eight browser checks, including strict TypeScript and Elm
formatting/review. Implementation: 50d8535.

## Audio eligibility and clock bands from the worker

Worker snapshots now supply hush, rest clearance and the crew's clock band.
The hush predicate is shared with the canonical crew-alert rule. Rest clearance
uses five constant-time list-emptiness checks and an exhaustive air-support
state match. The page keeps clip selection and device scheduling, and an
explicit alert override still controls quietForSleep. The period reader takes
its patrol instead of a raw hour; its original finite result union remains.

Both transports preserve 719 captured patrol/clock worlds. Independent answers
also retain 64 hush/rest cases, default and explicit alert overrides, 515 finite
clock inputs and NaN/infinity/signed-zero cases. Held replies preserve the old
clock band, then cross breakfast over multiple simulation ticks; each tick
matches the narrow canonical query. Malformed fields preserve the cache.
Directly edited audio fixtures supply the caller's clock context through the
narrow rules, keeping voice, holiday, sleep and playback assertions intact.

Lazy proxies count actual structural list-node reads in the optimized rest
query, including any traversal. Five reads suffice at sizes 32/64/128/256,
with five identical samples each. A linear-traversal control preserves the
answer but violates the constant-work bound. Standing owner preapproval
accepts f1a59266f69bdf3310f6077cc0e24297-audio_rest, and a fresh historical
recheck passes. The proxy technique does not depend on optimized record-field
names. These checks cover the growing event-list input while the other two
queries have scalar inputs.

Normalized compiler equality preserves sleep/update/distant-sound interfaces,
clip-selection interfaces and the period result union; omitting a valid period
fails its type control. All 57 focused checks pass. The full ./test passes 933
Node tests and all eight browser checks, with strict TypeScript and Elm
formatting/review. Implementation: 0814c3a.
## Sonar transmission captions from the worker

The worker supplies four captions for the current sonar hardware: off,
Scribbler, Painter and both. The page selects a caption using its live imager
toggles, so a click responds immediately while the worker order is in flight.
The TypeScript formatter and its direct hardware eligibility query are retired;
instrument profiles and per-frame beam geometry remain paired.

The frozen corpus contains 54 combinations of six hardware conditions and all
nine profile states, plus the original 18 scalar notice answers, captured from
the unchanged TypeScript at 80f43cf. Both transports preserve the complete
worker captions. Held-repair checks keep the offline caption until a reply,
cross the 20% availability threshold, verify every tick and confirm that stepping
sends the live instrument choices. Fake-cache checks prove the reader selects
worker text without equipment fields and rejects malformed or missing captions.

The internal transmissionNotice input deliberately becomes the world containing
imagers instead of separate transmitters and an online flag. Saved OrbitWorld,
orbit controls, follow buttons and result types remain equal, with a missing
instrument rejected by the type control. Existing orbit/sonar/notice assertions
are retained. Partial render fixtures refresh this one group through canonical
Elm, alongside their existing equipment readings. The projection has four fixed
choices and no growing input axis, so no new complexity baseline is needed.

Focused verification passes 68 tests and both TypeScript checks. The full local
`./test` passes 939 Node tests and all eight browser checks.

## Patrol notice facts from the worker

The worker supplies ordered hazard and damage notices, the rounded detection
percentage, fleet clearance, hail suppression, telegram text, sortie notices and
fresh reports. A single report fold preserves ordering and shares the two
message-suppression checks. Sender lookup and aircraft eligibility each traverse
their own input once. Aircraft phases are matched exhaustively.

The page assembles these facts around its live imager toggle, suspicion and air
support display settings, torpedo ETA clock/rate/pause formatting, course-input
hint and lightning display geometry. Returned notice records are cloned so a
consumer cannot mutate cached worker facts. The patrolNotices input and result
types remain equal to their saved contracts; a missing-id type control fails.

Before implementation changed, the unchanged TypeScript at 80f43cf supplied
491 complete worlds and 2,946 full answers across six view/sound/clock contexts.
Both transports preserve every answer, including notice ordering, optional
critical flags, 18-second report edges, lamp/telegram suppression, aircraft
phases and torpedo warnings. Held replies retain fresh reports until the worker
answer arrives, then expire them at exactly 18 seconds on every patrol tick.
Fake-cache tests select arbitrary worker facts without hazard fields, reject
malformed groups, preserve live display toggles and isolate returned records.
Existing behavior tests refresh only notice facts through canonical Elm; partial
render aircraft and lightning are completed in the decoding copy, preserving
the original fixture and all behavior assertions.

The optimized predicates perform 32/64/128/256 calls at those input sizes, with
five identical samples on independent report, sender-ship and aircraft axes.
Answer-preserving quadratic controls violate every declared linear bound. The
owner's standing preapproval accepts observations
75f76670ae6ba6d2f0f4d77c188f708f-notice_reports,
29657195d9be1b490112b69f20130485-notice_ships and
90c2d2a26ccd0ea8df7ba7df7381a7f9-notice_aircraft. Fresh checks PASS as
aded4030ca0e5cb871f2bfe1c5e19488-notice_reports,
32e4465bb99dda76c45691f183e3945a-notice_ships and
d1d0f3e5f5348913675d22e3d65ddf14-notice_aircraft. These branching list scans
have no demonstrated numeric batching bottleneck; the CORE-MATH assessment
does not justify adding SIMD or a dependency here.

Focused verification passes 77 UI/behavior tests, six growth/control tests and
both TypeScript checks. The full local `./test` passes 950 Node tests and all
eight browser checks.

## Patrol reports and sinking credits from the worker

The worker supplies victory wording, credited sinkings, fleet survivors and the
complete report without the captain's personal line. The page adds that line,
clones returned stamps/stats/debrief entries and stores lifetime credits locally.
The TypeScript outcome formatter and sinking filter are retired. The unused
TypeScript sidesAfloat query is removed too; the existing fleet comparison
retains all 973 original generated answers captured from unchanged TypeScript.

The ship tally computes credits and survivors together. It reuses the canonical
FleetTheater.countAfloat step, also used by sidesAfloat; incidental vessels are
excluded only from survivors, preserving the original credit predicate. The
existing disciplinary finding is computed once and shared with the report.
Partial-summary work runs only for a partial status, and branch-only wording
and debrief assembly stay inside their branches, as required by Elm review.

The independent corpus captures 900 complete worlds, 540 credit combinations,
3,540 full report answers with four captain strings and 15 exact errors from
the unchanged TypeScript at 80f43cf. All twelve missions, eight statuses, loss
causes, power/fleet recall precedence, optional military/damage/side fields and
incidental credits are exercised. Both transports preserve every answer.
Unsupported partial-credit reports carry null details and retain the original
getter error; they do not prevent the worker from loading the world. Held
replies retain the previous report clock across a minute boundary, and each
patrol tick carries its own report. Fake-cache and malformed-group controls
verify the getters and isolate all returned mutable records.

Saved report, victory, credit, persistence and lifetime-record types remain
equal, with missing submarine credits rejected by the type control. Existing
combat, carrier, fleet, report and storage assertions remain. Directly edited
or copied behavior worlds refresh their canonical readings; in particular,
the persistence quota fixture restores metadata after cloning while retaining
all quota-error assertions. The integer medal count uses the project's safe
zero check, so the arithmetic guard remains unchanged.

Optimized tally and debrief-entry calls count N; the photo list makes 2N+1
structural reads at N=32/64/128/256, with five identical samples at each size.
All three answer-preserving quadratic controls violate the linear bound. The
owner's standing preapproval accepts
d4160985f233aae21079a0872c909bce-report_ships,
9c50d07ab36f6be5141b984faf5c75ec-report_debrief and
92ced72afc7e7a6f5433daae8f88ffff-report_photos. Fresh checks on the corrected
source PASS as 4e6d711bb5bad1d6ad7a8e4d461df2fb-report_ships,
3e55a36ff4fb6e5cab80ae0a37d4d6b4-report_debrief and
e362ae37ec0e5c3d8be5e185555c4d69-report_photos. The existing finding gate and
its quadratic control still pass after moving its measurement scope to the
shared resolver, with the same two ship-filter predicates. SIMD is deferred: no
measured numeric batching bottleneck justifies changing these list operations.

Focused verification passes the report/fleet corpus, 45 behavior checks and
34 final persistence/arithmetic/report/growth checks, plus both TypeScript
checks. The full local `./test` passes 961 Node tests and all eight browser
checks.

## Chart selection and contact affiliations from the worker

The worker supplies every observed contact's affiliation and the omniscient
chart's observed-id selection, exact contacts and exact affiliations. The page
chooses its live omniscient setting without waiting for an order. Ordinary
charts retain the original contacts array; observed entries retain their
identities and extra fields. Exact entries and fixes are copied, including the
original own side/depthEstimate properties when their values are undefined.

Snapshot-time maps and a set serve label and chart queries without repeated
array searches. Affiliation deliberately takes a world and contact id/exact
marker now, rather than classifying raw flags. Its original seven-value return
union is preserved and enforced on the wire. The generic chart interface,
ExactContact/Fix/Contact/packet types, retained volley functions and forecast/
sonar signatures match their saved declarations; a missing-velocity control
fails. No lookup reads live ship poses or recomputes classification.

The canonical chart used repeated list membership. With fixed-length ids and
N contacts plus N ships, actual string-key comparisons were
1,584/6,240/24,768/98,688 at N=32/64/128/256. Balanced sets reduce those counts
to 611/1,512/3,629/8,498 with the same output. Independent contact, ship and
joint axes stay below the declared practical doubling bound of 2.8, consistent
with N log N over these sweeps. These are key-comparison counts, not a wall-time
speedup claim or an asymptotic proof. Repeating actual set membership preserves
every answer but violates the bound. Standard-library sets add no dependency;
these string/branch operations have no demonstrated numeric SIMD bottleneck.

The unchanged TypeScript at 80f43cf supplies 189 full worker worlds, the original
108 chart cases, nine falsy/truthy-search cases, all 81 affiliation combinations
and 1,048 original observation-bias answers. Both transports preserve charts and
labels. Exact fixes hold until replies arrive and match every tick. Fake-cache
checks preserve identities, isolate exact records, honor live toggles, reject
invalid or unknown labels and preserve the previous cache after invalid data.
The harness previously treated search:null as present; its explicit JavaScript
truthiness decoder now preserves the captured cases. The strict save decoder
is unchanged. The shared exact-contact encoder is used by production and the
harness, rather than importing test code into the game.

The unused TypeScript observation-bias implementation is retired; its original
inputs and random-number consumption stay in the test, so the retained forecast
and sonar geometry vectors remain unchanged. Existing fleet, contact-table and
behavior assertions remain. Partial table fixtures obtain canonical scalar
labels, and directly edited contact fixtures refresh only the display group.
The header guard still scans the retained geometry; the completed chart query
explicitly requires its re-exported forecast source to remain under that guard.

The owner's standing preapproval accepts observations
77ca45ac85a50739ae8041f95d17e5a5-contact_display_contacts,
89a24a86505a88fa49c4830d94f240ce-contact_display_ships,
6c599df97cab03558157c1345a04a9a6-contact_display_joint and
db95105e6e8c70b732f41dfa816c8158-contact_lookup. Five samples per size are
identical. Contact/ship/joint comparisons are respectively
141/335/785/1,811, 243/598/1,433/3,356 and 611/1,512/3,629/8,498. Validation,
index construction and N label queries read actual metadata records 4N times,
128/256/512/1,024. A quadratic array-search control keeps the labels correct and
is rejected. Fresh checks PASS as
7e0b3074e58eeaae99ec4b63ac5f37a7-contact_display_contacts,
a355a873e9ded68b8886765b8a9cea2b-contact_display_ships,
2f80610b9602adc74e2c0285f6902fdd-contact_display_joint and
2993208d50dcfb7c5138f977cbcca6c6-contact_lookup. Earlier candidates measured
before the finite-label type correction remain diagnostic observations.

Elm review, strict TypeScript, the saved-type proof, captured leaf checks,
behavior/table checks and all eight growth/control checks pass. The full local
`./test` passes 974 Node tests and all eight browser checks.

## View headers, hints and watch readings in strict TypeScript

Commit a66096a extracts the header, station hints, ship clock and watch-strip
wording from app.js into view-readings.ts. The page still supplies its live
station, camera, pause and archive settings; simulation facts continue to come
from worker readers. The existing shared log-time formatter preserves the
watch strip's elapsed time. Unused direct lamp imports leave the entry script.

A private comparison runs the original app.js expressions against the extracted
functions on 23 patrol worlds and 2,760 complete reading records, including
48 visible lamp messages. Station, feed, pause, zoom, sonar instrument, archive
count and chart-follow combinations retain their original output. Altered
header, hint and elapsed-time outputs are rejected. Existing view and mobile
tests now call the pure builders while retaining their Elm structure and page
wiring assertions. Strict TypeScript and the full local gate pass: 974 Node
tests and all eight required browser checks.

## Station tools and mobile readings in strict TypeScript

Commit 8ca2184 moves the periscope, chart, boat-action and gun-tool wording
into station-tools-readings.ts, and the sonar, mobile-vitals, mobile-helm and
ROV display records into extras-readings.ts. Command handlers and their live
guards stay in the page; the builders receive their enabled flags and bound
keys. Worker readers continue to supply equipment, feed, suspicion and ROV
facts. The mobile helm uses a complete heading/depth/speed target map rather
than constructing untyped property names. No dependency or simulation rule
is added.

Private comparisons evaluate the original app.js expressions and require equal
complete records: 8,544 station-tool readings on 89 patrol/equipment worlds,
and 2,736 mobile/sonar/ROV readings on 38 worlds, including all four ROV modes,
14 mode/warning combinations, and nose-pitch alternatives. Existing tests now
invoke the builders, preserving their Elm structure, accessibility, command
guard and key-binding assertions. A test-variable shadowing error was fixed
before the final run. Strict TypeScript, all 974 Node tests and all eight
required browser checks pass. The entry script is down to 851 code lines;
its remaining orchestration still needs extraction and strict typing.

## Typed animation loop and replay pictures

Commit fa3b625 extracts frame scheduling, elapsed-time accumulation, worker-step
coordination, per-tick imager/recorder updates, drawing and the optional test
clock into page-loop.ts. Getters keep page state current across held replies;
the loop owns its clocks. Briefing suspension, patrol-clock resets and replay
exit use explicit loop methods. The entry script is down to 799 code lines.

ReplayRecorder now derives the fields it copies from the actual patrol types.
ReplayPicture describes that output without pretending it is a complete live
world. OceanScene has separate replay/live overloads and distinguishes live
worlds once before accessing gameplay readers. Its shared rendering and flood
bubbles accept either shape. An explicit lightning element type prevents array
intersection inference from dropping the recorded id, height and seed.
FrameInput now accepts the page's existing null observation. No save or replay
payload is padded or changed.

Seventeen focused clock/replay checks pass. The clock test now drives a fake
RAF clock and held replies: only one step runs, held time does not accrue, old
patrol replies cannot announce notices for a replacement, briefing suspension
cancels scheduling, and older frame timestamps never step backward. Five
deliberate mutations each fail an assertion. A private comparison against the
original app.js loop preserves 12 scenarios and 876 trace events, including
optical views, gun actions, sonar, orbit, shock, per-tick callbacks and loss.
Strict TypeScript controls accept replay rendering and reject a picture used
as a live patrol, simulation input, or a record missing lightning fields. The
full local gate passes all 974 Node tests and all eight browser checks.

## Elm-derived browser port bindings

Commit 13d3734 derives the browser-facing TypeScript flags and port records
from Elm declarations: 51 modules and 109 reachable aliases. The generator
supports the project's public record, list, nullable, scalar, unit and opaque
JSON types, resolves imported aliases, and rejects unsupported or unresolved
forms. It handles nested comments and quoted text; an inline-comment token
separation bug has a regression check. No parser dependency is added.

Eleven extracted view builders now declare their output as the corresponding
Elm record. The Nix build refuses stale generated bindings before TypeScript
compilation, then independently inspects the compiled Elm bundle for the same
module initializers, port names and directions. Missing or extra modules,
missing initializers, missing/extra/renamed ports and reversed directions are
rejected by controls. Flags and record fields retain their Elm declarations;
opaque JSON stays unknown rather than widening the rest of the interface.

Twenty-four focused checks pass. The full local gate passes all 981 Node
tests and all eight browser checks, including both new build checks. These
bindings support the remaining strict entry-script and panel orchestration
work; that work is still open.

## Typed panel orchestration

Commit bd818a8 moves updateUI, its extras, ticker updates and keyed-log
coordination into page-panels.ts. The page supplies current values through
getters and keeps its command handlers; the controller sends messages checked
against Elm-derived port types. PagePatrol combines the existing page schema
with the complete patrol, required normalized settings and watch state, while
legacy inputs retain the broader World type. The remaining entry script has
710 code lines and still needs strict typing and further separation.

DOM lookups remain dynamic, including the log Elm renders. Missing elements
fail explicitly; the speed presets require the actual fieldset type. Dataset
assignments explicitly preserve the DOM's string coercion. Helm captions read
the drone mode from the drone, and an absent catalog mission fails before its
fields are read. The log's object-identity keys keep their original values.

A private comparison runs the original functions against the actual new page
wiring on 103 patrol, equipment and ROV worlds, 2,472 contexts and 578,448 port
messages. It compares DOM changes and cache behavior too, including repeated
updates, changed log entries, replaced DOM nodes, a replaced patrol/chart,
station changes, disabled controls and skipped updates. An invalid synthetic
log kind was corrected to reuse a valid event; the decoder was unchanged.

Source ownership checks now read the entry and its delegated controller. Their
179 test cases and 1,061 assertion calls are mechanically retained across the
42 changed test files; moved source expectations follow their new variables
and signatures. Strict TypeScript, all 981 Node tests and all eight required
browser checks pass. Normalized constructor/save callback types and the rest
of the entry remain open work.

### Normalized constructor and save callback types

Commit `6d3123e` makes new and restored browser patrols return `PagePatrol`, including validated photo metadata, photo sequence, difficulty settings and watch warnings. Save callbacks preserve their host's concrete live and decoded types while their default interface remains compatible with its earlier shape. Simulation step inputs still accept the broader world type.

Real compiled Elm checks exercise both transports, nonempty photo restoration, malformed-photo rejection and legacy defaults. An empty storage restore stays inside the adapter's request queue; both held-constructor tests reject a deliberately broken shortcut that responds early. A separate closed type check confirms constructor, restore, slot and concrete callback types, default-interface compatibility and rejected omitted fields. The full local gate passed 985 Node tests and all eight browser checks.

### Checked DOM and station restore boundaries

Commit `43ad539` gives the entry a dynamic, checked DOM lookup for required nodes, specializing dialog, canvas, input and fieldset controls. Missing controls and incorrect element types fail at the boundary; optional lookup remains available for Elm's seed input. Checks compare the specialized controls against the independent HTML/Elm markup and exercise missing, wrong and replaced elements. A closed type check rejects treating a canvas as a dialog or dereferencing an optional input.

Station validation now narrows unknown data to its actual checked shape, and the sonar paper decoder accepts unknown input. This exposed and fixed malformed imports that previously passed string coercion, including arrays used as view or profile names. Regression tests reject the old validators, exercise 72 valid station combinations with all four paper modes/profiles, and retain numeric, camera, duplicate-sheet and recording rejection. All 22 focused checks, 214 page-source checks, 990 Node tests and eight browser checks passed locally. The strict entry itself remains the next increment.

## Strict browser entry and station controllers

Commit `64ad920` moves the final first-party browser entry into `typescript/app.ts`; `src/app.js` is now a development shim. Command tables and effects live in `page-actions.ts`, and 43 Elm views and their subscriptions are mounted in `page-controls.ts`. The entry keeps startup, the briefing, persistence and live host state. It is 514 code lines, down from 711; the two controllers are 168 and 204 code lines. No dependency or simulation fallback was added.

The entry now checks live DOM nodes, normalized patrols, replay pictures, worker startup failures, restored station data, imager modes/profiles, command names and browser callbacks under strict TypeScript. A declaration describes the generated wreck-plate module. Artifact discovery distinguishes declarations from emitted scripts and explicitly requires the generated runtime module. The required invalid-number reporter still runs before the entry's other statements.

Independent original-page comparisons passed through the actual new host wiring: 21,420 command contexts across 30 worlds and 34 command/notice cases, recording 32,901 effects, plus 48 view/subscription contexts with 14,624 effects. Every command executed in a valid context. Both comparisons replace the live patrol; controls that capture stale state, omit patrol-start subscription or omit the ping sound fail. The 23 edited source-test files retain all 87 existing tests and 568 assertion calls. A retained behavior test checks live replacement, command guards, rejected names and sequence acknowledgment. The complete local gate passed 991 Node tests and all eight browser checks.

The subsequent deletion audit identified unused wake-recording, beam-eligibility, recovery-dock, descent-speed and replay-sender exports. Renderer geometry and numerical qualification helpers remain in scope to retain. It also found that a torpedo-follow camera can save a distance below the station importer's minimum; that round-trip defect is the next fix before retiring the unused exports.

## Torpedo-follow station save round trips

Commit `6153c27` fixes station saves made while following a torpedo. The live camera supports an 8 m minimum and selects 18 m when following begins, but the importer previously rejected distances below 37 m. Following a shot through the actual entry functions produced a save the same page could not import. Switching patrols also retained the previous patrol's transient follow target.

Shared orbit limits now govern controls and import validation. A station snapshot stores the normal camera, with a minimum 37 m distance and no transient target focus, while leaving the live follow camera unchanged. Legacy camera snapshots from 8 through 120 m remain importable and normalize to a safe free orbit when applied. Changing patrols clears the transient follow target; resuming the current patrol keeps it. Non-finite and out-of-range camera values remain rejected.

All three retained regressions fail against the original entry and validator. The actual writer, importer application and patrol switch pass with the fix, alongside 32 focused checks, strict TypeScript, 994 Node tests and all eight browser checks. The import interval was corrected to match the camera's supported states; rejection below 8 m and above 120 m remains covered.

## Final unused rule retirement and engine boundary audit

Commit `8f31b1e` removes five exports with no runtime callers: `recordWake`, `scanSector`, `recoveryDock`, `descentSpeed` and the old `replayEvent` sender. Scene and cold-watch fixtures now record wakes through Elm; replay fixtures use the worker-delivery interface. The old wake mutation comparison is retired while trail growth/aging assertions remain on Elm. Renderer crossing and visibility comparisons remain. The beam test keeps 37 independently derived boundary answers and the renderer profile contract. The unused recovery/descent comparisons are retired with their TypeScript functions.

A closed before/after type proof preserves the saved world's keys, assignments in both directions, wake input and sea shapes, and rejects omitted trails and invalid wave types. The runtime-export audit finds no remaining unused simulation rule exports. The deliberately retained exceptions are `tanh`/`cbrt` qualification helpers and the invalid-number test collector. Direct runtime namespace checks reject reintroducing all five retired exports, including an aliased replay sender. Replay records remain a paired protocol contract under the complete source scan, even though replay delivery has no standalone harness namespace. The full local gate passed 994 Node tests and all eight browser checks.

The active patrol engine is now Elm: creation, ticks, actions, restoration and rule-derived page readings. Remaining TypeScript is frontend work: rendering and forecast geometry, audio propagation/mixing, input mappings and settings, storage/photos, and worker protocol/types. Renderer geometry, shared settings and protocol contracts retain their relevant paired checks. These are not a TypeScript patrol engine or fallback.

The page's remaining direct writes are the previously established `Sim.PatrolOrders` interface, not a second state integrator. They represent helm/route/engine/aim orders, transmitter selection, damage-control requests, photo cooldown and archive bookkeeping, and patrol identity. Elm applies those requests and simulates their effects; for example, `Sim.DamageControl` enforces crew and power availability. The adapter still reports writes outside the allowed interface. This preserves the chosen order boundary rather than introducing a new command protocol during the audit.

The blanket dual-change rule for copied simulation rules is retired. Changes to paired frontend geometry and wire contracts must still keep those representations aligned. Numeric domain types and stored-field rules remain next; NaN/signed-zero compatibility helpers stay until those invariants are established. Deterministic transcendental work and the conditional `core_math_wasm` integration remain separately open, and the original golden worktree remains held until the full cutover criteria are met.

## Shared patrol UI

The simulation migration moved the patrol engine, save restoration,
actions, and rule-derived readings into Elm. The browser still has
151 tracked TypeScript files and about 9,500 lines as of the start of
this work. They include Three.js rendering and models, audio, browser
storage and input adapters, as well as UI state and presentation.
The owner asked to move more of the UI into Elm before a future
Roc + Joy rewrite.

The first pass moves the station tabs and their equipment-dependent rendering,
plus the mobile drawer state and toggles, while preserving the controls'
markup and behavior. Browser adapters apply the selected drawer to
the existing page layout and route station choices through the existing
camera, controls, and save behavior. This gives the station and drawer
views typed actions without requiring their display code to manipulate
browser or Three.js objects.

Continue with shared station selection, pause, contact selection and
dialog transitions. Treat save and replay restoration as navigation
inputs so they share the same rules as buttons and keys. Keep rendering,
audio, browser storage, and input adapters at the effect boundary.

## Complete TypeScript retirement

The owner asked to port all TypeScript to Elm on 2026-12-01. The starting
point, `9d29ca1`, has 151 tracked TypeScript files. Both `tsconfig.json`
and `tsconfig.worker.json` feed the shipped Nix build. Consider both
entry points and every imported first-party module part of the port.

Move browser UI state, commands, and presentation to Elm, followed by
page and worker protocols, saves, replay, and input policy. Move renderer
and audio state, geometry, camera behavior, and effect decisions to Elm
as well. Retain narrow JavaScript adapters for browser APIs such as
WebGL, canvas, Web Audio, storage, and the service-worker event
lifecycle. Keep those adapters free of duplicated game decisions.
Generated TypeScript catalogs and port declarations retire with their
consumers. Vendored libraries and authored assets keep their licenses
and remain available to the adapters.

Completion requires zero tracked first-party TypeScript files, a Nix
build without a TypeScript compiler or configuration, and a source
audit of the remaining JavaScript boundary. Preserve the current play
recordings, saved patrols, WebGL views, audio, keyboard and touch
controls, and offline restart. Qualify the final site with the full
suite and browser checks. Each intermediate port should replace a real
caller and delete the TypeScript it supersedes.

The first increment replaces `orbit-tools.ts`, `view-readings.ts`, and
`helm-status.ts`. Elm now computes the orbit button and follow list,
station headings and hints, UTC and elapsed watch clocks, and the
widescreen helm text. Station navigation, headings, and hints share
one Elm station type. Separate browser ports carry raw facts. A
differential run against the site built from `9d29ca1` compared 1,600
cases for each of six presentations and matched all 9,600 results.

During high development the owner expects each completed increment to ship
through the normal site build and Pages release. Verify the production
entry points and the published revision before calling an increment delivered.

The status and ping increment removes `status-readings.ts`. The browser page
passes the current pause key, service counts, fuel and battery figures, the
worker's power and offline readings, and the ping cooldown to their Elm views.
The views choose and format the labels. The original compiled TypeScript
matched 1,600 cases each for pause, resources, service record, offline
message, and ping, for 8,000 exact comparisons. The worker's original
recorded power and offline-message answers remain in the required tests.

The station-tools increment retires `station-tools-readings.ts`. The four
Elm views now choose the periscope and binocular readouts, chart route labels,
gun-sight readout and trigger availability, and the phone's diesel controls.
The page sends current equipment and command facts. The four views matched
6,400 results from the prior compiled TypeScript, including scope and tower
zoom boundaries, route phases, disabled commands, and unavailable equipment.

The station-navigation increment gives Elm the active view and the station
to return to from orbit. The browser applies zoom, focus, and input effects
from ordered replies. Patrol startup, saves, and recon actions wait for the
station reply before acting on it. The previous TypeScript code and the Elm
view agree on 12,000 transitions over 300 sequences, including lost scopes,
disabled ROVs, no WebGL, and restored orbit stations.

The mobile, sonar, and ROV increment retires `extras-readings.ts`
and its development shim. Elm presents the sonar scan and range controls,
the ROV monitor and instruments, and the phone's vitals and helm. It uses
the simulation's existing throttle scale and the shared compass formatter.
The four views matched 6,400 outputs from the preceding compiled TypeScript.

Elm also owns the paused state. Keyboard, status, orbit, visibility, and
save restoration send pause inputs through the same ordered replies used
for navigation. The browser applies the confirmed state to its loop,
audio, inputs, CSS, and save effects. The port matched 4,096 pause
transitions against the preceding TypeScript implementation.

The watch warning and disciplinary-finding TypeScript wrappers are retired.
Elm supplies both readings. Tests retain the recorded warning wording, the
120 captured finding cases, and the report stamp isolation check through the
report adapter used by the page.

The contacts panel now formats contact and torpedo rows in Elm, including
marks, labels, relative bearings, lamp-fix ages, and the last-heard line.
The port matched 1,600 prior compiled readings covering 7,992 contacts and
3,149 torpedo rows. An identified contact in a legacy save can omit its name.
Its row now displays its label alone. The old build appended `undefined`.

The offline service worker now uses a small JavaScript adapter for browser
events and Cache Storage. The Nix build supplies the asset manifest and
no longer needs a second TypeScript compiler pass or worker configuration.
The installed-package checks exercise asset integrity, scoped activation
cleanup, cached requests, and fallback to the original network request.

Elm now formats the recon panel and photo details and orders the gallery
newest first. The three displays matched 4,800 outputs from the previous
compiled TypeScript. Satellite photographs without a recorded coverage
value now display `COVERAGE UNKNOWN`.

Elm now formats the soundings, weather, battery, oxygen, fuel, and footer
readouts. The page supplies observations and remaining equipment capacity.
The four displays matched 7,200 outputs from the previous compiled
TypeScript, including negative-zero clearance text, unknown depth, full
and damaged capacity, and hidden enemy suspicion.

Elm formats elapsed time and entry counts in the captain's log, and formats
the sound toggle's audio status attributes. Stable keys, scroll position,
and Web Audio operations stay in the browser adapter. The log and toggle
matched 3,600 outputs from the previous build, with 20,700 log rows. The
page now reads the Elm worker's suspicion label directly and the TypeScript
suspicion wrapper is retired.

The helm sliders and exact order sheet share Elm limits and order figures.
The browser sends current and requested vehicle values, and carries out
the resulting orders. The views preserve local text while the player types
and keep each slider's pending value until the page acknowledges the order.
All 7,200 outputs matched the prior compiled TypeScript, including surface
and depth bands, reverse orders, throttle detents and wraparound headings.

The mission, operation, hull condition, drone bay, and torpedo displays now
format their readouts in Elm. Those five displays matched 8,000 outputs from
the prior build. The page passes the measured positions, worker equipment and
fire-control facts, and the current control availability. The
`panel-readings.ts` module and its development shim are retired. The canvas
retains its own degree formatter until its drawing instructions move to Elm.

The notice ticker, red beacon and orbit pressure warning now select and
format their alerts in Elm. The ticker preserves worker notice order, UTC
torpedo ETA, and blackout suppression. A comparison against the prior
compiled build matched 2,400 ticker contexts containing 8,752 notices and
3,600 ETA strings. The frozen worker notice answers remain in the full suite.

Elm parses the briefing's seed for launch, copying, and renewal. The
browser handles entropy, clipboard access, and native field validation.
The parser matched 4,108 inputs from the previous compiled TypeScript,
including blank input, Unicode whitespace, and the unsigned 32-bit limit.

Elm validates saved station, chart, camera, and sonar settings before the
browser replaces the live patrol. The browser still decodes individual
sonar papers and applies the validated effects. The validator matched
1,130 accepted and 1,470 rejected cases from the preceding build.
A malformed camera previously replaced and autosaved the patrol before
the error. The regression now checks that the active patrol, camera,
and autosave stay intact.

Elm validates transfer-file versions, patrol labels and images, backup
setup, and slot numbers before the browser prepares a restore. The import
preserves the accepted return values and validation order across 2,600
documents. It also rejects two malformed backup settings that the prior
build coerced from arrays into weather or time-of-day names.

The page now consumes the Elm worker's torpedo warnings directly and drops
the TypeScript watch wrapper. The notice adapter passes a copy of the
incoming torpedo ID and ETA, preserving isolation from the worker cache.
An import for a briefing that has since closed cannot replace its next
message, even if file reading fails late.

Elm selects TorpedoCam's follow target from the same launch order shown on
its buttons. The page applies the choice only to the camera and patrol
that requested it. The ticker also preserves legacy clock values beyond
signed 32-bit milliseconds. The previous Elm build displayed 22:57 for a
saved clock whose torpedo ETA was 16:00.

The Elm worker validates saved patrol photo archives before adopting the
patrol. Whole-game imports use the same image decoder for the backup's
separate photo library. IDs, duplicate detection, count and byte limits,
legacy defaults, and opaque image metadata matched the previous compiled
TypeScript across 3,212 cases for each archive. A raw command carrying an
invalid archive was accepted by the previous Elm worker. Both current
transports refuse it and keep the patrol that was already active. The
TypeScript page-fields module and development shim are retired.

The Elm worker also chooses which photographs to load from browser storage
at startup, assigns their restored IDs, and trims the library to the existing
byte budget. The browser maintains original exposure metadata and converts
legacy captions using the storage format's JavaScript string rules. The new
path matched 2,612 prior library restores. The browser check photographs a
scene, reloads, continues the patrol, and checks the same image and caption.

Elm validates new scope, ROV, and satellite exposures and assigns the next
archive ID and the number of older images to remove. The browser freezes
canvas pixels at the shutter, applies the archive decision in capture order,
and waits for earlier captures before saving, exporting, or switching patrols.
Existing image strings stay on the page during insertion. The insertion
results and the saved records match 2,818 cases from the preceding build.

Elm tracks the followed torpedo and keeps the camera on its last position
for four patrol seconds after it disappears. All 3,600 tracking and hold
results matched the preceding TypeScript. The animation loop samples only
changed patrol times or targets and discards superseded camera replies. The
browser's underwater hull pixel checks now take their camera focus from the
live Elm port. The TypeScript `torpedo-cam.ts` module and shim are retired.

Elm counts stored captain outcomes and formats service stars in the briefing
and patrol report. The browser reads eligible outcomes in storage order and
handles Unicode name normalization. The first recorded spelling remains in
the roster, and a partial success counts half toward the next star. The new
fold and views matched 1,200 sets of tallies, 2,400 briefing displays and
2,400 patrol captions from the previous build.

Elm formats the briefing's current patrol, determines whether Continue is
available, and recovers the original time, weather and seed for Use this
setup. The browser uses the active patrol's saved difficulty and handles
clipboard access. The new view and commands matched 3,901 displays and
3,900 recovered setups, including unknown mission IDs and unsigned seeds.

The mission panel and early-extraction question use the Elm mission catalog
directly. Browser adapters read objective facts already returned by the
worker. The `mission-panel.ts` and `missions.ts` adapters and their development
shims are retired. The checks cover all twelve catalog names, categories,
short objectives, and the existing extraction and returns-home behavior.

The browser and scenario tools consume pressure, operation, early-extraction,
and torpedo-tube readings through the existing Elm worker adapter. The four
former TypeScript entry points and their shims are retired. Shared adapters
still return independent copies of readings that callers can modify.

Elm rebuilds keyboard bindings from saved preferences, validates backup
shortcuts, and resolves remapping requests. The browser handles native key
events immediately using its latest binding tables, and applies remapping
replies in key order. The first accepted key wins, and a reset discards
any older reply. All 1,801 prior layouts, remaps, and backup verdicts
matched, including the fallback when every spare key is occupied.

Elm also validates browser storage entries in whole-game backups. That
includes service records, radio history, difficulty ranges, and the names
and outcomes of past captains. The browser supplies Unicode-normalized
names and restores autosaves through the usual worker. All 3,532 backup
verdicts and autosave validation sequences matched the previous build.

Elm owns the briefing's difficulty settings. The briefing and simulation now
share the same defaults and slider ranges. Begin Mission carries the chosen
settings with its order. The decoder matched 390 recorded readings, and the
browser check follows saved preferences, dependent switches, the new patrol
save, and Use this setup. The `difficulty.ts` module and shim are retired.

The toast view checks its duration override in Elm. The browser passes the
query parameter as written. The unchanged 4.5-second default, bounds,
and stale timer behavior are verified with a fake clock and through the
browser. The `timing-settings.ts` module and shim are retired.

Save slots and transfers get their mission names and captions from Elm.
All 3,745 recorded label comparisons matched across the twelve missions,
including wide elapsed clocks and unsigned seeds. The browser checks the
label in a downloaded save and verifies the existing import prompts.

The briefing reads its time and weather choices from the Elm environment
catalog. The browser check chooses dusk and rain with weather fronts off,
verifies those starting conditions in the save, and restores them with Use
this setup.

Elm chooses autosave feedback, carries service record and backup checks, and
draws the pressure-hull loss panel. The browser checks quota errors and later
saves, restored service records, and loss while visiting different stations.
The report and patrol calendar now read existing Elm values directly.

The Elm worker now supplies the hull and ROV soundings from the same geometry
as the watch warning. All 1,024 previous readings matched, including older
chart seeds and pitched hulls. Five trials of the packaged worker advanced
240 frames at each of 1× and 20× on one and twelve CPUs. The new readings
preserved the patrol digests and sounding checksums. Mean round-trip frame
times were 4.5–6.3% lower in the four measured cases.

Elm interprets typed throttle and dragged stop detents, formats the helm
status, and identifies the contacts eligible for the deck-gun list. A pending
order sheet reply checks the current axis and vehicle before applying its
value. Chromium verifies that typing 2% keeps the slow throttle order and
dragging near zero engages the stop detent. The old TypeScript throttle,
equipment, and systems adapters are removed.

The chart and reconnaissance controls share the worker's phase classification.
Preparing a later square leaves the active task on the chart. The previous
252 recon readings matched, and the browser exercised the current task and
placement flow. Local source and package verification reached 118 tracked
TypeScript files at `2e9db52` with 1,044 Node tests and eight Chromium checks.

The browser's submarine model, carrier deck, weather, crew clips, equipment
labels, and recording order fields now use data generated from Elm. Elm
selects the installation help and hardware-key hints, while the browser
invokes the installed platform's prompt during the player's click.

The contact worker computes the same position estimates and uncertainty
ellipses for the chart, contact panel, and sonar. It also supplies the signal
lamp, vehicle readings, and diesel routing captions. The migration preserved
the prior 3,018 contact estimates and 3,004 sonar readings. Four fixed-work
runs of the packaged worker produced the same patrol digests, work counts
and contact checksums. Mean wall time rose 1.7% to 8.5% per frame across
1× and 20× on one and twelve CPUs. Commit `3d5b22b` passed 1,048 Node tests
and eight Chromium checks and leaves 102 tracked TypeScript files.

The live scene and instant replay now use Elm for sinking hull angles, wreck
visibility, ROV pitch and tether geometry. The Nix build links the renderer
to a pure function from the pinned optimized Elm compiler. It checks the
compiled wrapper at build time. WebGL drawing and photography can consume
the answer during the current frame. The generated module participates in
the same offline integrity check as every other installed asset.

The archived answers include 1,248 hull poses, 6,060 wreck visibility
cases, and 1,672 ROV results. Chromium produced identical model angles and
matching hashes at five sampled frames across the orbit and replay workload. The
software-rendered timings were too variable for a frame-time comparison.
A separate fixed-work measure of eight ships and one ROV put the compiled
geometry at 24–25 microseconds per frame, compared with 0.6–0.7 microseconds
for the previous TypeScript. Commit `23f272d` passed 1,048 Node tests and
eight Chromium checks and leaves 100 tracked TypeScript files.

The worker and renderer share the wake crossing and fleet volley geometry.
Elm selects the active rounds and computes their poses. The wake sample uses
the same encoder for saved history and the renderer's current crossing.
Commit `b464558` preserves 4,035 crossing readings, 3,285 volley poses,
and 400 ordered selections. It passed 1,049 Node tests and eight Chromium
checks and leaves 98 tracked TypeScript files. In a geometry workload of
one crossing and six volleys, a frame took 65–68 microseconds after the
port and 13–15 microseconds before it.

The instant replay camera, event captions, weather interpolation, and
near-miss detection now run in Elm. The preceding renderer's 2,240 camera
views and 1,500 weather answers match exactly. A further 5,000 frames
recorded the same 709 close passes. Commit `4315f21` passed 1,050 Node
tests and eight Chromium checks. Commit `cd44eb0` passed 1,052 Node tests
and eight Chromium checks and leaves 97 tracked TypeScript files.

Elm schedules replay events, selects and interpolates playback frames, and
handles camera gestures. The compiled playback matched 16,200 schedule
steps, 2,450 pictures, and 3,420 gesture states from the previous renderer.
Commit `be0ce45` passed 1,054 Node tests and eight Chromium checks and
leaves 96 tracked TypeScript files.
On a fixed workload of 5,600 pictures and 58,816 actor blends per sample,
packaged picture construction in Node averaged 118–121 microseconds per
picture after the port and 38–40 before it. All 1,400 distinct pictures
matched, and the work check rejected a shortened sample.

The live chart, camera, and compass share their geometry with the station
save codec in Elm. The port preserves the previous results across 1,600
sets of chart projections, camera angles, and compass positions. The browser
adapter captures pointers and applies the resulting positions. Commit
`a1ea5a0` passed 1,055 Node tests and eight Chromium checks and leaves 94
tracked TypeScript files.

Elm also interprets helm keys, scope alignment, ROV drag, and direct orders.
The browser supplies live input and applies the returned changes to its
patrol mirror. The previous implementation matched all 1,728 tested input
sequences, including held keys, disabled controls, and power loss.
Commit `3e3d7f6` passed 1,056 Node tests and eight Chromium checks and
leaves 93 tracked TypeScript files.

Elm orders the sounds, notices, extraction prompts and time-rate changes
after each worker step. The live page adapter matched all 2,048 traces of
the previous behavior. Station touch gestures matched the previous
classification and coordinates in 10,240 samples, including exact pinch
factors. Scroll factors now use the shared Elm exponential and were
within one floating-point step of the old result in 4,253 comparisons.

Elm dispatches keyboard controls for stations, replay, orbit, and the
pilot. It also derives the ordered set of actions held by multiple input
sources. The actual adapters matched 38,400 events in 3,200 scenarios.

Elm chooses which patrol to resume and which autosave and service-record
writes to request. It also cleans captain names, creates stable patrol IDs
and chooses their recorded outcomes. The browser performs NFC
normalization, serializes the chosen records, and handles storage and
quota errors. The port matched 2,400 storage traces and 4,800 captain
and outcome cases from the previous build.

The mutation runner now builds the same compiler inputs and site modules
used by the full gate. A clean build passed the selected storage test,
and a deliberately reversed resume preference failed its assertion.
An independent fixture checks how the runner accounts for an empty
selection and a test module that fails to load.

Elm gives patrol and backup files the same format limits used by the
import validator. It checks restored patrol eligibility, duplicate
slots and sonar sheets, and the saved slot revision before an overwrite.
The adapters keep the file and IndexedDB operations in their existing
order. The prior implementation matched 1,321 transfer traces, and
the slot tests exercise stale and malformed revisions before any write.

Elm also fills the six briefing rows, chooses import and export commands,
and composes transfer questions and notices. The browser tracks the pending
file and applies the ordered storage, focus, and reload effects. The new
adapter matched 480 old briefing, slot and import sequences.

Elm decides the station effect of pointer clicks, drags, pinches and wheel
movement. The same range list drives the sonar and its save validation.
The browser retains captured pointers, applies the effects and evaluates
the native exponential for wheel input. This preserves the exact values
at sonar detents, where changing the exponential changes the number of
steps. The port matched 672 previous interaction traces exactly.

The profiling and fixture tools load the compiled browser modules and
the pinned Elm harnesses from the same Nix build phase as the game.
This keeps their normal invocations working as runtime TypeScript files
are removed.

The briefing, DOM lookups, initial script-error recovery and service
worker update entry points now use JavaScript browser adapters. The
initial failure handler still runs as the first classic script so it
can recover when an Elm or browser module fails to load.

Sonar fractures, echo brightness and lens filters come from Elm. The
Canvas adapter scales and strokes the resulting fracture paths. Invalid
number reports still originate in the Elm simulation and the host chooses
whether to log or throw them with a stack.

Elm lays out the sonar plot and builds the hydrophone trace as one
batch per canvas. The linker passes the native exponential into that
batch to preserve the previous peak strength. Elm also assembles the
ticker's context and facts from the current station and worker readings.

The browser mirror and replay listener use native reference identity.
The mirror escapes strings that begin with the number tag so a saved
string can never be mistaken for a signed zero or a nonfinite number.

Elm builds the five surface hull meshes and describes the inspection rover.
Three.js owns the mutable buffers and materials. Frozen earlier mesh
buffers and rover descriptors guard their geometry and appearance.

The water shader reads the same wave components as the Elm simulation.
Elm calculates camera light attenuation and both the reel attachment and
the live or replay cable curve. The tether keeps the native scalar
exponential and hypotenuse used by the renderer.

The renderer links to the simulation's wave and hull-axis calculations.
Its surface height sampler and seeded draws use scalar calls so particle
and wake loops avoid decoder setup. Reference formulas in the tests check
both the renderer and the worker.

The renderer now shares compass and distance calculations, checked hull
contacts and periscope travel with the Elm simulation. The native scene
sets the resulting mast height and visibility.

The chart, sonar and seabed mesh sample the simulation's terrain in Elm.
The browser caches eight opaque chart contexts by seed, and the retained
reference checks the prior survey shelf, shoreline, rocks and floor triangles.

Elm selects the visible chart tiles, samples their terrain grids and shades
the contour pixels. The Canvas adapter retains its image cache and writes
the packed pixels to native buffers. Recorded pixels, placement and cache
eviction checked against the previous packaged chart.

Elm selects the frame's observation, firing request, shock offsets and
refresh times. It also decides when to play the loss cue and reveal the
result. The browser owns animation requests and worker reply ordering.

Elm decides the engine, silent running, repair and route orders and
produces their ordered log and notice effects. The optics, sonar,
reconnaissance and selected-contact actions also use Elm decisions.
The live adapters matched 480 boat-action and 448 station-action traces.

Elm also selects the sonar transmitter profile, prepares the deck gun
view's target reading and decides when to archive a recon plate. The
browser adapter supplies the clock, draws evidence and commits completed
image writes.

The station controls use Elm to interpret sonar and chart tools, check
which helm order sheet is active, and apply the telegraph's quiet setting.
The two footers and saved settings share the same time compression rates.

Elm prepares the panel's blackout, lens and damage presentation,
available power caption and the visible target selection. The browser
applies the styles and sends the live panel readings.

The patrol launch chart, repeat seed wraparound, briefing exit and
broken periscope recovery read a decision from Elm. The browser still
loads the patrol, provides entropy and applies native focus and dialog
effects.

The browser entry point is JavaScript. Its worker bootstrap, responsive
layout and replay overlay use the browser APIs. Elm provides the replay
wheel scale while pointer capture stays with the overlay.

Elm chooses the mix for the listener's view and schedules the impulse's
noise, pitch and gain envelope. The browser applies those ordered events
to Web Audio, preserving its native exponential for the weather mix.

The browser reads the patrol's acoustic propagation, pan and loudness
calculations. Elm also prepares the continuous ship and aircraft voice
parameters. Frozen outputs from the former browser implementation guard
the shared calculations and the new voice readings.

Elm supplies control tone timing, impulse duration, the alert decision
and the environmental and propulsion levels. The Web Audio adapter
owns node lifetime, playback and event delivery.

Elm provides the alarm horn's sweep and the radio's track selection,
MP3 frame range and playback fades. The audio adapters handle fetch,
decode, cancellation and scheduling.

The crew's routine, chatter, damage reports and breathing sample now use
Elm. The browser owns decoded clips and applies cues in order, including
when a cue depends on a previous clip actually starting.

Elm prepares the periscope and gun reticles, scopes the nearest named
contact, and lays out the sonar dial and chart grid. The Canvas adapter
applies the paths, colors and labels in their original order.

Elm supplies the fish school's indexed mesh and the whale's spine
interpolation and swimming rotations. Three.js owns the live geometry
and joint transforms.

Elm advances flood bubbles and their leak emitters. The scene supplies
the water-surface sample and applies particle positions and sizes to
the existing native buffers.

Elm emits stern spray on the patrol clock and advances its world-space
droplets. The scene supplies the water sample and writes the positions,
opacity, and sizes to the native buffers.

Elm lays out the wake's foam crests from the saved trail and live bow
crossing. The renderer receives their positions, opacity, and triangle
indices in the existing typed buffers.

Elm supplies fixed blast particles and samples cloud and flash
parameters by event age. Three.js owns the shader, buffer, and light
objects used in the live scene and in replay.

Elm lays out the Scribbler's compressed range bands and computes the
wreck echoes and shadows. The typed buffers hold the baked hull heights
and the accumulating line of acoustic returns.

Elm samples sonar returns from the chart and nearby objects, advances
the write heads, validates restored paper, and lays out the display.
The page stores the raster and archived rows in native typed buffers.

Elm validates frozen photo subjects, plans the camera, lighting and
cloud apertures, and computes the film exposure. Canvas and WebGL provide
pixel buffers and encode the archive image.

Elm prepares the cloud texture, rain geometry, lightning paths and
atmospheric updates. Each scene receives its own typed cloud pixels
from the shared baked texture.

The renderer reads its scope position, soundings and charge altitude
from the same Elm geometry as the worker. The page's environment and
combat adapters deliver those values and the worker's contact bearings.

Elm defines the recording's exact-number tags, digest and sampling
schedule. The recorder escapes literal tagged text and records failures
that occur before a call returns a promise. Historical numeric tags
and unambiguous recording bytes retain their original meaning.

The gallery metadata and exact-chart labels come from Elm. The page
still binds the worker's observations to the renderer's existing
objects and writes photographic bytes in sequence. An exposure must
encode successfully before the write advances its archive sequence.

Elm supplies indexed screw and control-surface meshes, the screw angle
for the frame, and the survey pose and hull deformation for wreck models.
The renderer constructs the corresponding Three.js objects.

Elm defines the submarine hull and screw, the wreck deformation and pose,
and the rigid parts of the surface ships, carrier and period aircraft.
Three.js creates meshes, normals, and materials and applies those poses.

Elm defines the shark and humpback profiles, body rings, fins, and
markings. The renderer creates its own buffers, materials and skeleton.

Elm places the reef and advances the fish schools, swimmers, and rescue
crews. The renderer applies their transforms and holds the fish tracks
in a typed buffer. The motion uses the same chart and hull as the patrol.

Elm supplies the visible combat poses, torpedo trails, gunfire tracers,
and impact effects. The renderer applies those values to its live objects
and writes the existing particle buffers.

Elm plans the main scene camera, waterline lighting, seabed colors,
particle locations, ship visibility and hull fittings. The renderer
applies those values to its Three.js objects and buffers.

Elm validates the patrol and worker readings against their boundary
contracts. Tests still collect the optional fields, alternatives and
words demonstrated by live worker replies.

Elm reconciles changed and queued orders against the worker’s last
reply. The browser owns transport, reply delivery, and the live mirrors.
The transport clears a failed send and preserves literal number tags.

The browser modules now live directly in `src/`. The build generates the
Elm bundles and verifies their port names, directions and payload contracts.
Node and Chromium exercise the same browser modules that ship, including
the worker transport, offline cache, historical saves and recorded patrols.

### Tracked staging snapshot

The repository contains a tracked `dist/` site last changed in `05bd4f2`.
The OpenAI Sites manifest points to that directory. The active Sites version
was published on November 19 from `09545dc`, with the old simulation and
briefing. The Nix preview and Pages workflow build the current source into
a verified artifact. The owner was asked whether to keep Sites in sync,
use GitHub Pages alone, or retain Sites as an archive. On December 2, the
owner chose GitHub Pages and requested deleting the separate Sites
publication. The Sites copy is owner-only and deletion awaits access to
the Sites sidebar. Retain the tracked snapshot while removal is pending.

The last Sites deployment's simulation generated 54 test saves across its
six missions. The previous Elm worker accepted 36 and refused all 18
startup autosaves. An old startup save omitted the shock field until its
first tick. Version-one restore now supplies zero when the field is absent
at time zero. All 54 test saves now restore with their original mission,
clock, and seed. The decoder refuses malformed shock and still requires it
after time zero.
