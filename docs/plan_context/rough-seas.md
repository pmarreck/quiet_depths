# Rough seas

The simulation uses east and north in meters, water height in meters above
mean sea level, and positive submarine depth below that level. The wave
clock advances with the patrol and is saved. Conditions provide the wave
amplitude and speed, and a steady or changing wind in km/h. Wind varies
with the patrol seed as well as weather, so clear skies can accompany large
seas. The prevailing easterly is a setting of this model.

| Entry point | Inputs and outputs |
| --- | --- |
| `Sim.SurfaceMotion.surfaceHeight` | East, north, time and sea readings give water height. The periscope, wake, splash effects and camera depth all query this surface. |
| `Sim.WavePacket` | A bounded group travels more slowly than its crests. It fades smoothly into the background sea. Its signed carrier produces both high crests and deep troughs. |
| `Sim.SurfaceMotion.hullSupport` | A height sampler and longitudinal and transverse support distances give heave and slopes from five water heights. The sampler can be supplied by a different sea model. |
| `Sim.VesselSea.ride` | Hull dimensions set the support distances and response lag. The output is heave, pitch and roll. Rescue launches and surface ships share this function. Submarines use their own depth-dependent response. |
| `Sim.VesselSea.helm` and `weatherMotion` | Course and speed determine a working helm's response. Disabled vessels drift leeward. Low freeboard and broadside roll can cause swamping and capsize. Capsized craft continue through ordinary flooding and sinking. |
| `SeaShading.shader` | Generates the GPU height and slope functions from the same wave coefficients used on CPU. The renderer uses the slopes for whitecaps and spindrift. |

