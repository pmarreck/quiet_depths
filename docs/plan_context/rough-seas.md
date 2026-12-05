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
