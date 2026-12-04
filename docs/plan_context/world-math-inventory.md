# Quiet Depths trig and transcendental math inventory

For the packaged trig migration, timing results, and determinism boundaries,
see the [current trig port catalog](trig-port-catalog.md).

This covers authored game code in Elm, JavaScript and GLSL as of December 2,
2026. It includes square roots, norms and powers because they share the same
numeric boundary. The call-site index groups direct calls, operator uses and
callback references by their enclosing function. The combination tables give
the operand order, units and output shape where work can sensibly share a
program. Test harnesses, benchmarks, vendored Three.js internals and browser
implementations of APIs such as Canvas are outside the inventory.

## CPU operation signatures

Elm `Float`, JavaScript `Number` at the CPU boundary, and Worth `f64` are
binary64. A degree value is converted explicitly before trigonometry, and an
inverse trig result is a radian value until the caller converts it. Coordinate
and speed units vary by calculation. East and north positions, and depth
positive down, are the usual world coordinates in meters. Speeds passed to
motion integration are in meters per second after any knot conversion. Some
model, camera and UI angles use their own coordinate conventions.

| Operation | Arguments → result | Use and numeric constraints |
| --- | --- | --- |
| `sin`, `cos` | `f64` radians → dimensionless `f64`, normally in `[-1,1]` | Motion, rotations, waves, chart markers, model geometry and effects. The checked Elm versions return `Finite.Unit`. |
| `sincos` | `f64` radians → two dimensionless `f64`s, sine then cosine in the emitted result | Compiled horizontal motion uses one heading for both. In Worth's stack the cosine sits below the sine, so `f. f.` emits sine first. |
| `tan` | `f64` radians → dimensionless `f64` | Periscope reticle projection and orbit field of view use finite angles away from singularities. The historical native-math fingerprint also probes it. |
| `asin` | dimensionless `f64` in `[-1,1]` → `f64` radians in `[-π/2,π/2]` | Checked angular radius, camera limits and model orientation. The checked Elm version consumes `Finite.Unit` and returns `Finite.Finite`. |
| `acos` | dimensionless `f64` in `[-1,1]` → `f64` radians in `[0,π]` | The authored CPU use is the historical native replay fingerprint, which calls it with `cos(x)`. The current binding also makes the operation available generally. |
| `atan` | dimensionless `f64` ratio → `f64` radians | Surface pitch and roll from slopes, orbit field of view and propeller mesh pitch. |
| `atan2` | `(f64 y, f64 x)` of the same units → signed `f64` radians | Typical compass convention is `atan2(east,north)`, then degrees and wrap. Pitch/elevation instead uses vertical displacement first and horizontal range second. Other coordinate systems are listed below. The worker treats an uncertified finite-input result as a failed command. |
| `hypot2`, `hypot3`, JavaScript `hypot` | Two or three same-unit `f64` components → nonnegative same-unit `f64` | Lengths in meters or pixels, speeds in m/s, and uncertainty in meters. The current CoreMath three-component path is exactly `hypot(hypot(x,y),z)`, in that order. Checked geometry can take and return `Finite.Pending`. |
| `sqrt` | nonnegative `f64` → nonnegative `f64` | Squared lengths become lengths. Unitless roots cover sampling, visibility and mesh shapes. Checked code consumes `Finite.NonNegative` and returns `Finite.Finite`. Binary64 signed-zero behavior is part of the underlying operation. |
| `cbrt` | signed `f64` → signed `f64` | Combines cubed propulsion speeds and returns speed in knots. Also used by the native replay fingerprint and the scalar bridge. |
| `exp`, `expm1` | dimensionless `f64` → dimensionless `f64` | Decay, attenuation, zoom and probability. Keep `expm1(x)` for small increments near zero. It has a different rounding contract from `exp(x)-1`. |
| `tanh` | dimensionless `f64` → dimensionless `f64` in `[-1,1]` | Bounded response from scaled boat speed. |
| `log`, Elm `logBase`, `log2`, `log10` | positive `f64` value and, for `logBase`, positive `f64` base other than 1 → dimensionless `f64` | Station zoom uses `logBase e factor`, compiled as `log(factor)/log(e)`. Chart scale uses `log2(scale)` before half-step quantization. `log10` appears in the native replay fingerprint. There is no direct logarithm in the simulation rules. |
| `pow`, Elm `^`, JavaScript `**` | `(f64 base, f64 exponent)` → `f64` | Many literal squares and cubes, plus fractional falloffs, curves and difficulty scaling. A few formatting and array/grid expressions have integer inputs or outputs at the source level and still use JS numbers. Where a negative base is possible, a real result requires an integral exponent. The JS binding handles the ECMAScript rules for a NaN exponent and `abs(base) == 1` with an infinite exponent. |

The selected CoreMath package presently binds `acos`, `asin`, `atan`,
`atan2`, `cbrt`, `cos`, `exp`, `expm1`, `hypot`, `log`, `log2`, `log10`,
`pow`, `sin`, `sincos`, `tan` and `tanh`, plus the built-in binary64 square
root. The historical fingerprint uses native `Math` deliberately to identify
old recording behavior. Its `acos` and `log10` calls do not by themselves
require those exports in a world-only bundle. The current shared binding
requires its entire declared selection at startup. [Kernel binding](../../src/core-math-runtime.js)

## World computations grouped by data flow

| Calculation | Calls done together | Inputs → outputs |
| --- | --- | --- |
| Horizontal movement and position extrapolation | Heading-to-radians, `sincos`, speed and time scaling, then two sums. Contact extrapolation is two velocity-by-age products and sums. | `(x m,y m,heading deg,speed m/s,dt s)` → `(x m,y m)` for the boat, ships, ROV and aircraft. `(x m,y m,vEast m/s,vNorth m/s,age s)` → `(x m,y m)` for contacts. Both are already compiled Worth programs. [Movement and contact programs](../../src/core-math-runtime.js) |
| Range, separation and bearings | Coordinate differences followed by `hypot2` or nested `hypot3`. Compass bearing uses `atan2(east,north)`, radians-to-degrees and signed remainder. Contact fixes and suspicion cues often need both range and bearing. | Two XY or XYZ positions → range in meters. A planar displacement in meters → bearing in degrees. [Mechanics](../../elm/Sim/Mechanics.elm) · [Track estimates](../../elm/Sim/TrackEstimates.elm) · [Suspicion](../../elm/Sim/Suspicion.elm) |
| Contacts and sonar geometry | Contact speed from `hypot2(vx,vy)`, then two `hypot3` norms for the uncertainty ellipse. Heading uses `atan2` when moving. Sonar sector checks pair a 3D range with the two heading projections. Signal-lamp association pairs range with guarded `asin(radius/range)` and `atan2`. | Fix position in meters, velocity in m/s, age in seconds and uncertainty terms → position, ellipse axes in meters and bearing in degrees. Projecting a sector yields along/across coordinates in meters. [Contact readings](../../elm/Sim/ContactReadings.elm) · [Sonar transmitters](../../elm/Sim/SonarTransmitters.elm) · [Lamp bearing geometry](../../elm/Sim/LampBearingGeometry.elm) |
| Hull, capsule, wake and local-body transforms | Same-angle `sin`/`cos` for heading, pitch and roll, sometimes all three pairs in one transform. Contact paths then use `hypot2`, `hypot3`, and checked roots. Hull meeting computes a relative velocity vector from two separate headings. | World/body pose in meters, heading in degrees, pitch/roll in radians and velocity in m/s or knots at the caller boundary → transformed points, gaps or velocity magnitudes. [Surface transforms](../../elm/Sim/SurfaceMotion.elm) · [Capsule geometry](../../elm/Sim/CapsuleGeometry.elm) · [Hull geometry](../../elm/Sim/HullGeometry.elm) · [Hull contacts](../../elm/Sim/HullContacts.elm) · [Surface wake](../../elm/Sim/SurfaceWake.elm) |
| Sub and ROV dynamics | Pitch sine/cosine split vertical and horizontal motion. Sub authority uses `tanh(speed/5)` in its steering and depth calculations. Rover return projects the boat and rover velocities, then takes `hypot2` and `atan2` of the requested velocity. | Vessel state, speeds and angles → requested course in degrees, speed or vertical/horizontal components, followed by state updates. [Boat motion](../../elm/Sim/BoatMotion.elm) · [ROV flight](../../elm/Sim/DroneFlight.elm) · [ROV return](../../elm/Sim/DroneReturn.elm) |
| Surface waves and weather | Wave height and slope share an angle and use `sin`/`cos`; pitch and roll derive from `atan` of slopes. Sky state uses sun and lunar sine/cosine. Lighting and weather combine `exp` decay, squared terms, and range norms. | Surface position in meters and phase/time → height, pitch and roll. Calendar and weather state → unitless light levels and direction components. [Surface motion](../../elm/Sim/SurfaceMotion.elm) · [Environment](../../elm/Sim/Environment.elm) · [Patrol calendar](../../elm/Sim/PatrolCalendar.elm) |
| Terrain and placement | Planar rotation and radial placement use pairs. Coast depth uses squared displacements with exponential falloff and spatial `sin`/`cos`, including nested sinusoids. Object placement and search use projections plus range checks or bearings. | Positions and extents in meters, seeded angles in radians → positions, depths or bounds in meters. [Coast](../../elm/Sim/Coast.elm) · [Missions](../../elm/Sim/Missions.elm) · [Patrol search](../../elm/Sim/PatrolSearch.elm) · [Traffic encounters](../../elm/Sim/TrafficEncounters.elm) |
| Acoustics | Refraction uses repeated planar norms along two legs, with comparisons in the search loop. Panning uses `sin(atan2(deltaEast,deltaNorth) − headingRadians)`. Attenuation combines norms with `pow` or `exp`. | Source and listener positions/depths in meters, heading in degrees → travel time in seconds, pan and gain as unitless values. [Acoustics](../../elm/Sim/Acoustics.elm) |
| Simulation shot kinematics | Shared bearing/elevation `sincos` for velocity vectors. A firing solution groups two `atan2` values with horizontal and/or spatial norms. Drag evaluates `exp` and `expm1` at the same scaled time. Underwater movement groups a checked `sqrt` with pitch `atan2` and horizontal `sincos`. | Simulated positions, velocity, angle and time → direction angles, velocity components or distances. `exp(x)` and `expm1(x)` retain separately rounded answers. [Gun ballistics](../../elm/Sim/GunBallistics.elm) · [Fleet volleys](../../elm/Sim/FleetVolleys.elm) · [Torpedo motion](../../elm/Sim/TorpedoRun.elm) · [Combat](../../elm/Sim/Combat.elm) |
| Propulsion, wear and probabilities | Propulsion sums cubes and takes `cbrt`; fuel/electric demand and difficulty use powers. Cavitation combines squared velocity terms. Leaks, pressure and fire probabilities use `-expm1(-dt × rate)`. | Knots → knots for combined propulsion; speed, elapsed seconds and rates → modeled energy, sound or unitless probabilities. [Power plant](../../elm/Sim/PowerPlant.elm) · [Mechanics](../../elm/Sim/Mechanics.elm) · [Damage control](../../elm/Sim/DamageControl.elm) · [Pressure](../../elm/Sim/Pressure.elm) |

