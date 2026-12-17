#!/usr/bin/env bash
# Runs mutant lists (tests/mutants/*.mutants) against the committed HEAD.
#
#   scripts/mutate.sh [--dry|--check-files|--check-targets] [--timeout SECONDS] LIST...
#
# Each list is a shell fragment: variable settings, then one line per mutant,
#   m FILE PERL-SUBSTITUTION LABEL "TEST FILES"
# For each mutant this applies the substitution once to FILE in a disposable
# git worktree of HEAD, builds the compiled site with the selected Node tests,
# restores FILE from git. It prints one line per mutant:
#   killed    the tests failed;
#   SURVIVED  they passed, with no test canceled;
#   UNKNOWN   anything else, such as a hang past the timeout, which counts as
#             killed only once someone has checked why;
#   DID NOT APPLY  the substitution changed nothing.
# --dry checks against the working tree, without running tests, that every
# mutant applies exactly once (a substitution matching twice would mutate
# a different place than its label says). --check-files validates both paths
# without applying substitutions. --check-targets validates the named tests
# alone, including lists whose old mutation source has retired.
set -u
root=$(CDPATH= cd "$(dirname "$0")/.." && pwd -P) || exit 2
dry=0 targets_only=0 files_only=0 limit=240 lists=()
while [ $# -gt 0 ]; do
  case $1 in
    --dry) dry=1 ;;
    --check-files) dry=1; files_only=1 ;;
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
  invalid_patterns=0
  m() {
    local before once all
    local -a test_args
    read -r -a test_args <<< "${4-}"
    validate_test_targets "${test_args[@]}" || exit 2
    [ "$targets_only" = 1 ] && return
    [ -f "$1" ] || { echo "$3: SOURCE MISSING ($1)" >&2; invalid_patterns=1; return; }
    [ "$files_only" = 1 ] && return
    before=$(cat "$1") || exit 2
    once=$(perl -0pe "$2" "$1") || exit 2
    all=$(perl -0pe "${2}g" "$1") || exit 2
    if [ "$before" = "$once" ]; then echo "$3: DOES NOT APPLY"; invalid_patterns=1
    elif [ "$once" != "$all" ]; then echo "$3: MATCHES MORE THAN ONCE"; invalid_patterns=1; fi
  }
  for list in "${lists[@]}"; do . "$list" || exit 2; done
  exit "$invalid_patterns"
fi

umask 077
mkdir -p "$root/logs/mutation-runs" || exit 2
work=$(mktemp -d "$root/logs/mutation-runs/run.XXXXXX") || exit 2
tree="$work/tree"
git -C "$root" worktree add -q --detach "$tree" HEAD || exit 2
git -C "$tree" rev-parse HEAD > "$work/source"
cleanup() {
  cd "$root" || return
  git -C "$tree" status --porcelain > "$work/final-status"
  if [ ! -s "$work/final-status" ]; then
    printf 'Removing clean mutation worktree %s at %s\n' "$tree" "$(cat "$work/source")" > "$work/cleanup"
    git worktree remove "$tree"
  else
    git -C "$tree" diff --binary HEAD > "$work/interrupted.patch"
    printf 'Retained mutation worktree and log at %s\n' "$work" >&2
  fi
}
trap cleanup EXIT
cd "$tree" || exit 2

build_selection() {
  local logfile=$1 status=0 artifact
  shift
  QUIET_DEPTHS_MUTATION_REPO="$tree" QUIET_DEPTHS_MUTATION_TESTS="$*" \
    timeout "$limit" nix build --impure --no-link --no-update-lock-file --no-write-lock-file --print-build-logs --print-out-paths --expr '
      let
        project = builtins.getFlake ("git+file://" + builtins.getEnv "QUIET_DEPTHS_MUTATION_REPO");
        args = builtins.filter (arg: builtins.isString arg && arg != "")
          (builtins.split " " (builtins.getEnv "QUIET_DEPTHS_MUTATION_TESTS"));
      in project.packages.${builtins.currentSystem}.default.override { mutationTests = args; }
    ' > "$logfile" 2>&1 || status=$?
  if [ "$status" -eq 0 ] && ! grep -q 'mutation-check ' "$logfile"; then
    artifact=$(tail -n1 "$logfile")
    nix log "$artifact" >> "$logfile" 2>&1 || return 2
  fi
  return "$status"
}

test_counts() {
  sed -n 's/^.*mutation-check \([0-9][0-9]* [0-9][0-9]* [0-9][0-9]* [0-9][0-9]* [01]\)$/\1/p' "$1" | tail -n1
}

sequence=0
m() {
  local file=$1 pattern=$2 label=$3 tests=$4 t0 counts verdict base logfile status total passed failed canceled invalid
  local -a test_args
  read -r -a test_args <<< "$tests"
  validate_test_targets "${test_args[@]}" || exit 2
  [ -f "$file" ] || { echo "Invalid mutation source: $file" >&2; exit 2; }
  base="$work/base-$(printf '%s\n' "${test_args[@]}" | git hash-object --stdin)"
  if [ ! -f "$base.valid" ]; then
    status=0
    build_selection "$base.log" "${test_args[@]}" || status=$?
    read -r total passed failed canceled invalid <<< "$(test_counts "$base.log")"
    if [ "$status" -ne 0 ] || [ "${passed:-0}" -le 0 ] || [ "$failed $canceled $invalid" != '0 0 0' ]; then
      printf 'Unmodified test selection failed. See %s\n' "$base.log" >&2
      exit 2
    fi
    touch "$base.valid"
  fi
  perl -0pi -e "$pattern" "$file"
  if git diff --quiet -- "$file"; then echo "$label: DID NOT APPLY"; return; fi
  t0=$(date +%s)
  sequence=$((sequence + 1))
  logfile="$work/$sequence-$label.log"
  status=0
  build_selection "$logfile" "${test_args[@]}" || status=$?
  read -r total passed failed canceled invalid <<< "$(test_counts "$logfile")"
  counts="pass ${passed:-?}, fail ${failed:-?}, canceled ${canceled:-?}"
  verdict=UNKNOWN
  if [ "$canceled $invalid" = '0 0' ]; then
    if [ "$status" -eq 1 ] && [ "${failed:-0}" -gt 0 ]; then verdict=killed
    elif [ "$status" -eq 0 ] && [ "$failed" = 0 ] && [ "${passed:-0}" -gt 0 ]; then verdict=SURVIVED
    fi
  fi
  echo "$label: $verdict ($counts, $(( $(date +%s) - t0 ))s). See $logfile"
  printf '%s\t%s\t%s\n' "$label" "$(git hash-object "$file")" "$file" >> "$work/restored"
  git restore --worktree -- "$file"
  git diff --quiet -- "$file" || { echo "could not restore $file" >&2; exit 1; }
}
for list in "${lists[@]}"; do . "$list"; done
