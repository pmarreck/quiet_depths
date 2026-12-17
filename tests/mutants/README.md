# Mutant lists

Each `.mutants` file is one mutation check from the port of the simulation
to Elm, recorded as it was run: variable settings, then one line per mutant,

    m FILE PERL-SUBSTITUTION LABEL "TEST FILES"

Run one or more with `scripts/mutate.sh LIST...` (each mutant against the
committed HEAD, in a disposable worktree), or check that every mutant still
applies exactly once with `scripts/mutate.sh --dry LIST...`.

The runner uses the site's Nix build to compile the Elm worker, linked
browser rules, and page adapters. Each test selection must pass against the
unmodified commit before the runner applies its first mutation. A build
failure, test module load failure, cancellation, or empty selection cannot
count as a kill. Logs and the exact commit are saved in `logs/mutation-runs/`.

A name with a number after it (`tick2`, `tick3`) is a rerun of the first
list's survivors after new tests, sometimes with patterns updated for code
that had changed. The results and the commits each list was written against
are in `docs/plan_context/simulation-to-elm.md`. Later changes to the code
make some patterns stop applying; the dry run names them, and a list is
brought up to date by writing a new one, as `async3` follows `async2`.

The adapter's tests were split in two on 2026-11-28; the lists that named
`tests/elm-simulation.test.mjs` now name `elm-simulation-orders.test.mjs`
too, so a rerun has the coverage each list was first run with.

The full patrol comparisons now run in separate files for the page and
worker transports. Both use the same mission catalog, orders, seeds and
tick comparisons. The extended fleet patrol runs separately from the two
rescues. Every affected list includes the new files alongside the original
targets. The adapter campaigns also exercise malformed numeric commands.

The combat and torpedo comparison tests were retired with their TypeScript
implementations during the cutover. Their six lists now target the retained
Elm behavior suites, worker display fixtures and charge-altitude geometry
parity. The historical kill counts still describe the original suites;
they are not claims about these replacement targets.

The seven lists that named the retired TypeScript systems comparison now
name the retained equipment, seabed, recovery, invalid-number and patrol
behavior suites plus worker ROV launch readings. Their historical results
likewise describe the suites used at the recorded commits.

The remaining cutover lists now name retained behavior and worker tests where
they previously named retired comparison files. Old comparison-only name
filters were removed when retargeting. These target changes do not establish
new kill counts.

Run `scripts/mutate.sh --check-targets LIST...` to validate test paths without
applying a substitution or needing a Git checkout or Perl. The complete list
inventory runs through this check in ./test. Both dry and live campaigns
reject missing or empty test targets before attempting a mutation; a live
campaign also rejects a missing source. Dry runs explicitly report retired
source files as SOURCE MISSING. To reproduce an old campaign in full, use
the recorded source commit rather than counting retired entries as coverage.
