// The browser checks scripts/browser-checks.mjs runs: every script here named
// browser-check.mjs or browser-<name>-check.mjs, found by name so a new check
// cannot be left out of the build. Each takes CDP_URL SITE_URL, then any
// arguments listed for it below.
import {readdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

export const CHECK_NAME = /^browser(-[a-z]+)*-check\.mjs$/;
// Cover 2 patrol seconds at 1x and another 80 at 20x on every mission.
const ARGS = {'browser-check.mjs': ['', '2', '4']};

export function browserChecks(dir = fileURLToPath(new URL('.', import.meta.url))) {
  return readdirSync(dir).filter(name => CHECK_NAME.test(name)).sort().map(script => ({script, args: ARGS[script] ?? []}));
}

// Each patrol starts on a cleared origin, then measures its own saved world.
// Divide the catalog, keeping both rates and every sample with its mission.
// Small builders run the same groups in one browser.
export function browserGroups(checks, missions, cores) {
  const groups = [[], []];
  for (const [i, check] of checks.entries()) {
    if (check.script !== 'browser-check.mjs') {
      groups[i % 2].push(check);
      continue;
    }
    if (!missions.length || new Set(missions).size !== missions.length ||
        !missions.every(id => typeof id === 'string' && id && !id.includes(',')))
      throw Error('Expected a catalog of unique mission IDs');
    for (const [index, group] of groups.entries()) {
      const batch = missions.filter((_, j) => j % 2 === index);
      if (batch.length) group.push({...check, args: [...check.args, batch.join(',')]});
    }
  }
  return cores >= 8 ? groups.filter(group => group.length) : [groups.flat()];
}

// The longest waits in a check's run log (each line begins with its ISO time): the time
// before each line that came more than `over` seconds after the one before it, the
// longest `top` of them, longest first. The runner prints them for a check that passed,
// so a check that has become slow says where, in the build and in CI too, where its
// log does not survive.
export function slowestWaits(log, {over = 5, top = 3} = {}) {
  const waits = [];
  let before = null;
  for (const line of log.split('\n')) {
    const m = /^(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z) (.*)$/.exec(line);
    if (!m) continue;
    const at = Date.parse(m[1]);
    if (before !== null && (at - before) / 1000 > over) waits.push({seconds: (at - before) / 1000, before: m[2].slice(0, 60)});
    before = at;
  }
  return waits.sort((a, b) => b.seconds - a.seconds).slice(0, top);
}
