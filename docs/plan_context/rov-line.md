# The ROV's line and its way home

Owner's playtest on November 30, 2026, recorded for after the Elm cutover.

- **What happened:** after photographing a wreck, the ROV began its
  automatic return to the submarine and got stuck behind that wreck. The
  owner got it free by raising the submarine. The ROV then kept trying to
  catch up and followed the boat for a while at the end of its line, which
  the owner noted is about what a tethered vehicle would do.
- **Idea 1, routing:** on its automatic return, the ROV routes around
  wrecks and boats instead of pressing against them.
- **Idea 2, line tension:** simulate the tension in the line. Past a limit
  the line parts and the ROV is lost. The lost ROV stays in the world: it
  sinks to the bottom, gently tumbling, its line trailing behind it. Once
  it reaches the bottom, the line settles to the bottom too, and from then
  on nothing more needs animating.

## Recovery route

The controller projects the same capsules that stop the ROV in manual
flight onto the approach to the hatch. It allows for four seconds of
vessel motion, chooses the nearest clear depth and changes depth before
applying forward thrust. After a crossing it brakes in the outboard lane
before closing on the hatch. It checks again as the vessels move.

This is a local choice of a clear passage above or below an obstacle.
Where there is no safe vertical passage the normal collision rules still
apply. It does not plan a horizontal route through a crowded harbor.

The two regression patrols put a wreck and a surface vessel between the
ROV and the hatch. The original controller damaged the ROV in each case.
The first detour cleared both obstacles but approached the submarine too
fast. Both now return with the submarine and ROV intact.

The recorded survey patrol started with the ROV 46.7 m from the submarine.
After two patrol minutes the previous controller was still 33.7 m away.
The corrected route reaches the dock after 59.5 seconds without another
impact. The test keeps all 13 original whole-world hashes. It also pins
the new route and reconstructs the old checkpoints from the previously
recorded ROV fields, battery use and the single recovery event.

## Tether loss

The first 90 m pay out freely. The last 10 m resist further separation.
Rapid outward motion increases the load so a line can part before the
100 m control limit. The model uses center separation for that limit,
including depth. The cue at 70 m remains in place.

When the tether parts, the ROV pitches and turns during descent. Sixteen
sections trail from its cable gland. Each sinks under its own weight and
can be pulled along by the preceding section. Each samples the local bed
when it moves sideways. Once both the vehicle and cable have settled,
their positions stay fixed. The saved patrol records the fall and cable
only after a break. Exhausting the battery remains a separate loss.

Behavior checks cover slack, steady tension, sudden load, permanent loss,
restoring a falling ROV and every section's final depth. The installed
browser check compares underwater views with and without the vehicle and
its trailing cable separately.
