#!/usr/bin/env bash
# Runs mutant lists (tests/mutants/*.mutants) against the committed HEAD.
#
#   scripts/mutate.sh [--dry|--check-targets] [--timeout SECONDS] LIST...
#
# Each list is a shell fragment: variable settings, then one line per mutant,
#   m FILE PERL-SUBSTITUTION LABEL "TEST FILES"
# For each mutant this applies the substitution once to FILE in a disposable
# git worktree of HEAD, runs the named tests there through `nix develop`, and
# restores FILE from git. It prints one line per mutant:
#   killed    the tests failed;
#   SURVIVED  they passed, with no test canceled;
#   UNKNOWN   anything else, such as a hang past the timeout, which counts as
#             killed only once someone has checked why;
#   DID NOT APPLY  the substitution changed nothing.
# --dry checks against the working tree, without running tests, that every
# mutant applies exactly once (a substitution matching twice would mutate
# a different place than its label says). --check-targets only validates the
# named test files, including lists whose old mutation source has retired.
set -u
root=$(CDPATH= cd "$(dirname "$0")/.." && pwd -P) || exit 2
dry=0 targets_only=0 limit=240 lists=()
while [ $# -gt 0 ]; do
  case $1 in
    --dry) dry=1 ;;
    --check-targets) dry=1; targets_only=1 ;;
    --timeout) limit=$2; shift ;;
    -*) echo "unknown option $1" >&2; exit 2 ;;
    *) lists+=("$(realpath "$1")") ;;
  esac
  shift
done
[ ${#lists[@]} -gt 0 ] || { sed -n '2,20p' "$0" | sed 's/^# \{0,1\}//'; exit 2; }

validate_test_targets() {
  local argument files=0
  for argument in "$@"; do
    case $argument in
      --test-name-pattern=*) ;;
      --*) echo "Invalid mutation test option: $argument" >&2; return 1 ;;
      *)
        [ -f "$argument" ] || { echo "Invalid mutation test target: $argument" >&2; return 1; }
        files=$((files + 1)) ;;
    esac
  done
  [ "$files" -gt 0 ] || { echo 'A mutation must name at least one test file.' >&2; return 1; }
}

if [ $dry = 1 ]; then
  cd "$root" || exit 2
  m() {
    local before once all
    local -a test_args
    read -r -a test_args <<< "${4-}"
    validate_test_targets "${test_args[@]}" || exit 2
    [ "$targets_only" = 1 ] && return
    [ -f "$1" ] || { echo "$3: SOURCE MISSING ($1)"; return; }
    before=$(cat "$1") once=$(perl -0pe "$2" "$1") all=$(perl -0pe "${2}g" "$1")
    if [ "$before" = "$once" ]; then echo "$3: DOES NOT APPLY"
    elif [ "$once" != "$all" ]; then echo "$3: MATCHES MORE THAN ONCE"; fi
  }
  for list in "${lists[@]}"; do . "$list"; done
  exit 0
fi

work=$(mktemp -d "${TMPDIR:-/tmp}/quiet-depths-mutants.XXXXXX") || exit 2
tree="$work/tree"
git -C "$root" worktree add -q --detach "$tree" HEAD || exit 2
# The worktree is this run's own; it goes when the run ends.
trap 'cd "$root" && git worktree remove --force "$tree"; rmdir "$work"' EXIT
cd "$tree" || exit 2
m() {
  local file=$1 pattern=$2 label=$3 tests=$4 t0 out counts verdict
  local -a test_args
  read -r -a test_args <<< "$tests"
  validate_test_targets "${test_args[@]}" || exit 2
  [ -f "$file" ] || { echo "Invalid mutation source: $file" >&2; exit 2; }
  perl -0pi -e "$pattern" "$file"
  if git diff --quiet -- "$file"; then echo "$label: DID NOT APPLY"; return; fi
  t0=$(date +%s)
  out=$(timeout "$limit" nix develop -c node --experimental-transform-types --no-warnings --test "${test_args[@]}" 2>&1 | sed 's/\x1b\[[0-9;]*m//g')
  counts=$(echo "$out" | grep -E "^ℹ (pass|fail|cancelled)" | tr '\n' ' ')
  if echo "$out" | grep -qE "^ℹ fail [1-9]"; then verdict=killed
  elif echo "$out" | grep -qE "^ℹ fail 0" && echo "$out" | grep -qE "^ℹ cancelled 0"; then verdict=SURVIVED
  else verdict=UNKNOWN; fi
  echo "$label: $verdict ($counts$(( $(date +%s) - t0 ))s)"
  git checkout -q -- "$file"
  git diff --quiet -- "$file" || { echo "could not restore $file" >&2; exit 1; }
}
for list in "${lists[@]}"; do . "$list"; done
