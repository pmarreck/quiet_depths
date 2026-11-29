// The browser checks scripts/browser-checks.mjs runs: every script here named
// browser-check.mjs or browser-<name>-check.mjs, found by name so a new check
// cannot be left out of the build. Each takes CDP_URL SITE_URL, then any
// arguments listed for it below.
import {readdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

export const CHECK_NAME = /^browser(-[a-z]+)*-check\.mjs$/;
// Arguments a check takes in the build: browser-check.mjs plays every mission
// for 2 s at 1x and 4 s at 20x, enough to begin and run each one, rather
// than its default 8 s and 20 s.
const ARGS = {'browser-check.mjs': ['', '2', '4']};

export function browserChecks(dir = fileURLToPath(new URL('.', import.meta.url))) {
  return readdirSync(dir).filter(name => CHECK_NAME.test(name)).sort().map(script => ({script, args: ARGS[script] ?? []}));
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
