// Control C for the exact artifact: the record scripts/exact-artifact writes must be the one
// Mechatron Prime's collector (scripts/provenance.bash in mechatron-prime) wrote for the same
// commit, byte for byte. The pinned record is the collector's output for b3520eb (2026-11-29),
// all public data. A producer that counts differently, spells the primary ref differently or
// orders the fields differently fails here before it can split the derivations.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';

const script = new URL('../scripts/exact-artifact', import.meta.url).pathname;
const run = (...args) => execFileSync('sh', [script, ...args], {encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe']});
const COLLECTOR_B3520EB = '{"schema":"build-provenance/v1","available":true,"source_commit":"b3520eb5ae6f2a2ce049198004c0819d07838bfc",' +
  '"primary_ref":"refs/heads/yolo","primary_tip":"b3520eb5ae6f2a2ce049198004c0819d07838bfc","primary_base":"b3520eb5ae6f2a2ce049198004c0819d07838bfc",' +
  '"primary_count":334,"source_nar_hash":"sha256-xF3LdLAszLI2GeoUrBGkiSb0p0hR2yJaADI00Gn/nqo=","dirty":false,"revision":"r334-b3520e"}\n';

test('the record is the one Mechatron Prime\'s collector writes, byte for byte', () => {
  assert.equal(run('record', 'b3520eb5ae6f2a2ce049198004c0819d07838bfc', '334', 'sha256-xF3LdLAszLI2GeoUrBGkiSb0p0hR2yJaADI00Gn/nqo='), COLLECTOR_B3520EB);
});

test('the record refuses a short or uppercase commit, a zero or signed count and a hash that is not SRI SHA-256', () => {
  const commit = 'b3520eb5ae6f2a2ce049198004c0819d07838bfc', hash = 'sha256-xF3LdLAszLI2GeoUrBGkiSb0p0hR2yJaADI00Gn/nqo=';
  for (const args of [[commit.slice(0, 7), '334', hash], [commit.toUpperCase(), '334', hash], [commit, '0', hash], [commit, '-3', hash], [commit, '334.0', hash],
    [commit, '334', '0npadfvk5gyiifq4095yg7k8cr3hb28drdh07b77nxzwsqanp4s5'], [commit, '334', hash + 'x'], [commit, '334']])
    assert.throws(() => run('record', ...args), error => error.status === 1 || error.status === 2, args.join(' '));
});
