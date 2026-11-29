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
