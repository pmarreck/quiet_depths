import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';

const fixture = fileURLToPath(new URL('mutation-reporter-fixture.mjs', import.meta.url));
const reporter = fileURLToPath(new URL('../scripts/mutation-reporter.mjs', import.meta.url));

test('mutation reporting distinguishes assertions, empty selections and module load errors', () => {
  const env = {...process.env};
  delete env.NODE_TEST_CONTEXT;
  for (const [pattern, breakLoad, status, report] of [
    ['success', '0', 0, '1 1 0 0 0'],
    ['ordinary failure', '0', 1, '1 0 1 0 0'],
    ['unmatched', '0', 0, '0 0 0 0 0'],
    ['success', '1', 1, '0 0 0 0 1'],
  ]) {
    const result = spawnSync(process.execPath, ['--test', `--test-name-pattern=${pattern}`, `--test-reporter=${reporter}`, fixture], {
      encoding:'utf8',
      env:{...env, QUIET_DEPTHS_MUTATION_REPORT_LOAD_FAILURE:breakLoad},
    });
    assert.equal(result.status, status, result.stderr);
    assert.equal(result.stdout, `mutation-check ${report}\n`);
  }
});
