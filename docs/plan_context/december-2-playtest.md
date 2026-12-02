# December 2 playtest

The owner paused publication after finding more issues. GitHub Actions run
46957672926 was canceled before publishing the fixes in r578-3a2b28.
GitHub Pages still serves r577-28df23. The owner-only Sites version 8
was already live with r578-3a2b28 before the hold arrived.

## Audio

The owner heard game effects throughout a mission but heard neither the
evening radio nor crew chatter. Verify the playback path from a seeded patrol
and ship-time window through the browser decoder, audible gain and source
start. Keep coverage for silence during blackout, pause and external views.
Use a film-camera recording for the photograph shutter and record the
license and any edits to the clip. The game uses the unedited public MP3
preview of cabled_mess's CC0 recording of a mechanical 35 mm SLR.
[Freesound source and license](https://freesound.org/people/cabled_mess/sounds/338220/)

## Damage and repair

One hit left the dive planes at 96% condition with an 85% repair limit.
The old rule removed 15% of the previous limit on each hit, independent
of its severity. The new rule keeps a fraction of the actual damage permanent.
For example, a 4-point hit can remove 0.6 points permanently and leave 3.4
points recoverable. Retain destruction as a distinct outcome. Handle old
saves whose current condition exceeds their printed limit. The beacon and
audible alarm should start when damage occurs and retain independent
pressure, battery and threat causes as repairs finish.

## External views

The torpedo replay drew a crushed enemy submarine after a kill. Establish
whether it exceeded its damaged depth rating and distinguish flooding and
sinking from a pressure implosion. A deployed noisemaker needs a visible
external model. The lunar light already follows calendar illumination.
The sky's disk and the water reflection both follow the 1972 lunar phase
calendar. The disk samples NASA's LRO color map from the CGI Moon Kit,
resized to 1024 by 512 for the game. [NASA Scientific Visualization Studio](https://svs.gsfc.nasa.gov/4720)

The hull's wave-focused sunlight stays sharp through 5 m, then dims and
softens until it disappears at 15 m. Dimming follows the boat's depth, so
moving the orbit camera cannot restore the pattern on a deep hull. The shader
projects it onto up-facing surfaces. Submerged daylight and moonlight come
from above even after the pattern disappears.

## Deck gun

Keep manual aim available. Surface boats and aircraft should appear as
selectable deck-gun contacts when observable. Lead aircraft using their
current velocity, aim at a boat's waterline, and give aircraft hit and
damage behavior. Projectile flight and nominal aiming should share the
game's gravity and drag. Low light and poor weather should affect shot
dispersion. The aiming aid uses nominal conditions and leaves the weather
error to actual flight or dispersion.

The deck gun rechecks the selected target at each shot. Visual selection
reaches 2.2 km in sufficiently clear conditions. New rounds preserve their
trajectory through a save. The rescue and convoy-defense recordings reach
their original state digests using the trajectories their older orders specified.

## Verification

The combined changes passed all 1,117 Node tests and ten Chromium checks
through `./test`. The WebGL hull probe measured a moving pattern on upper
surfaces at 5 and 10 m, none on the belly, and none anywhere on the hull at
15 or 35 m. At 35 m the upper surface remains brighter under daylight.
Publication awaits the owner's go-ahead.
