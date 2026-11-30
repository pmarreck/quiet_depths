# The ROV's line and its way home

Owner's playtest, 2026-11-30, recorded as ideas for after the Elm cutover;
not started.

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

Both change gameplay, so each gets behavior tests of its own in Elm when it
is built.