Signed `fmod` or its equivalent remains necessary when finishing complete
compass expressions. Other combinations need float comparisons and rounding,
including distinctions between Float and Int results. In particular a lamp
sector round uses the existing nearest-integer policy with ties toward
positive infinity, so `fnearest` with nearest-even ties is a different
operation. The angle and power certification controls must remain visible
when moving those expressions across the Wasm boundary.

## Presentation, native diagnostics and shaders

| Area | Combinations and types |
| --- | --- |
| Chart, contact displays, sonar canvas and zoom | CPU `f64` ranges and headings feed paired sine/cosine for marker pixels, `hypot2` for indicated speed, and `tan` divided by `tan` for a reticle position. `log2(scale)` feeds chart resolution selection and `2 ^ exponent`. Wheel/pinch input uses `exp` or `logBase e` for a unitless zoom factor. Compass input uses a pixel `hypot2` threshold and `atan2(dx,-dy)` before converting to rounded degrees. [Canvas](../../src/page-canvas.js) · [Chart tiles](../../elm/ChartTiles.elm) · [Station geometry](../../elm/StationGeometry.elm) · [Station input](../../elm/StationInput.elm) |
| Camera and replay presentation | Orbit and rover camera yaw/pitch pairs produce a 3D offset. Orbit FOV groups `atan(tan(...)/aspect)`. Replay camera combines lateral and 3D norms, azimuth `atan2`, and a guarded elevation `asin`. Field-of-view and camera conventions use degrees at the UI boundary with radian inputs to trig. [Scene camera](../../elm/SceneCamera.elm) · [Replay camera](../../elm/ReplayCamera.elm) · [Station geometry](../../elm/StationGeometry.elm) |
| Model geometry, tether and fauna | Mesh radii and rotations use paired trig. Sub propeller geometry combines `atan`, trig, `pow` and guarded `sqrt`. A ship spar uses `hypot3`, `atan2` and `asin` for length and rotation. Tether sag combines `hypot3`, `exp` and wave trig. Fish/swimmer paths share yaw and pitch normals; both `atan2` arguments are assembled in the rendering frame's axis convention. [Sub geometry](../../elm/SubmarineGeometry.elm) · [Surface ship mesh](../../elm/SurfaceShipModel.elm) · [Tether mesh](../../elm/TetherMesh.elm) · [Undersea motion](../../elm/UnderseaMotion.elm) |
| Lighting, particles, audio and sonar image | The CPU water column uses several `exp` attenuations and a `sqrt` light term. Wake width groups `expm1` and `sqrt` with trig. Listener and station audio use range norms, decay and powers. Sonar rows combine pair rotations, norms, checked ellipse roots and sine-based texture; plot/hydrophone routines use `exp` with oscillatory terms. Numeric inputs at these boundaries are all `f64`, including colors or gains represented as scalars before output conversion. [Sea shading](../../elm/SeaShading.elm) · [Wake ribbons](../../elm/WakeRibbons.elm) · [Listener audio](../../elm/ListenerAudio.elm) · [Station sound](../../elm/StationSound.elm) · [Sonar imaging](../../elm/SonarImaging.elm) · [Sonar plot](../../elm/SonarPlot.elm) |
| Historical native replay fingerprint | Uses native JS `Number` throughout. It probes direct trig, `exp`, `log`, `log10`, `expm1`, `cbrt`, `hypot` and `pow`, plus composed `asin(sin(x))` and `acos(cos(x))`. Those outputs identify the old native provider. Its Elm input generator has its own `sin` expression. [Fingerprint](../../src/play-recording.js) · [Probe inputs](../../elm/ReplayCodec.elm) |
| Game-authored GLSL | GLSL `float` and vector inputs/results, at shader precision. Sky mapping pairs two-argument `atan` and `asin`, with `sqrt` for the Moon disc and powers for glare. Water groups wave trig, powers and exponential fog/attenuation, plus vector normalization and lengths. Blast particles group paired trig, roots, and exponentials. There are additional shader calls for per-hull alpha and fish animation. The generated wave shader emits `sin` and `cos` on the same phase. [Sky](../../src/atmosphere.js) · [Water and particles](../../src/scene.js) · [Blast cloud](../../src/blast-cloud.js) · [Combat materials](../../src/combat-scene.js) · [Fish](../../src/undersea.js) · [Generated waves](../../elm/SeaShading.elm) |

On the CPU the renderer's injected `hypot` callbacks take two or three
`Float` values and return a `Float` magnitude. Its `exp`/`exponential`
callbacks take and return a `Float`. These callbacks go through the same
CoreMath binding in the packaged renderer. GPU shader math and indirect
math in Three.js geometry, vectors and quaternions remain on the rendering
side of the boundary. The authored shader `sin`, `cos`, `asin`, `sqrt` and
`exp` use `float` → `float`. Shader `atan(y,x)` and `pow(base,exponent)` use
two `float`s and return a `float`. `length` takes `vec2` or `vec3` and returns
a `float`. `normalize` returns a vector of its input width.
[Render-math bindings](../../scripts/build-render-math.mjs)

## Direct Worth support

