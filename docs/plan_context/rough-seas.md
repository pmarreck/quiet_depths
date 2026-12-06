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
