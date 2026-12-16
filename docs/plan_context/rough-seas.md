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

## Ocean surface study

The [Arc Blanc paper by Algis et al.](https://jcgt.org/published/0014/01/05/paper.pdf)
separates the open ocean, forces on hulls and the waves hulls generate.
Section 3 fits the existing renderer. Keep the five long waves and the
traveling group in the shared height sampler. The last regular wave has a
wavenumber of 0.31 radians per meter, leaving wavelengths shorter than
about 20 meters available for shading.

A local prototype against `9fbb31d` sampled 28 short waves in seven bands
directly in the water fragment shader. Each travels at the deep-water
frequency for its wavelength. Horizontal displacement gradients sharpen
the normals and indicate where foam should form. Screen-space derivatives
filter out waves smaller than a pixel. The prototype also reflected the
sky and cloud field and approximated the player's hull and sail with two
ellipsoids. Those lighting choices are specific to the game.

The prototype used hand-selected frequencies and directions. It did
not run the paper's full spectral transform or feed GPU results into
patrol state. True horizontal displacement would also require solving
for the water height at a given world position, as section 3.5 explains.
That affects periscope immersion, hull response, saves and replays.

The Nix preview passed the sea, orbit, moon and reconnaissance browser
checks, including 1,020 CPU and GPU sample comparisons. The underwater
control image stayed identical. For matched captures, keep the Three.js
material instance and swap only its fragment shader. Cloning the material
changed draw order and a few pixels at object edges.

Before adoption, check motion and power use on physical iPhones and
desktop browsers. The draw count stayed constant, but the fragment
shader does more work per visible pixel. Check glints at the horizon
and foam during fast time compression. For a separate wake study, start
with a single vessel in calm water where a spreading wake is easiest to
see. Section 5 uses a moving local grid per vessel, which adds memory
and simulation work as traffic increases.
