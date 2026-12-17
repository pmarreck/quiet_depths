# Publishing Quiet Depths

Mechatron builds both targets in [the manifest](../.mechatron-prime/targets)
for the exact `yolo` push. The site target includes the full Node and browser
suites. GitHub Pages publishes the root of `gh-pages` with `.nojekyll`.
The source branch and publication branch have separate histories.

## How the handoff works

The user timer checks the latest retained site every 45 seconds. A local
receipt for that source commit ends the check without a network request.
For a new commit the [publisher](../scripts/publish-pages.mjs) requires a
successful Mechatron result for both targets and a matching GitHub tip.
It fetches complete `yolo` history into a private bare repository.

[The release derivation](../nix/pages-release.nix) verifies that both Nix
output paths match that exact source. It copies the tested files, adds the
Git revision to the briefing and provenance, regenerates the service worker's
integrity manifest and runs the installed-site checks. The publisher reads
the resulting files as data. Only the installed publisher has GitHub access.

The publisher checks every uploaded blob against the local file, checks
the source and CI again, and advances `gh-pages` by fast-forward. It never
force-pushes. Identical content needs no new commit. GitHub's automatic
Pages job packages and deploys the branch. It runs no game build or tests.

## Operating the publisher

The service runs on the Linux CI host with read access to its retained
outputs. It needs Git, Nix, `mechatron-ci` and a signed-in `gh` with
repository contents write access. Keep credentials out of the project.
Use an account whose user services run after logout.

For first installation, set `CI_ROOTS` to the project's `yolo` directory
of retained targets. The following commands assume the service paths
are unused and the checkout is permanent. Run them from the project root.

```sh
state="${XDG_STATE_HOME:-$HOME/.local/state}/quiet-depths-pages"
units="${XDG_CONFIG_HOME:-$HOME/.config}/systemd/user"
mkdir -p "$units" "$(dirname "$state")" logs/pages-deploy
ln -s "$PWD/logs/pages-deploy" "$state"
ln -s "${CI_ROOTS:?set CI_ROOTS}" "$state/ci-roots"
nix build .#pages-publisher --out-link "$state/publisher"
cp -n ops/quiet-depths-pages.service ops/quiet-depths-pages.timer "$units/"
systemctl --user daemon-reload
(cd "$state" && QD_CI_ROOTS=ci-roots publisher/bin/quiet-depths-pages --check)
systemctl --user enable --now quiet-depths-pages.timer
```

Use **Deploy from a branch** in the Pages settings once the first
`gh-pages` commit exists. Select `gh-pages` and `/ (root)`.
The publisher is pinned by its local Nix output link. After reviewing
publisher updates, rerun the publisher build above and repeat the dry run.
The service never loads scripts from a development checkout.

## Verification and recovery

Run `scripts/verify-release.sh FULL_SOURCE_SHA` to check CI and wait for
the exact release on the live site. A publication receipt confirms the
branch update only. For a delayed release, inspect the service journal
and the GitHub Pages deployment for the generated commit.

```sh
systemctl --user status quiet-depths-pages.timer
journalctl --user -u quiet-depths-pages.service -n 30
gh run list --branch gh-pages --limit 3
```

Use `systemctl --user disable --now quiet-depths-pages.timer` to pause
new publications. A running service can finish. Correct failed checks
on `yolo`. If only the handoff failed, run the check command again,
then use `--publish` in place of `--check` to reconcile the current tip.
To roll back game content, revert the source change on `yolo` and let CI
publish the revert. Leave the generated branch history intact.