CoreMath `4216c22` adds direct `atan2`, `hypot` and `pow` over binary64,
including qualified forms. Direct `atan2pi` is available if that export is
selected. The existing direct repertoire includes `sin`, `cos`, `sincos`,
`sqrt`, `exp`, `log`, `cbrt` and basic binary64 arithmetic. Full groups that
use other named kernels, signed remainder, rounding or float comparisons
still need those operations in the direct compiler. On the selected game
package, direct probes reported `not_lowerable` for `asin`, `atan`, `tan`,
`expm1`, `tanh`, `log2`, `log10` and `acos`, and a syntax error for `fmod`.
World-only work benefits most immediately from `asin`, `atan`, `expm1`,
`tanh` and the float comparison, rounding and remainder operations.
[Pinned upstream API](https://github.com/pmarreck/core_math_wasm/blob/4216c22e86af694450d15fa79e0af2ad57a795f9/docs/batch-runtime.md#compile-small-programs-to-a-direct-wasm-function)

On December 3, `9ca169c` supplied direct lowering for all eight kernels
listed above. The shared package now uses the 3D Essentials preset. The
rudder yaw and dive-plane response each execute as a compiled binary64
Worth program. The remaining instruction gaps and qualification evidence
are tracked with the [CoreMath integration](core-math-wasm.md#3d-essentials-package-and-direct-vessel-response).

## Call-site index

Repeated operations in one enclosing function share a row. This index also shows the Elm math fallbacks used by local harnesses. The packaged worker and presentation bundle bind the corresponding CoreMath operations, so the fallback bodies are useful source context.

<details>
<summary>Simulation modules (147 groups)</summary>

| First site | Enclosing function or source language | Operations and callback references | Further lines |
| --- | --- | --- | --- |
| [elm/Sim/Acoustics.elm:178](../../elm/Sim/Acoustics.elm#L178) | `airWaterPath` | `hypot2` | [181](../../elm/Sim/Acoustics.elm#L181), [198](../../elm/Sim/Acoustics.elm#L198), [213](../../elm/Sim/Acoustics.elm#L213) |
| [elm/Sim/Acoustics.elm:221](../../elm/Sim/Acoustics.elm#L221) | `propagationTime` | `hypot2` | [229](../../elm/Sim/Acoustics.elm#L229), [235](../../elm/Sim/Acoustics.elm#L235) |
| [elm/Sim/Acoustics.elm:243](../../elm/Sim/Acoustics.elm#L243) | `spatialPan` | `atan2`, `sin` | [245](../../elm/Sim/Acoustics.elm#L245) |
| [elm/Sim/Acoustics.elm:257](../../elm/Sim/Acoustics.elm#L257) | `perceivedSound` | `^`, `exp`, `hypot2` | [261](../../elm/Sim/Acoustics.elm#L261), [274](../../elm/Sim/Acoustics.elm#L274), [276](../../elm/Sim/Acoustics.elm#L276), [293](../../elm/Sim/Acoustics.elm#L293) |
| [elm/Sim/AirSupport.elm:415](../../elm/Sim/AirSupport.elm#L415) | `aircraftAt` | `cos`, `sin` |   |
| [elm/Sim/AircraftFlight.elm:122](../../elm/Sim/AircraftFlight.elm#L122) | `fly` | `Mechanics.bearing`, `Mechanics.distance`, `Mechanics.project` | [132](../../elm/Sim/AircraftFlight.elm#L132), [152](../../elm/Sim/AircraftFlight.elm#L152) |
| [elm/Sim/AircraftFlight.elm:164](../../elm/Sim/AircraftFlight.elm#L164) | `scoutNeedsFuel` | `Mechanics.distance` |   |
| [elm/Sim/AircraftFlight.elm:178](../../elm/Sim/AircraftFlight.elm#L178) | `scout` | `Mechanics.bearing`, `Mechanics.distance` | [182](../../elm/Sim/AircraftFlight.elm#L182) |
| [elm/Sim/AircraftFlight.elm:187](../../elm/Sim/AircraftFlight.elm#L187) | `aheadOf` | `cos`, `sin` |   |
| [elm/Sim/AircraftFlight.elm:195](../../elm/Sim/AircraftFlight.elm#L195) | `canSee` | `Mechanics.distance` |   |
| [elm/Sim/AircraftFlight.elm:234](../../elm/Sim/AircraftFlight.elm#L234) | `pursue` | `Mechanics.distance`, `cos`, `sin` | [280](../../elm/Sim/AircraftFlight.elm#L280) |
| [elm/Sim/AircraftFlight.elm:308](../../elm/Sim/AircraftFlight.elm#L308) | `steer` | `Mechanics.bearing` |   |
| [elm/Sim/AircraftFlight.elm:399](../../elm/Sim/AircraftFlight.elm#L399) | `strafe` | `hypot3` |   |
| [elm/Sim/AlliedWatch.elm:91](../../elm/Sim/AlliedWatch.elm#L91) | `updateAlliedWatch` | `Mechanics.distance` | [100](../../elm/Sim/AlliedWatch.elm#L100), [117](../../elm/Sim/AlliedWatch.elm#L117), [214](../../elm/Sim/AlliedWatch.elm#L214) |
| [elm/Sim/BoatMotion.elm:151](../../elm/Sim/BoatMotion.elm#L151) | `drive` | `tanh` |   |
| [elm/Sim/BoatMotion.elm:225](../../elm/Sim/BoatMotion.elm#L225) | `keepDepth` | `Mechanics.project`, `cos`, `sin`, `tanh` | [249](../../elm/Sim/BoatMotion.elm#L249), [257](../../elm/Sim/BoatMotion.elm#L257), [260](../../elm/Sim/BoatMotion.elm#L260) |
| [elm/Sim/BoatSensors.elm:59](../../elm/Sim/BoatSensors.elm#L59) | `patrolSoundings` | `sin` |   |
| [elm/Sim/CapsuleGeometry.elm:19](../../elm/Sim/CapsuleGeometry.elm#L19) | `contact` | `cos`, `hypot3`, `sin` | [23](../../elm/Sim/CapsuleGeometry.elm#L23), [27](../../elm/Sim/CapsuleGeometry.elm#L27), [31](../../elm/Sim/CapsuleGeometry.elm#L31), [67](../../elm/Sim/CapsuleGeometry.elm#L67) |
| [elm/Sim/Coast.elm:103](../../elm/Sim/Coast.elm#L103) | `coastline` | `cos`, `sin` | [104](../../elm/Sim/Coast.elm#L104), [112](../../elm/Sim/Coast.elm#L112) |
| [elm/Sim/Coast.elm:139](../../elm/Sim/Coast.elm#L139) | `chartDepth` | `^`, `cos`, `exp`, `sin` | [143](../../elm/Sim/Coast.elm#L143), [147](../../elm/Sim/Coast.elm#L147), [165](../../elm/Sim/Coast.elm#L165), [177](../../elm/Sim/Coast.elm#L177), [214](../../elm/Sim/Coast.elm#L214), [216](../../elm/Sim/Coast.elm#L216) |
| [elm/Sim/Coast.elm:241](../../elm/Sim/Coast.elm#L241) | `shelfOutcrops` | `cos`, `sin` | [242](../../elm/Sim/Coast.elm#L242) |
| [elm/Sim/Combat.elm:101](../../elm/Sim/Combat.elm#L101) | `chargeAltitude` | `^` |   |
| [elm/Sim/Combat.elm:123](../../elm/Sim/Combat.elm#L123) | `firingBearing` | `Mechanics.bearing` |   |
| [elm/Sim/Combat.elm:206](../../elm/Sim/Combat.elm#L206) | `fire` | `Mechanics.distance` | [220](../../elm/Sim/Combat.elm#L220), [221](../../elm/Sim/Combat.elm#L221) |
| [elm/Sim/Combat.elm:244](../../elm/Sim/Combat.elm#L244) | `launchHostileTorpedo` | `Mechanics.bearing`, `Mechanics.distance` | [271](../../elm/Sim/Combat.elm#L271) |
| [elm/Sim/Combat.elm:291](../../elm/Sim/Combat.elm#L291) | `restoreIncomingRun` | `Mechanics.bearing`, `Mechanics.distance`, `cos`, `sin` | [296](../../elm/Sim/Combat.elm#L296), [304](../../elm/Sim/Combat.elm#L304) |
| [elm/Sim/Combat.elm:391](../../elm/Sim/Combat.elm#L391) | `fireRound` | `Mechanics.distance`, `cos`, `sin` | [392](../../elm/Sim/Combat.elm#L392), [393](../../elm/Sim/Combat.elm#L393), [420](../../elm/Sim/Combat.elm#L420) |
| [elm/Sim/Combat.elm:453](../../elm/Sim/Combat.elm#L453) | `aimGunAt` | `Mechanics.bearing`, `Mechanics.distance`, `atan2`, `cos`, `sin` | [457](../../elm/Sim/Combat.elm#L457), [474](../../elm/Sim/Combat.elm#L474), [475](../../elm/Sim/Combat.elm#L475) |
| [elm/Sim/CombatGeometry.elm:62](../../elm/Sim/CombatGeometry.elm#L62) | `shipHit` | `F.cosine`, `F.sine` |   |
| [elm/Sim/CombatGeometry.elm:280](../../elm/Sim/CombatGeometry.elm#L280) | `closest` | `F.hypot3` |   |
| [elm/Sim/ContactReadings.elm:88](../../elm/Sim/ContactReadings.elm#L88) | `bearingTo` | `atan2` |   |
| [elm/Sim/ContactReadings.elm:140](../../elm/Sim/ContactReadings.elm#L140) | `estimateAt` | `hypot2`, `hypot3` | [149](../../elm/Sim/ContactReadings.elm#L149), [154](../../elm/Sim/ContactReadings.elm#L154) |
| [elm/Sim/ContactReadings.elm:219](../../elm/Sim/ContactReadings.elm#L219) | `sonarReading` | `hypot2` |   |
| [elm/Sim/ContactReports.elm:124](../../elm/Sim/ContactReports.elm#L124) | `contact` | `Mechanics.bearing`, `Mechanics.distance` | [168](../../elm/Sim/ContactReports.elm#L168) |
| [elm/Sim/ContactReports.elm:266](../../elm/Sim/ContactReports.elm#L266) | `ranged` | `cos`, `hypot2`, `sin` | [267](../../elm/Sim/ContactReports.elm#L267), [311](../../elm/Sim/ContactReports.elm#L311) |
| [elm/Sim/ContactReports.elm:364](../../elm/Sim/ContactReports.elm#L364) | `recordLampContact` | `Mechanics.bearing`, `Mechanics.distance`, `cos`, `sin` | [370](../../elm/Sim/ContactReports.elm#L370), [371](../../elm/Sim/ContactReports.elm#L371) |
| [elm/Sim/ConvoyTracking.elm:43](../../elm/Sim/ConvoyTracking.elm#L43) | `trackingConvoy` | `hypot2` |   |
| [elm/Sim/ConvoyWatch.elm:142](../../elm/Sim/ConvoyWatch.elm#L142) | `setupHenhouse` | `Mechanics.bearing` |   |
| [elm/Sim/ConvoyWatch.elm:251](../../elm/Sim/ConvoyWatch.elm#L251) | `updateLamp` | `Mechanics.distance` | [301](../../elm/Sim/ConvoyWatch.elm#L301) |
| [elm/Sim/ConvoyWatch.elm:536](../../elm/Sim/ConvoyWatch.elm#L536) | `fire` | `cos`, `sin` |   |
| [elm/Sim/ConvoyWatch.elm:562](../../elm/Sim/ConvoyWatch.elm#L562) | `resolveConvoyCharge` | `Mechanics.distance` |   |
| [elm/Sim/DamageControl.elm:246](../../elm/Sim/DamageControl.elm#L246) | `leak` | `expm1` |   |
| [elm/Sim/DamageControl.elm:271](../../elm/Sim/DamageControl.elm#L271) | `fire` | `expm1` |   |
| [elm/Sim/DroneCollisions.elm:129](../../elm/Sim/DroneCollisions.elm#L129) | `collide` | `cos`, `sin` | [131](../../elm/Sim/DroneCollisions.elm#L131) |
| [elm/Sim/DroneFlight.elm:128](../../elm/Sim/DroneFlight.elm#L128) | `outside` | `Mechanics.separation` |   |
| [elm/Sim/DroneFlight.elm:230](../../elm/Sim/DroneFlight.elm#L230) | `fly` | `Mechanics.project`, `cos`, `sin` | [239](../../elm/Sim/DroneFlight.elm#L239), [257](../../elm/Sim/DroneFlight.elm#L257) |
| [elm/Sim/DroneFlight.elm:303](../../elm/Sim/DroneFlight.elm#L303) | `pressureWaves` | `Mechanics.separation` |   |
| [elm/Sim/DroneFlight.elm:336](../../elm/Sim/DroneFlight.elm#L336) | `finish` | `Mechanics.separation` | [342](../../elm/Sim/DroneFlight.elm#L342) |
| [elm/Sim/DroneOrders.elm:76](../../elm/Sim/DroneOrders.elm#L76) | `deployDrone` | `Mechanics.bearing`, `cos`, `sin` | [80](../../elm/Sim/DroneOrders.elm#L80), [88](../../elm/Sim/DroneOrders.elm#L88) |
| [elm/Sim/DroneReturn.elm:39](../../elm/Sim/DroneReturn.elm#L39) | `returnOrder` | `atan2`, `cos`, `hypot2`, `sin` | [83](../../elm/Sim/DroneReturn.elm#L83), [87](../../elm/Sim/DroneReturn.elm#L87), [91](../../elm/Sim/DroneReturn.elm#L91), [95](../../elm/Sim/DroneReturn.elm#L95), [99](../../elm/Sim/DroneReturn.elm#L99), [104](../../elm/Sim/DroneReturn.elm#L104), [111](../../elm/Sim/DroneReturn.elm#L111) |
| [elm/Sim/EarlyEnd.elm:107](../../elm/Sim/EarlyEnd.elm#L107) | `insidePickup` | `Mechanics.distance` |   |
| [elm/Sim/Environment.elm:340](../../elm/Sim/Environment.elm#L340) | `environmentAt` | `^`, `cos`, `exp`, `hypot2`, `sin` | [380](../../elm/Sim/Environment.elm#L380), [384](../../elm/Sim/Environment.elm#L384), [403](../../elm/Sim/Environment.elm#L403), [405](../../elm/Sim/Environment.elm#L405), [462](../../elm/Sim/Environment.elm#L462) |
| [elm/Sim/Equipment.elm:293](../../elm/Sim/Equipment.elm#L293) | `hitSection` | `cos`, `hypot2`, `sin` |   |
| [elm/Sim/Finite.elm:258](../../elm/Sim/Finite.elm#L258) | `arcsine` | `asin` |   |
| [elm/Sim/Finite.elm:326](../../elm/Sim/Finite.elm#L326) | `squareRoot` | `sqrt` |   |
| [elm/Sim/Finite.elm:331](../../elm/Sim/Finite.elm#L331) | `sine` | `sin` |   |
| [elm/Sim/Finite.elm:336](../../elm/Sim/Finite.elm#L336) | `cosine` | `cos` |   |
| [elm/Sim/Finite.elm:417](../../elm/Sim/Finite.elm#L417) | `hypot3` | `hypot3` |   |
| [elm/Sim/FleetAction.elm:298](../../elm/Sim/FleetAction.elm#L298) | `fire` | `atan2`, `hypot2` | [350](../../elm/Sim/FleetAction.elm#L350), [351](../../elm/Sim/FleetAction.elm#L351) |
| [elm/Sim/FleetTheater.elm:181](../../elm/Sim/FleetTheater.elm#L181) | `fleetTheater` | `cos`, `sin` | [182](../../elm/Sim/FleetTheater.elm#L182) |
| [elm/Sim/FleetTheater.elm:224](../../elm/Sim/FleetTheater.elm#L224) | `classifyEcho` | `hypot2` |   |
| [elm/Sim/FleetVolleys.elm:118](../../elm/Sim/FleetVolleys.elm#L118) | `fleetShotPose` | `atan2`, `hypot2`, `hypot3` | [119](../../elm/Sim/FleetVolleys.elm#L119), [120](../../elm/Sim/FleetVolleys.elm#L120) |
| [elm/Sim/GunBallistics.elm:48](../../elm/Sim/GunBallistics.elm#L48) | `mount` | `cos`, `sin` |   |
| [elm/Sim/GunBallistics.elm:60](../../elm/Sim/GunBallistics.elm#L60) | `flight` | `exp`, `expm1` | [64](../../elm/Sim/GunBallistics.elm#L64) |
| [elm/Sim/GunBallistics.elm:110](../../elm/Sim/GunBallistics.elm#L110) | `aim` | `^`, `atan2`, `hypot2` | [126](../../elm/Sim/GunBallistics.elm#L126), [129](../../elm/Sim/GunBallistics.elm#L129) |
| [elm/Sim/GunRounds.elm:207](../../elm/Sim/GunRounds.elm#L207) | `fly` | `Mechanics.distance` |   |
| [elm/Sim/GunRounds.elm:245](../../elm/Sim/GunRounds.elm#L245) | `struck` | `^` |   |
| [elm/Sim/GunTargets.elm:41](../../elm/Sim/GunTargets.elm#L41) | `encode` | `Mechanics.bearing`, `Mechanics.distance` | [56](../../elm/Sim/GunTargets.elm#L56) |
| [elm/Sim/GunTargets.elm:69](../../elm/Sim/GunTargets.elm#L69) | `candidates` | `Mechanics.distance` |   |
| [elm/Sim/GunTargets.elm:126](../../elm/Sim/GunTargets.elm#L126) | `moving` | `cos`, `sin` |   |
| [elm/Sim/HostileTracks.elm:96](../../elm/Sim/HostileTracks.elm#L96) | `updateHostileTrack` | `Mechanics.distance`, `exp` | [136](../../elm/Sim/HostileTracks.elm#L136), [149](../../elm/Sim/HostileTracks.elm#L149) |
| [elm/Sim/HostileTracks.elm:338](../../elm/Sim/HostileTracks.elm#L338) | `pursueAndAttack` | `Mechanics.bearing`, `Mechanics.distance` | [349](../../elm/Sim/HostileTracks.elm#L349) |
| [elm/Sim/HullContacts.elm:117](../../elm/Sim/HullContacts.elm#L117) | `resolvePair` | `cos`, `hypot2`, `hypot3`, `sin` | [128](../../elm/Sim/HullContacts.elm#L128), [170](../../elm/Sim/HullContacts.elm#L170), [171](../../elm/Sim/HullContacts.elm#L171) |
| [elm/Sim/HullContacts.elm:343](../../elm/Sim/HullContacts.elm#L343) | `resolveTraffic` | `Mechanics.distance` |   |
| [elm/Sim/HullContacts.elm:421](../../elm/Sim/HullContacts.elm#L421) | `shearPeriscope` | `Mechanics.distance` |   |
| [elm/Sim/HullGeometry.elm:205](../../elm/Sim/HullGeometry.elm#L205) | `contactAt` | `F.squareRoot`, `cos`, `hypot2`, `hypot3`, `sin` | [224](../../elm/Sim/HullGeometry.elm#L224), [231](../../elm/Sim/HullGeometry.elm#L231) |
| [elm/Sim/HullGeometry.elm:293](../../elm/Sim/HullGeometry.elm#L293) | `hullContact` | `Mechanics.distance` |   |
| [elm/Sim/HullGeometry.elm:369](../../elm/Sim/HullGeometry.elm#L369) | `keelLimit` | `sin` |   |
| [elm/Sim/HullGeometry.elm:419](../../elm/Sim/HullGeometry.elm#L419) | `pushOffShoal` | `F.squareRoot` |   |
| [elm/Sim/HunterReports.elm:58](../../elm/Sim/HunterReports.elm#L58) | `projectedReport` | `cos`, `sin` | [59](../../elm/Sim/HunterReports.elm#L59) |
| [elm/Sim/HunterReports.elm:111](../../elm/Sim/HunterReports.elm#L111) | `scatterAim` | `F.squareRoot`, `cos`, `sin` | [118](../../elm/Sim/HunterReports.elm#L118) |
| [elm/Sim/LampBearingGeometry.elm:35](../../elm/Sim/LampBearingGeometry.elm#L35) | `withinRegion` | `F.arcsine`, `atan2`, `hypot2` | [49](../../elm/Sim/LampBearingGeometry.elm#L49), [53](../../elm/Sim/LampBearingGeometry.elm#L53) |
| [elm/Sim/Math.elm:197](../../elm/Sim/Math.elm#L197) | `hypot2` | `sqrt` |   |
| [elm/Sim/Math.elm:243](../../elm/Sim/Math.elm#L243) | `hypot3` | `sqrt` |   |
| [elm/Sim/Math.elm:266](../../elm/Sim/Math.elm#L266) | `exp` | `^` |   |
| [elm/Sim/Math.elm:271](../../elm/Sim/Math.elm#L271) | `expm1` | `^` |   |
| [elm/Sim/Math.elm:288](../../elm/Sim/Math.elm#L288) | `tanh` | `^` |   |
| [elm/Sim/Math.elm:296](../../elm/Sim/Math.elm#L296) | `cbrt` | `^` | [299](../../elm/Sim/Math.elm#L299) |
| [elm/Sim/Mechanics.elm:30](../../elm/Sim/Mechanics.elm#L30) | `project` | `cos`, `sin` |   |
| [elm/Sim/Mechanics.elm:37](../../elm/Sim/Mechanics.elm#L37) | `bearing` | `atan2` |   |
| [elm/Sim/Mechanics.elm:54](../../elm/Sim/Mechanics.elm#L54) | `range2` | `hypot2` |   |
| [elm/Sim/Mechanics.elm:64](../../elm/Sim/Mechanics.elm#L64) | `range3` | `hypot3` |   |
| [elm/Sim/Mechanics.elm:177](../../elm/Sim/Mechanics.elm#L177) | `propellerState` | `^` |   |
| [elm/Sim/MessWatch.elm:28](../../elm/Sim/MessWatch.elm#L28) | `nearby` | `hypot2` |   |
| [elm/Sim/MissionObjective.elm:92](../../elm/Sim/MissionObjective.elm#L92) | `evaluateObjective` | `hypot2` |   |
| [elm/Sim/Missions.elm:300](../../elm/Sim/Missions.elm#L300) | `randomizePatrol` | `Mechanics.bearing`, `cos`, `sin` | [483](../../elm/Sim/Missions.elm#L483), [487](../../elm/Sim/Missions.elm#L487), [499](../../elm/Sim/Missions.elm#L499), [563](../../elm/Sim/Missions.elm#L563) |
| [elm/Sim/Operation.elm:157](../../elm/Sim/Operation.elm#L157) | `operationConditions` | `Mechanics.distance` |   |
| [elm/Sim/Operation.elm:382](../../elm/Sim/Operation.elm#L382) | `setupOperation` | `Mechanics.bearing` |   |
| [elm/Sim/OperationWork.elm:297](../../elm/Sim/OperationWork.elm#L297) | `dronePhotograph` | `Mechanics.bearing`, `Mechanics.separation` | [299](../../elm/Sim/OperationWork.elm#L299), [306](../../elm/Sim/OperationWork.elm#L306) |
| [elm/Sim/PageObjective.elm:72](../../elm/Sim/PageObjective.elm#L72) | `missionReading` | `Mechanics.distance` |   |
| [elm/Sim/PatrolCalendar.elm:245](../../elm/Sim/PatrolCalendar.elm#L245) | `patrolCalendar` | `cos` |   |
| [elm/Sim/PatrolContacts.elm:47](../../elm/Sim/PatrolContacts.elm#L47) | `isVisible` | `Mechanics.bearing`, `Mechanics.distance` | [52](../../elm/Sim/PatrolContacts.elm#L52) |
| [elm/Sim/PatrolContacts.elm:101](../../elm/Sim/PatrolContacts.elm#L101) | `ping` | `Mechanics.distance`, `Mechanics.separation`, `hypot2` | [118](../../elm/Sim/PatrolContacts.elm#L118), [136](../../elm/Sim/PatrolContacts.elm#L136), [149](../../elm/Sim/PatrolContacts.elm#L149), [169](../../elm/Sim/PatrolContacts.elm#L169) |
| [elm/Sim/PatrolContacts.elm:250](../../elm/Sim/PatrolContacts.elm#L250) | `photograph` | `Mechanics.bearing` |   |
| [elm/Sim/PatrolEnd.elm:59](../../elm/Sim/PatrolEnd.elm#L59) | `locate` | `Mechanics.bearing`, `Mechanics.distance`, `Mechanics.separation` | [61](../../elm/Sim/PatrolEnd.elm#L61), [66](../../elm/Sim/PatrolEnd.elm#L66) |
| [elm/Sim/PatrolEnd.elm:162](../../elm/Sim/PatrolEnd.elm#L162) | `spot` | `Mechanics.bearing`, `Mechanics.distance`, `hypot2` | [171](../../elm/Sim/PatrolEnd.elm#L171), [199](../../elm/Sim/PatrolEnd.elm#L199), [204](../../elm/Sim/PatrolEnd.elm#L204) |
| [elm/Sim/PatrolEnd.elm:311](../../elm/Sim/PatrolEnd.elm#L311) | `conclude` | `Mechanics.distance` |   |
| [elm/Sim/PatrolHazards.elm:41](../../elm/Sim/PatrolHazards.elm#L41) | `strikeTarget` | `Mechanics.distance` |   |
| [elm/Sim/PatrolHazards.elm:125](../../elm/Sim/PatrolHazards.elm#L125) | `strike` | `cos`, `sin` |   |
| [elm/Sim/PatrolHazards.elm:254](../../elm/Sim/PatrolHazards.elm#L254) | `arrive` | `Mechanics.distance` |   |
| [elm/Sim/PatrolHearing.elm:78](../../elm/Sim/PatrolHearing.elm#L78) | `patrolSweep` | `Mechanics.distance` |   |
| [elm/Sim/PatrolHearing.elm:182](../../elm/Sim/PatrolHearing.elm#L182) | `launchOrSplash` | `Mechanics.bearing`, `^` | [192](../../elm/Sim/PatrolHearing.elm#L192) |
| [elm/Sim/PatrolHearing.elm:419](../../elm/Sim/PatrolHearing.elm#L419) | `trafficSignal` | `Mechanics.distance` |   |
| [elm/Sim/PatrolReports.elm:107](../../elm/Sim/PatrolReports.elm#L107) | `hearWreck` | `Mechanics.bearing`, `Mechanics.distance`, `cos`, `sin` | [111](../../elm/Sim/PatrolReports.elm#L111), [113](../../elm/Sim/PatrolReports.elm#L113) |
| [elm/Sim/PatrolSearch.elm:117](../../elm/Sim/PatrolSearch.elm#L117) | `longPatrol` | `atan2`, `cos`, `hypot2`, `sin` | [121](../../elm/Sim/PatrolSearch.elm#L121), [133](../../elm/Sim/PatrolSearch.elm#L133), [145](../../elm/Sim/PatrolSearch.elm#L145) |
| [elm/Sim/PatrolShips.elm:126](../../elm/Sim/PatrolShips.elm#L126) | `sight` | `Mechanics.bearing`, `Mechanics.distance`, `exp` | [136](../../elm/Sim/PatrolShips.elm#L136), [161](../../elm/Sim/PatrolShips.elm#L161) |
| [elm/Sim/PatrolShips.elm:369](../../elm/Sim/PatrolShips.elm#L369) | `sail` | `Mechanics.project` |   |
| [elm/Sim/PatrolTick.elm:111](../../elm/Sim/PatrolTick.elm#L111) | `followRoute` | `Mechanics.bearing`, `Mechanics.distance` | [126](../../elm/Sim/PatrolTick.elm#L126) |
| [elm/Sim/PowerPlant.elm:212](../../elm/Sim/PowerPlant.elm#L212) | `propulsion` | `^`, `cbrt` | [229](../../elm/Sim/PowerPlant.elm#L229) |
| [elm/Sim/PowerPlant.elm:292](../../elm/Sim/PowerPlant.elm#L292) | `energyDraw` | `^` | [293](../../elm/Sim/PowerPlant.elm#L293) |
| [elm/Sim/Pressure.elm:121](../../elm/Sim/Pressure.elm#L121) | `updatePressure` | `expm1` | [142](../../elm/Sim/Pressure.elm#L142) |
| [elm/Sim/SeabedRest.elm:83](../../elm/Sim/SeabedRest.elm#L83) | `scrapedSpeed` | `exp` |   |
| [elm/Sim/SignalLamp.elm:185](../../elm/Sim/SignalLamp.elm#L185) | `makeTransmission` | `atan2`, `cos`, `hypot2`, `sin` | [189](../../elm/Sim/SignalLamp.elm#L189), [197](../../elm/Sim/SignalLamp.elm#L197), [198](../../elm/Sim/SignalLamp.elm#L198) |
| [elm/Sim/SonarTransmitters.elm:119](../../elm/Sim/SonarTransmitters.elm#L119) | `scanSector` | `cos`, `hypot3`, `sin` | [130](../../elm/Sim/SonarTransmitters.elm#L130), [134](../../elm/Sim/SonarTransmitters.elm#L134) |
| [elm/Sim/Stands.elm:126](../../elm/Sim/Stands.elm#L126) | `range` | `hypot2` |   |
| [elm/Sim/Stands.elm:131](../../elm/Sim/Stands.elm#L131) | `bearingTo` | `atan2` |   |
| [elm/Sim/SurfaceMotion.elm:82](../../elm/Sim/SurfaceMotion.elm#L82) | `surfaceHeight` | `sin` |   |
| [elm/Sim/SurfaceMotion.elm:106](../../elm/Sim/SurfaceMotion.elm#L106) | `surfaceMotion` | `^`, `atan`, `cos`, `sin` | [123](../../elm/Sim/SurfaceMotion.elm#L123), [127](../../elm/Sim/SurfaceMotion.elm#L127), [163](../../elm/Sim/SurfaceMotion.elm#L163), [167](../../elm/Sim/SurfaceMotion.elm#L167), [177](../../elm/Sim/SurfaceMotion.elm#L177), [178](../../elm/Sim/SurfaceMotion.elm#L178), [179](../../elm/Sim/SurfaceMotion.elm#L179), [189](../../elm/Sim/SurfaceMotion.elm#L189), [190](../../elm/Sim/SurfaceMotion.elm#L190) |
| [elm/Sim/SurfaceMotion.elm:206](../../elm/Sim/SurfaceMotion.elm#L206) | `boatPoint` | `cos`, `sin` | [210](../../elm/Sim/SurfaceMotion.elm#L210), [214](../../elm/Sim/SurfaceMotion.elm#L214), [218](../../elm/Sim/SurfaceMotion.elm#L218), [222](../../elm/Sim/SurfaceMotion.elm#L222), [226](../../elm/Sim/SurfaceMotion.elm#L226) |
| [elm/Sim/SurfaceMotion.elm:257](../../elm/Sim/SurfaceMotion.elm#L257) | `boatLocal` | `cos`, `sin` | [261](../../elm/Sim/SurfaceMotion.elm#L261), [265](../../elm/Sim/SurfaceMotion.elm#L265), [269](../../elm/Sim/SurfaceMotion.elm#L269), [273](../../elm/Sim/SurfaceMotion.elm#L273), [277](../../elm/Sim/SurfaceMotion.elm#L277) |
| [elm/Sim/SurfaceWake.elm:73](../../elm/Sim/SurfaceWake.elm#L73) | `sailProfile` | `cos`, `sin` | [79](../../elm/Sim/SurfaceWake.elm#L79) |
| [elm/Sim/SurfaceWake.elm:164](../../elm/Sim/SurfaceWake.elm#L164) | `surfaceCrossingAt` | `F.squareRoot`, `cos`, `sin` | [168](../../elm/Sim/SurfaceWake.elm#L168), [329](../../elm/Sim/SurfaceWake.elm#L329) |
| [elm/Sim/Suspicion.elm:95](../../elm/Sim/Suspicion.elm#L95) | `imagerClue` | `hypot2` |   |
| [elm/Sim/Suspicion.elm:173](../../elm/Sim/Suspicion.elm#L173) | `searchClue` | `atan2`, `hypot2` | [177](../../elm/Sim/Suspicion.elm#L177) |
| [elm/Sim/Systems.elm:79](../../elm/Sim/Systems.elm#L79) | `damageScale` | `^` |   |
| [elm/Sim/Text.elm:136](../../elm/Sim/Text.elm#L136) | `toFixed` | `^` |   |
| [elm/Sim/TorpedoCourse.elm:69](../../elm/Sim/TorpedoCourse.elm#L69) | `seekerReturn` | `Mechanics.bearing`, `Mechanics.distance`, `hypot2` | [71](../../elm/Sim/TorpedoCourse.elm#L71) |
| [elm/Sim/TorpedoCourse.elm:137](../../elm/Sim/TorpedoCourse.elm#L137) | `releaseEnemyDecoy` | `Mechanics.bearing`, `Mechanics.distance`, `cos`, `hypot2`, `sin` | [171](../../elm/Sim/TorpedoCourse.elm#L171), [179](../../elm/Sim/TorpedoCourse.elm#L179), [180](../../elm/Sim/TorpedoCourse.elm#L180) |
| [elm/Sim/TorpedoCourse.elm:277](../../elm/Sim/TorpedoCourse.elm#L277) | `enemyCourse` | `Mechanics.bearing`, `Mechanics.distance`, `cos`, `sin` | [293](../../elm/Sim/TorpedoCourse.elm#L293), [300](../../elm/Sim/TorpedoCourse.elm#L300), [328](../../elm/Sim/TorpedoCourse.elm#L328), [329](../../elm/Sim/TorpedoCourse.elm#L329) |
| [elm/Sim/TorpedoCourse.elm:382](../../elm/Sim/TorpedoCourse.elm#L382) | `playerCourse` | `Mechanics.bearing` | [385](../../elm/Sim/TorpedoCourse.elm#L385) |
| [elm/Sim/TorpedoRun.elm:116](../../elm/Sim/TorpedoRun.elm#L116) | `move` | `F.squareRoot`, `atan2`, `cos`, `sin` | [128](../../elm/Sim/TorpedoRun.elm#L128), [140](../../elm/Sim/TorpedoRun.elm#L140), [165](../../elm/Sim/TorpedoRun.elm#L165), [167](../../elm/Sim/TorpedoRun.elm#L167), [168](../../elm/Sim/TorpedoRun.elm#L168) |
| [elm/Sim/TorpedoStrike.elm:232](../../elm/Sim/TorpedoStrike.elm#L232) | `struckBy` | `^` |   |
| [elm/Sim/TorpedoWatch.elm:60](../../elm/Sim/TorpedoWatch.elm#L60) | `gameEcho` | `hypot2` |   |
| [elm/Sim/TorpedoWatch.elm:142](../../elm/Sim/TorpedoWatch.elm#L142) | `observe` | `atan2`, `hypot2` | [162](../../elm/Sim/TorpedoWatch.elm#L162), [166](../../elm/Sim/TorpedoWatch.elm#L166) |
| [elm/Sim/TrackEstimates.elm:282](../../elm/Sim/TrackEstimates.elm#L282) | `apply` | `atan2`, `hypot2` | [283](../../elm/Sim/TrackEstimates.elm#L283) |
| [elm/Sim/TrackEstimates.elm:405](../../elm/Sim/TrackEstimates.elm#L405) | `chartContacts` | `cos`, `sin` | [406](../../elm/Sim/TrackEstimates.elm#L406) |
| [elm/Sim/TrafficEncounters.elm:174](../../elm/Sim/TrafficEncounters.elm#L174) | `arrivals` | `cos`, `sin` |   |

</details>

<details>
<summary>Presentation, controls and host bindings (107 groups)</summary>

| First site | Enclosing function or source language | Operations and callback references | Further lines |
| --- | --- | --- | --- |
| [elm/BlastPresentation.elm:31](../../elm/BlastPresentation.elm#L31) | `decoder` | `exp` |   |
| [elm/BlastPresentation.elm:117](../../elm/BlastPresentation.elm#L117) | `flash` | `exp` |   |
| [elm/BlastPresentation.elm:146](../../elm/BlastPresentation.elm#L146) | `flashAt` | `^`, `exp` | [159](../../elm/BlastPresentation.elm#L159) |
| [elm/CanvasPresentation.elm:138](../../elm/CanvasPresentation.elm#L138) | `focus` | `tan` |   |
| [elm/CanvasPresentation.elm:242](../../elm/CanvasPresentation.elm#L242) | `sonarDial` | `cos`, `sin` | [246](../../elm/CanvasPresentation.elm#L246), [263](../../elm/CanvasPresentation.elm#L263), [264](../../elm/CanvasPresentation.elm#L264) |
| [elm/ChartTiles.elm:72](../../elm/ChartTiles.elm#L72) | `layout` | `^` |   |
| [elm/CombatPresentation.elm:231](../../elm/CombatPresentation.elm#L231) | `impact` | `exp` | [232](../../elm/CombatPresentation.elm#L232) |
| [elm/CombatPresentation.elm:245](../../elm/CombatPresentation.elm#L245) | `encodeFrame` | `exp` |   |
| [elm/CombatPresentation.elm:251](../../elm/CombatPresentation.elm#L251) | `frame` | `exp` |   |
| [elm/CombatPresentation.elm:261](../../elm/CombatPresentation.elm#L261) | `frameDecoder` | `exp` |   |
| [elm/CrewSound.elm:368](../../elm/CrewSound.elm#L368) | `draw` | `sin` | [403](../../elm/CrewSound.elm#L403), [404](../../elm/CrewSound.elm#L404) |
| [elm/FloodParticles.elm:228](../../elm/FloodParticles.elm#L228) | `draw` | `cos`, `sin` | [236](../../elm/FloodParticles.elm#L236) |
| [elm/FramePlan.elm:145](../../elm/FramePlan.elm#L145) | `shock` | `cos`, `sin` | [146](../../elm/FramePlan.elm#L146) |
| [elm/InstrumentDamage.elm:101](../../elm/InstrumentDamage.elm#L101) | `signalOpacity` | `^`, `sin` |   |
| [elm/ListenerAudio.elm:149](../../elm/ListenerAudio.elm#L149) | `engine` | `^`, `hypot3` | [189](../../elm/ListenerAudio.elm#L189) |
| [elm/ListenerAudio.elm:212](../../elm/ListenerAudio.elm#L212) | `aircraft` | `^`, `exp`, `hypot3` | [221](../../elm/ListenerAudio.elm#L221), [223](../../elm/ListenerAudio.elm#L223) |
| [elm/PhotoCapture.elm:295](../../elm/PhotoCapture.elm#L295) | `lighting` | `cos`, `sin` |   |
| [elm/ReefLayout.elm:61](../../elm/ReefLayout.elm#L61) | `patch` | `cos`, `sin` | [65](../../elm/ReefLayout.elm#L65), [107](../../elm/ReefLayout.elm#L107) |
| [elm/ReefLayout.elm:149](../../elm/ReefLayout.elm#L149) | `arm` | `cos`, `sin` | [153](../../elm/ReefLayout.elm#L153) |
| [elm/RenderMath.elm:297](../../elm/RenderMath.elm#L297) | `operation` | `exp`, `hypot2`, `hypot3` | [325](../../elm/RenderMath.elm#L325), [403](../../elm/RenderMath.elm#L403), [418](../../elm/RenderMath.elm#L418), [472](../../elm/RenderMath.elm#L472) |
| [elm/RenderMath.elm:528](../../elm/RenderMath.elm#L528) | `scalarMath` | `cbrt`, `exp`, `expm1`, `tanh` | [529](../../elm/RenderMath.elm#L529), [530](../../elm/RenderMath.elm#L530), [531](../../elm/RenderMath.elm#L531) |
| [elm/RenderMechanics.elm:17](../../elm/RenderMechanics.elm#L17) | `bearing` | `Mechanics.bearing` |   |
| [elm/RenderMechanics.elm:22](../../elm/RenderMechanics.elm#L22) | `distance` | `Mechanics.distance` |   |
| [elm/RenderMechanics.elm:27](../../elm/RenderMechanics.elm#L27) | `separation` | `Mechanics.separation` |   |
| [elm/ReplayCamera.elm:59](../../elm/ReplayCamera.elm#L59) | `torpedoView` | `cos`, `hypot2`, `sin` | [61](../../elm/ReplayCamera.elm#L61) |
| [elm/ReplayCamera.elm:147](../../elm/ReplayCamera.elm#L147) | `nearbyView` | `atan2`, `hypot2`, `hypot3` | [148](../../elm/ReplayCamera.elm#L148), [153](../../elm/ReplayCamera.elm#L153) |
| [elm/ReplayCamera.elm:195](../../elm/ReplayCamera.elm#L195) | `view` | `asin` |   |
| [elm/ReplayCodec.elm:172](../../elm/ReplayCodec.elm#L172) | `fingerprintInputs` | `sin` |   |
| [elm/ReplayGestures.elm:27](../../elm/ReplayGestures.elm#L27) | `distance` | `hypot2` |   |
| [elm/ReplayGestures.elm:87](../../elm/ReplayGestures.elm#L87) | `wheel` | `exp` |   |
| [elm/ReplayGestures.elm:92](../../elm/ReplayGestures.elm#L92) | `wheelScale` | `exponential` |   |
| [elm/ReplayPasses.elm:42](../../elm/ReplayPasses.elm#L42) | `gapToHull` | `hypot3` | [46](../../elm/ReplayPasses.elm#L46) |
| [elm/ReplayTimeline.elm:50](../../elm/ReplayTimeline.elm#L50) | `duplicate` | `hypot2` |   |
| [elm/RescuePresentation.elm:118](../../elm/RescuePresentation.elm#L118) | `diver` | `sin` | [132](../../elm/RescuePresentation.elm#L132) |
| [elm/RescuePresentation.elm:152](../../elm/RescuePresentation.elm#L152) | `launch` | `atan2` |   |
| [elm/SceneCamera.elm:86](../../elm/SceneCamera.elm#L86) | `orbitCamera` | `^`, `cos`, `sin` | [90](../../elm/SceneCamera.elm#L90), [94](../../elm/SceneCamera.elm#L94), [98](../../elm/SceneCamera.elm#L98), [112](../../elm/SceneCamera.elm#L112) |
| [elm/SceneCamera.elm:139](../../elm/SceneCamera.elm#L139) | `roverCamera` | `cos`, `sin` | [143](../../elm/SceneCamera.elm#L143) |
| [elm/SceneLighting.elm:131](../../elm/SceneLighting.elm#L131) | `plan` | `^` |   |
| [elm/SceneTerrain.elm:43](../../elm/SceneTerrain.elm#L43) | `surface` | `cos`, `sin` |   |
| [elm/SceneTerrain.elm:63](../../elm/SceneTerrain.elm#L63) | `stretch` | `^` |   |
| [elm/SceneTerrain.elm:162](../../elm/SceneTerrain.elm#L162) | `drift` | `cos`, `sin` | [170](../../elm/SceneTerrain.elm#L170) |
| [elm/SceneVessels.elm:154](../../elm/SceneVessels.elm#L154) | `pose` | `hypot`, `sin` | [186](../../elm/SceneVessels.elm#L186), [190](../../elm/SceneVessels.elm#L190) |
| [elm/SceneVessels.elm:244](../../elm/SceneVessels.elm#L244) | `decoder` | `hypot` |   |
| [elm/SceneVessels.elm:249](../../elm/SceneVessels.elm#L249) | `frame` | `hypot` |   |
| [elm/SchoolFish.elm:67](../../elm/SchoolFish.elm#L67) | `ring` | `cos`, `sin` | [80](../../elm/SchoolFish.elm#L80) |
| [elm/SchoolFish.elm:122](../../elm/SchoolFish.elm#L122) | `eye` | `cos`, `sin` |   |
| [elm/SeaShading.elm:38](../../elm/SeaShading.elm#L38) | `columnLight` | `^`, `exp`, `sqrt` | [39](../../elm/SeaShading.elm#L39), [40](../../elm/SeaShading.elm#L40), [41](../../elm/SeaShading.elm#L41) |
| [elm/SonarImaging.elm:84](../../elm/SonarImaging.elm#L84) | `decoder` | `hypot2`, `hypot3` |   |
| [elm/SonarImaging.elm:198](../../elm/SonarImaging.elm#L198) | `scanLine` | `hypot2`, `hypot3` |   |
| [elm/SonarImaging.elm:217](../../elm/SonarImaging.elm#L217) | `prepare` | `cos`, `hypot2`, `hypot3`, `sin` | [218](../../elm/SonarImaging.elm#L218), [242](../../elm/SonarImaging.elm#L242), [244](../../elm/SonarImaging.elm#L244) |
| [elm/SonarImaging.elm:292](../../elm/SonarImaging.elm#L292) | `classify` | `^` |   |
| [elm/SonarImaging.elm:323](../../elm/SonarImaging.elm#L323) | `encodeWreck` | `cos`, `sin` | [324](../../elm/SonarImaging.elm#L324) |
| [elm/SonarImaging.elm:350](../../elm/SonarImaging.elm#L350) | `scopeEcho` | `cos`, `hypot`, `sin` | [357](../../elm/SonarImaging.elm#L357) |
| [elm/SonarImaging.elm:372](../../elm/SonarImaging.elm#L372) | `trackEcho` | `^`, `cos`, `sin`, `sqrt` | [380](../../elm/SonarImaging.elm#L380), [381](../../elm/SonarImaging.elm#L381) |
| [elm/SonarImaging.elm:419](../../elm/SonarImaging.elm#L419) | `scopePixel` | `hypot`, `sqrt` | [440](../../elm/SonarImaging.elm#L440) |
| [elm/SonarImaging.elm:471](../../elm/SonarImaging.elm#L471) | `trackPixel` | `cos` |   |
| [elm/SonarImaging.elm:518](../../elm/SonarImaging.elm#L518) | `seabed` | `sin` | [526](../../elm/SonarImaging.elm#L526) |
| [elm/SonarPlot.elm:88](../../elm/SonarPlot.elm#L88) | `strength` | `exponential` |   |
| [elm/SonarPlot.elm:132](../../elm/SonarPlot.elm#L132) | `trace` | `exponential`, `sin` | [134](../../elm/SonarPlot.elm#L134) |
| [elm/SonarStrip.elm:67](../../elm/SonarStrip.elm#L67) | `decoder` | `hypot2` |   |
| [elm/SonarStrip.elm:185](../../elm/SonarStrip.elm#L185) | `printWreck` | `hypot` |   |
| [elm/SonarStrip.elm:333](../../elm/SonarStrip.elm#L333) | `drawHit` | `sin` |   |
| [elm/StationGeometry.elm:139](../../elm/StationGeometry.elm#L139) | `compass` | `atan2`, `hypot2` | [143](../../elm/StationGeometry.elm#L143) |
| [elm/StationGeometry.elm:188](../../elm/StationGeometry.elm#L188) | `orbitFov` | `atan`, `tan` |   |
| [elm/StationGestures.elm:34](../../elm/StationGestures.elm#L34) | `center` | `hypot2` |   |
| [elm/StationGestures.elm:78](../../elm/StationGestures.elm#L78) | `interpret` | `exp` |   |
| [elm/StationInput.elm:86](../../elm/StationInput.elm#L86) | `stepDrag` | `hypot2` |   |
| [elm/StationInput.elm:232](../../elm/StationInput.elm#L232) | `rangeStep` | `logBase` |   |
| [elm/StationSound.elm:24](../../elm/StationSound.elm#L24) | `decoder` | `exp` |   |
| [elm/StationSound.elm:89](../../elm/StationSound.elm#L89) | `weatherMix` | `exponential` |   |
| [elm/StatusTicker.elm:165](../../elm/StatusTicker.elm#L165) | `lightning` | `Mechanics.bearing`, `Mechanics.distance` | [167](../../elm/StatusTicker.elm#L167) |
| [elm/SternParticles.elm:209](../../elm/SternParticles.elm#L209) | `spray` | `cos`, `sin`, `sqrt` | [223](../../elm/SternParticles.elm#L223), [231](../../elm/SternParticles.elm#L231), [235](../../elm/SternParticles.elm#L235) |
| [elm/SubmarineGeometry.elm:112](../../elm/SubmarineGeometry.elm#L112) | `screw` | `^`, `atan`, `cos`, `sin`, `sqrt` | [120](../../elm/SubmarineGeometry.elm#L120), [124](../../elm/SubmarineGeometry.elm#L124), [128](../../elm/SubmarineGeometry.elm#L128), [138](../../elm/SubmarineGeometry.elm#L138), [140](../../elm/SubmarineGeometry.elm#L140), [141](../../elm/SubmarineGeometry.elm#L141), [142](../../elm/SubmarineGeometry.elm#L142) |
| [elm/SubmarineGeometry.elm:209](../../elm/SubmarineGeometry.elm#L209) | `foil` | `sin` |   |
| [elm/SubmarineGeometry.elm:264](../../elm/SubmarineGeometry.elm#L264) | `layout` | `cos`, `sin` |   |
| [elm/SurfaceHull.elm:80](../../elm/SurfaceHull.elm#L80) | `profile` | `^` | [84](../../elm/SurfaceHull.elm#L84), [95](../../elm/SurfaceHull.elm#L95) |
| [elm/SurfaceShipModel.elm:188](../../elm/SurfaceShipModel.elm#L188) | `spar` | `asin`, `atan2`, `hypot3` | [191](../../elm/SurfaceShipModel.elm#L191) |
| [elm/SwimmerMesh.elm:127](../../elm/SwimmerMesh.elm#L127) | `encodeBody` | `cos`, `sin` | [153](../../elm/SwimmerMesh.elm#L153) |
| [elm/SwimmerModel.elm:92](../../elm/SwimmerModel.elm#L92) | `skinPoint` | `cos`, `sin` | [93](../../elm/SwimmerModel.elm#L93) |
| [elm/TetherMesh.elm:33](../../elm/TetherMesh.elm#L33) | `plan` | `exponential`, `hypot` |   |
| [elm/TetherMesh.elm:53](../../elm/TetherMesh.elm#L53) | `line` | `cos`, `exponential`, `hypot`, `sin` | [57](../../elm/TetherMesh.elm#L57), [72](../../elm/TetherMesh.elm#L72), [76](../../elm/TetherMesh.elm#L76), [80](../../elm/TetherMesh.elm#L80) |
| [elm/TorpedoPresentation.elm:119](../../elm/TorpedoPresentation.elm#L119) | `expandRing` | `^` |   |
| [elm/TorpedoPresentation.elm:265](../../elm/TorpedoPresentation.elm#L265) | `bubble` | `cos`, `sin` |   |
| [elm/UnderseaMotion.elm:57](../../elm/UnderseaMotion.elm#L57) | `frameCount` | `hypot2`, `hypot3` | [58](../../elm/UnderseaMotion.elm#L58) |
| [elm/UnderseaMotion.elm:128](../../elm/UnderseaMotion.elm#L128) | `fishTrack` | `atan2`, `hypot`, `hypot3` | [129](../../elm/UnderseaMotion.elm#L129) |
| [elm/UnderseaMotion.elm:156](../../elm/UnderseaMotion.elm#L156) | `fish` | `cos`, `hypot`, `hypot3`, `sin` | [160](../../elm/UnderseaMotion.elm#L160), [164](../../elm/UnderseaMotion.elm#L164), [182](../../elm/UnderseaMotion.elm#L182), [193](../../elm/UnderseaMotion.elm#L193) |
| [elm/UnderseaMotion.elm:237](../../elm/UnderseaMotion.elm#L237) | `swimmer` | `atan2`, `cos`, `hypot`, `sin` | [239](../../elm/UnderseaMotion.elm#L239), [284](../../elm/UnderseaMotion.elm#L284), [287](../../elm/UnderseaMotion.elm#L287), [289](../../elm/UnderseaMotion.elm#L289) |
| [elm/UnderseaMotion.elm:299](../../elm/UnderseaMotion.elm#L299) | `advance` | `hypot`, `hypot3` | [302](../../elm/UnderseaMotion.elm#L302) |
| [elm/WakeRibbons.elm:191](../../elm/WakeRibbons.elm#L191) | `row` | `cos`, `expm1`, `sin`, `sqrt` | [202](../../elm/WakeRibbons.elm#L202), [203](../../elm/WakeRibbons.elm#L203), [204](../../elm/WakeRibbons.elm#L204) |
| [elm/WeatherEffects.elm:69](../../elm/WeatherEffects.elm#L69) | `calculate` | `exp`, `hypot` | [88](../../elm/WeatherEffects.elm#L88) |
| [elm/WeatherEffects.elm:122](../../elm/WeatherEffects.elm#L122) | `sky` | `cos` |   |
| [elm/WeatherEffects.elm:138](../../elm/WeatherEffects.elm#L138) | `pulse` | `^`, `exp` | [140](../../elm/WeatherEffects.elm#L140), [142](../../elm/WeatherEffects.elm#L142) |
| [elm/WeatherEffects.elm:172](../../elm/WeatherEffects.elm#L172) | `charge` | `^`, `sqrt` |   |
| [elm/WeatherEffects.elm:248](../../elm/WeatherEffects.elm#L248) | `trail` | `cos`, `sin` |   |
| [elm/WeatherEffects.elm:266](../../elm/WeatherEffects.elm#L266) | `flash` | `exp`, `hypot` | [278](../../elm/WeatherEffects.elm#L278), [290](../../elm/WeatherEffects.elm#L290) |
| [elm/WeatherEffects.elm:337](../../elm/WeatherEffects.elm#L337) | `shell` | `sin` |   |
| [elm/WeatherGeometry.elm:56](../../elm/WeatherGeometry.elm#L56) | `grids` | `^` | [59](../../elm/WeatherGeometry.elm#L59) |
| [elm/WhaleSwim.elm:76](../../elm/WhaleSwim.elm#L76) | `swim` | `cos`, `sin` | [80](../../elm/WhaleSwim.elm#L80), [89](../../elm/WhaleSwim.elm#L89) |
| [elm/WreckPresentation.elm:97](../../elm/WreckPresentation.elm#L97) | `deform` | `cos` |   |
| [scripts/build-render-math.mjs:157](../../scripts/build-render-math.mjs#L157) | `JavaScript` | `exp`, `hypot` | [158](../../scripts/build-render-math.mjs#L158), [159](../../scripts/build-render-math.mjs#L159), [160](../../scripts/build-render-math.mjs#L160), [174](../../scripts/build-render-math.mjs#L174), [219](../../scripts/build-render-math.mjs#L219), [235](../../scripts/build-render-math.mjs#L235), [237](../../scripts/build-render-math.mjs#L237), [290](../../scripts/build-render-math.mjs#L290), [291](../../scripts/build-render-math.mjs#L291), [344](../../scripts/build-render-math.mjs#L344) |
| [src/audio.js:191](../../src/audio.js#L191) | `JavaScript` | `hypot` |   |
| [src/chart-relief.js:49](../../src/chart-relief.js#L49) | `JavaScript` | `log2` |   |
| [src/page-canvas.js:78](../../src/page-canvas.js#L78) | `JavaScript` | `cos`, `hypot`, `sin` | [80](../../src/page-canvas.js#L80), [86](../../src/page-canvas.js#L86), [121](../../src/page-canvas.js#L121), [193](../../src/page-canvas.js#L193), [197](../../src/page-canvas.js#L197), [203](../../src/page-canvas.js#L203) |
| [src/page-pointer.js:214](../../src/page-pointer.js#L214) | `JavaScript` | `exp` |   |
| [src/play-recording.js:76](../../src/play-recording.js#L76) | `JavaScript` | `acos`, `asin`, `atan`, `atan2`, `cbrt`, `cos`, `exp`, `expm1`, `hypot`, `log`, `log10`, `pow`, `sin`, `tan` |   |
| [src/scene.js:260](../../src/scene.js#L260) | `JavaScript` | `**` |   |
| [src/tether.js:19](../../src/tether.js#L19) | `JavaScript` | `**` |   |

</details>

<details>
<summary>Authored GPU shader math (6 groups)</summary>

| First site | Enclosing function or source language | Operations and callback references | Further lines |
| --- | --- | --- | --- |
| [src/atmosphere.js:28](../../src/atmosphere.js#L28) | `GLSL` | `asin`, `atan`, `length`, `normalize`, `pow`, `sin`, `sqrt` | [31](../../src/atmosphere.js#L31), [32](../../src/atmosphere.js#L32), [33](../../src/atmosphere.js#L33), [34](../../src/atmosphere.js#L34), [35](../../src/atmosphere.js#L35), [40](../../src/atmosphere.js#L40), [42](../../src/atmosphere.js#L42), [44](../../src/atmosphere.js#L44), [47](../../src/atmosphere.js#L47), [50](../../src/atmosphere.js#L50), [69](../../src/atmosphere.js#L69) |
| [src/blast-cloud.js:14](../../src/blast-cloud.js#L14) | `GLSL` | `cos`, `exp`, `length`, `sin`, `sqrt` | [16](../../src/blast-cloud.js#L16), [17](../../src/blast-cloud.js#L17), [23](../../src/blast-cloud.js#L23), [24](../../src/blast-cloud.js#L24), [33](../../src/blast-cloud.js#L33), [40](../../src/blast-cloud.js#L40), [41](../../src/blast-cloud.js#L41), [43](../../src/blast-cloud.js#L43) |
| [src/combat-scene.js:100](../../src/combat-scene.js#L100) | `GLSL` | `normalize`, `pow` | [102](../../src/combat-scene.js#L102) |
| [src/scene.js:58](../../src/scene.js#L58) | `GLSL` | `cos`, `exp`, `length`, `normalize`, `pow`, `sin` | [63](../../src/scene.js#L63), [67](../../src/scene.js#L67), [68](../../src/scene.js#L68), [72](../../src/scene.js#L72), [76](../../src/scene.js#L76), [77](../../src/scene.js#L77), [81](../../src/scene.js#L81), [91](../../src/scene.js#L91), [94](../../src/scene.js#L94), [98](../../src/scene.js#L98), [147](../../src/scene.js#L147), [148](../../src/scene.js#L148), [170](../../src/scene.js#L170), [177](../../src/scene.js#L177), [187](../../src/scene.js#L187), [190](../../src/scene.js#L190), [205](../../src/scene.js#L205) |
| [src/undersea.js:112](../../src/undersea.js#L112) | `GLSL` | `sin` |   |
| [elm/SeaShading.elm:87](../../elm/SeaShading.elm#L87) | `GLSL` | `cos`, `sin` | [89](../../elm/SeaShading.elm#L89), [93](../../elm/SeaShading.elm#L93) |

</details>