The hull response approximates the effect of displacement and inertia
using its hull dimensions and a lag. Sinking uses the game's flooding
and foundering rules. A sailing game can reuse the height and support
functions as inputs to a rigid-body model with mass distribution,
righting moments, sail forces and changing loads. A spatial wind field
and shallow-water refraction would also affect routes close to shore. The
wave components and groups follow common real-time wave modeling ideas.
[NVIDIA GPU Gems on water simulation](https://developer.nvidia.com/gpugems/gpugems/part-i-natural-effects/chapter-1-effective-water-simulation-physical-models)
· [NOAA on rogue wave formation](https://oceanservice.noaa.gov/facts/roguewaves.html)

## Sailboats and Greybank

`Sim.Sailing` computes apparent wind from the east wind and the boat's
forward speed. The Bermuda rig produces drive and side load. Water drag
limits speed, and a weighted bulb keel and hull stability balance the sail's
heeling moment. Waves roll the boat around that steady heel. The model uses
an approximate sail polar and righting curve. Calm-start peacetime patrols
include three boats on a triangle south of Greybank. The course, current
tack, and sail trim survive a save.

The Greybank waterfront sits at the existing resupply point. Red nuns are
to starboard and green cans to port when returning west to the harbor.
The race uses red-and-white safe-water marks. Their moorings include a
rope pennant, suspended chain and mushroom anchor. Bells respond to wave
motion. A rotating light marks Greybank's shoal, and its foghorn sounds in
dense fog. [U.S. Coast Guard aids to navigation](https://navcen.uscg.gov/sites/default/files/pdf/navRules/US_ATON_Guide.pdf)

## Ocean surface and hull coupling

The [Arc Blanc paper by Algis et al.](https://jcgt.org/published/0014/01/05/paper.pdf)
separates open water, forces on the hull and the waves the hull creates.
Quiet Depths uses the five long waves and traveling group for swell. The
surface shader adds 28 shorter waves in seven directional bands. Each travels
at its deep-water frequency. The gradients of horizontal displacement
sharpen highlights and mark where crests fold into foam. Screen-space
derivatives filter out ripples smaller than a pixel. The sky and clouds
reflect in the water. Two ellipsoids approximate the surfaced hull and sail
for reflections.

### Volumetric sky

[Lovis Odin’s Cloud Lab](https://github.com/lovisdotio/cloud-lab) inspired
the use of seeded volumes, erosion at several scales and light sampled
through the cloud. Quiet Depths generates its own repeating 3D field and
uses the patrol’s weather map to group the billows into banks. No cloud
assets or external requests are needed.

A WebGL pass traces the cloudy layer in every direction. It stores direct
light, ambient light, haze and opacity in a panorama. The sky and sea
both sample it, so a cloud can hide a sun glint or the moon. The shader
adds fine ice clouds, stars, lightning and the lunar texture separately.
The angle of the light, coverage, wind shear, seed and integrated wave
clock come from the patrol. All the extra detail is visual. Individual
gaps have no effect on gameplay visibility.

Camera turns reuse the panorama. The eye and wind shift the lookup
between updates. A second map fills in strips and blends in only when
complete. A change of patrol, a rewind or a large jump rebuilds the
whole view. The renderer skips the cloud pass underwater.

### A wake you can cross

Once a second the patrol samples the hull, sail and masts against the
moving waterline. The leading intersection, heading, speed and exposed
cross section determine where each pair of waves starts and how fast it
spreads. Motion astern puts the source at the opposite end. Each crossing
stays at its world position and expires after 26 patrol seconds.

The local model uses traveling crests with a compact, volume-balanced
profile. The lateral velocity head sets their amplitude. Their arms
follow the Kelvin wake angle and lose energy as they spread. A one-meter
limit bounds displacement when crests overlap. Each frame the renderer
receives the same coefficients from Elm, displaces the nearby one-meter
water grid and adds the analytic slopes to its normals. Submerged hull
lighting samples the local swell and wake and fades out as the plating
emerges.

The water shader uses wake height and steepness to scatter patches of
foam along breaking crests. A top-down coverage map around the boat
preserves the moving bow and the narrow cut of a raised periscope at
25 cm resolution. Only the water surface draws the foam. Swell, fog,
daylight and moonlight affect it there. The shader filters out bubbles
smaller than a pixel as the camera pulls away.

In the other direction, six water heights support the port and starboard
shoulders at the bow, amidships and stern. The mean lift and longitudinal
and transverse differences affect heave, pitch and roll. The resulting
pose and disturbed waterline determine the next crossing. Surface vessels
and the scope also sample the disturbed sea. Depth orders and the saved
wave clock retain their normal meanings.

This approximation keeps the simulation in Elm and CoreMath. The saved
crossings suffice to reconstruct the field during replay. The GPU handles
short-wave lighting and never writes back to the simulation. Only the
player submarine emits this wake. The paper's full spectral transform,
moving fluid grids, horizontal transport and rigid-body drag solver are
outside this model.

### Looking through waves

From above water in Orbit and replay, the sea bends each camera ray at
the moving surface using the local wave normal and an air-to-water index
ratio of 1/1.333. Three soft ellipsoids in the submarine's frame approximate
the bow, tapered stern and sail. A longer path through water softens the
outline and lowers contrast. The silhouette darkens the transmitted light
before the sky reflection, glints and foam are added.

The effect fades between 9 and 15 m below the local surface. Crests and
troughs can hide and reveal the hull near that limit. This approximation
runs in the water shader and cannot feed sightings back into a patrol.

### Verification

The sea check compares fixed orbit frames with refraction enabled, with
matching refractive indices and with the silhouette switched off. It
checks for a visible hull at 6 and 12 m, a change from refraction at two
viewing angles at 12 m and identical pixels across all three modes at 18 m.

The browser sky check measures the contributions of clouds in both the
sky and water at 390 × 844. It checks that turning the camera reuses
the panorama, a strip refresh matches a single full pass, and changing
the sun relights the same volume without changing the outline.

The browser sea check compares 1,275 GPU heights and slope pairs with
the CPU sampler, including two overlapping wakes. It compares the same
orbit frame with and without projected sunlight, both above water in a
trough and submerged. In a 390 × 844 view, it measures the separate
contributions of waterline detail, crest foam and displacement, checks
a raised periscope and verifies that the wake clears when the history
empties. The simulation checks crest and trough balance,
travel and decay, mirrored roll, changed trim, response after restoring
a patrol, and isolation of captured replay frames.

For the cutover, the same 72-second patrol ran in Chromium, Firefox and
Linux WebKit. The patrol turned at second 12, reloaded at second 23 and
ordered a dive at second 26. All three browsers produced identical
per-second world digests, hull poses and crossing lists. The trail was
empty by second 72. The desktop and 390 × 844 viewport checks cover
rendering.

On 2026-12-17, the player reported that the game had been running well
throughout regular iPhone playtesting. That covers the practical phone
check. The report included no separate assessment of individual water
effects or measurements of temperature and power use.

The archive comparison covered 25,080 commands and 993 world samples in
17 recordings. Twelve recordings needed new Node world digests. For
eleven, substituting the previous crossing history reproduced every old
digest. The surface rescue also had three samples with small downstream
position and acoustic changes. All commands, actions, results, exceptions,
sample indices and other engine records stayed intact.
