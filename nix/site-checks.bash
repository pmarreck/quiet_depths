# Sourced by the site's installCheckPhase. Give small builders the full
# machine for each suite. Always reap both children and report both failures.
runSiteChecks() {
  local patrolPid browserPid patrolStatus=0 browserStatus=0
  checkPatrols &
  patrolPid=$!
  if (( ${NIX_BUILD_CORES:-1} < 8 )); then
    wait "$patrolPid" || patrolStatus=$?
    patrolPid=
  fi
  checkBrowser &
  browserPid=$!
  if [[ -n $patrolPid ]]; then
    wait "$patrolPid" || patrolStatus=$?
  fi
  wait "$browserPid" || browserStatus=$?
  if (( patrolStatus || browserStatus )); then
    printf 'Site verification failed (patrols %s, browser %s)\n' "$patrolStatus" "$browserStatus" >&2
    return 1
  fi
}
