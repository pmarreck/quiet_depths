#!/usr/bin/env bash
# Verify the source revision, independent of the generated gh-pages commit.
#   scripts/verify-release.sh FULL_SHA [ASSET_PATH PATTERN]
set -euo pipefail
sha=${1:?supply the full yolo commit} asset=${2:-} pattern=${3:-}
[[ $sha =~ ^[0-9a-f]{40}$ ]] || { echo 'Expected a full commit ID' >&2; exit 2; }
cd "$(dirname "$0")/.."
site=https://pmarreck.github.io/quiet_depths
repo=https://github.com/pmarreck/quiet_depths.git
for _ in $(seq 1 160); do
  head=$(git ls-remote --exit-code "$repo" refs/heads/yolo | cut -f1)
  [[ $head == "$sha" ]] || { echo "Superseded by $head" >&2; exit 1; }
  result=$(mechatron-ci log --project quiet_depths --commit "$sha" --json |
    jq -r --arg sha "$sha" '.results[0] | select(.repository=="pmarreck/quiet_depths" and .commit_sha==$sha) | .status')
  case $result in
    success) break ;;
    '') sleep 15 ;;
    *) echo "Mechatron returned $result for $sha" >&2; exit 1 ;;
  esac
done
[[ $result == success ]] || { echo "Missing CI result for $sha" >&2; exit 1; }
for _ in $(seq 1 45); do
  if info=$(curl --max-time 15 -fsS "$site/build-provenance.json?rev=$sha&check=$(date +%s)") &&
    jq -e --arg sha "$sha" '.status=="verified" and .commit==$sha and .firstParentBase==$sha and
      .revision==("r"+(.baseCommitCount|tostring)+"-"+$sha[:6])' <<<"$info" >/dev/null; then
    jq -r '.revision + " " + .commit' <<<"$info"
    if [[ -n $asset ]]; then
      curl --max-time 30 -fsS "$site/$asset?rev=$sha" | rg -c -- "$pattern"
    fi
    exit 0
  fi
  sleep 10
done
echo "Pages did not serve $sha" >&2
exit 1
