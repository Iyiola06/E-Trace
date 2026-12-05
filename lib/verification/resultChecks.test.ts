import test from 'node:test';
import assert from 'node:assert/strict';
import { checkRow, primaryType, type ResultRow } from './resultChecks';

const base: ResultRow = { puId: 'A', registered: 1000, accredited: 500, votes: [101, 123, 87, 79, 100], rejected: 10 };

test('a consistent row raises no flags', () => {
  assert.deepEqual(checkRow(base), []);
});

test('accredited above registered is flagged first', () => {
  assert.equal(primaryType(checkRow({ ...base, accredited: 1200 })), 'accredited_exceeds_registered');
});

test('a 9-multiple discrepancy is a transposition suspect, others are sum mismatches', () => {
  assert.equal(primaryType(checkRow({ ...base, accredited: 509 })), 'digit_transposition');
  assert.equal(primaryType(checkRow({ ...base, accredited: 507 })), 'sum_mismatch');
});

test('identical tallies to the previous unit are flagged; all-zero rows are not', () => {
  const prev = { ...base, puId: 'P', accredited: 500 };
  assert.equal(primaryType(checkRow({ ...base, puId: 'B' }, prev)), 'duplicated_from_previous_unit');
  const zero = { ...base, votes: [0, 0, 0, 0, 0], rejected: 0, accredited: 0 };
  assert.deepEqual(checkRow(zero, zero), []);
});

test('round-number tallies are flagged', () => {
  const round = { ...base, votes: [100, 120, 90, 80, 100], rejected: 10, accredited: 500 };
  assert.equal(primaryType(checkRow(round)), 'suspicious_round_numbers');
  assert.equal(primaryType(checkRow(base)), 'none');
});
