import assert from 'node:assert/strict';
import {test} from 'node:test';

if (process.env.QUIET_DEPTHS_MUTATION_REPORT_LOAD_FAILURE === '1') {
  throw new Error('Fixture failed before registering tests');
}

test('ordinary success', () => assert.equal(2, 2));
test('ordinary failure', () => assert.equal(1, 2));
