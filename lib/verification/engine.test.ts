import test from 'node:test';
import assert from 'node:assert/strict';
import { createSeedSnapshot } from '../data/seed';
import { createDefaultRuleSet } from './rules';
import { runVerificationEngine } from './engine';

test('detects the canonical +100 Candidate A variance at Ward Collation for pu-006', () => {
  const snap = createSeedSnapshot();
  const alerts = runVerificationEngine(snap);

  const wardVariance = alerts.find(
    (a) =>
      a.ruleId === 'PU_VS_WARD_COLLATION' &&
      a.pollingUnitId === 'pu-006' &&
      a.candidateId === 'cand-a'
  );

  assert.ok(wardVariance, 'Expected PU_VS_WARD_COLLATION alert on pu-006 for cand-a');
  assert.equal(wardVariance.expectedValue, 320);
  assert.equal(wardVariance.observedValue, 420);
  assert.equal(wardVariance.variance, 100);
  assert.equal(wardVariance.earliestStage, 'ward');
  assert.equal(wardVariance.status, 'Unexplained');
  assert.equal(wardVariance.comparedRecords.length, 3);
  assert.ok(!wardVariance.title.toLowerCase().includes('fraud'));
});

test('detects over-accreditation (548 vs 412) on pu-015', () => {
  const snap = createSeedSnapshot();
  const alerts = runVerificationEngine(snap);

  const overAcc = alerts.find(
    (a) =>
      a.ruleId === 'VOTES_EXCEED_ACCREDITATION' &&
      a.pollingUnitId === 'pu-015'
  );
  assert.ok(overAcc, 'Expected VOTES_EXCEED_ACCREDITATION alert on pu-015');
  assert.equal(overAcc.variance, 136);
  assert.equal(overAcc.severity, 'High');
});

test('respects configurable ElectionRuleSet exceptions and tolerances', () => {
  const snap = createSeedSnapshot();
  const customRules = createDefaultRuleSet('el-kora-gov-2026');
  customRules.ruleSetVersion = '1.1.0';
  customRules.allowManualAccreditationMargin = 150;
  customRules.exceptions.push({
    pollingUnitId: 'pu-006',
    ruleId: 'PU_VS_WARD_COLLATION',
    reason: 'Approved manual addendum memo 2026-04',
    approvedBy: 'Prof. Samuel Osei',
  });

  const alerts = runVerificationEngine(snap, customRules);
  assert.equal(
    alerts.find((a) => a.ruleId === 'PU_VS_WARD_COLLATION' && a.pollingUnitId === 'pu-006'),
    undefined
  );
  assert.equal(
    alerts.find((a) => a.ruleId === 'VOTES_EXCEED_ACCREDITATION' && a.pollingUnitId === 'pu-015'),
    undefined
  );
});

test('detects arithmetic mismatch (+40), missing collation sheet, and duplicate SHA-256 hash', () => {
  const snap = createSeedSnapshot();
  const alerts = runVerificationEngine(snap);

  const arith = alerts.find(
    (a) => a.ruleId === 'REJECTED_BALLOTS_ACCOUNTED' && a.pollingUnitId === 'pu-021'
  );
  assert.ok(arith);
  assert.equal(arith.variance, 40);

  const missingCollation = alerts.find(
    (a) => a.ruleId === 'MISSING_COLLATION_RECORDS' && a.pollingUnitId === 'pu-030'
  );
  assert.ok(missingCollation);

  const dupDoc = alerts.find(
    (a) => a.ruleId === 'DUPLICATE_DOCUMENTS' && a.pollingUnitId === 'pu-038'
  );
  assert.ok(dupDoc);
});

test('detects PU vs Electronic Upload discrepancy and inconsistent timestamps when injected', () => {
  const snap = createSeedSnapshot();
  // Mutate pu-001 electronic upload cand-a claim to 284 (+20 difference)
  const elClaim = snap.claims.find(
    (c) => c.pollingUnitId === 'pu-001' && c.stage === 'electronic_upload' && c.candidateId === 'cand-a'
  );
  assert.ok(elClaim);
  elClaim.value = 284;

  // Mutate doc-vault-103 (ward) originalCreatedAt to earlier than polling unit doc
  const wardDoc = snap.documents.find((d) => d.id === 'doc-vault-103');
  assert.ok(wardDoc);
  wardDoc.originalCreatedAt = '2026-11-14T15:00:00Z';

  const alerts = runVerificationEngine(snap);
  const elMismatch = alerts.find(
    (a) => a.ruleId === 'PU_VS_ELECTRONIC_UPLOAD' && a.pollingUnitId === 'pu-001'
  );
  assert.ok(elMismatch);
  assert.equal(elMismatch.variance, 20);

  const timeAlert = alerts.find(
    (a) => a.ruleId === 'INCONSISTENT_TIMESTAMPS' && a.pollingUnitId === 'pu-001'
  );
  assert.ok(timeAlert);
});

test('detects ward aggregation mismatch, state vs LGA mismatch, declaration mismatch, candidate sum mismatch, and conflicting sources', () => {
  const snap = createSeedSnapshot();

  // Ward w-02 already has +100 variance (pu-006 ward 714 vs PU 614)
  const initialAlerts = runVerificationEngine(snap);
  const wardAgg = initialAlerts.find(
    (a) => a.ruleId === 'WARD_VS_SUM_OF_PU' && a.wardId === 'w-02'
  );
  assert.ok(wardAgg);
  assert.equal(wardAgg.variance, 100);

  // Add conflicting source document + claim on pu-001 polling_unit
  snap.documents.push({
    ...snap.documents[0],
    id: 'doc-vault-999',
    documentCode: 'ETR-2026-000999',
    sourceClassification: 'Supporting evidence',
    sha256Hash: 'a'.repeat(64),
  });
  snap.claims.push({
    id: 'clm-9991',
    documentId: 'doc-vault-999',
    stage: 'polling_unit',
    pollingUnitId: 'pu-001',
    candidateId: 'cand-a',
    value: 299,
    enteredBy: 'usr-ana-01',
    confidence: 0.91,
    recordedAt: '2026-11-14T19:00:00Z',
  });

  // Add mismatched candidate sum on pu-002 valid_votes
  const pu2Valid = snap.claims.find(
    (c) => c.pollingUnitId === 'pu-002' && c.stage === 'polling_unit' && c.field === 'valid_votes'
  );
  assert.ok(pu2Valid);
  pu2Valid.value = pu2Valid.value + 15;

  // Add State & Declaration mismatch claims
  snap.claims.push(
    {
      id: 'clm-9992',
      documentId: 'doc-vault-106',
      stage: 'state',
      pollingUnitId: 'pu-006',
      field: 'total_votes_cast',
      value: 999,
      enteredBy: 'usr-aud-01',
      confidence: 0.99,
      recordedAt: '2026-11-15T05:00:00Z',
    },
    {
      id: 'clm-9993',
      documentId: 'doc-vault-106',
      stage: 'state',
      pollingUnitId: 'pu-006',
      candidateId: 'cand-a',
      value: 420,
      enteredBy: 'usr-aud-01',
      confidence: 0.99,
      recordedAt: '2026-11-15T05:01:00Z',
    },
    {
      id: 'clm-9994',
      documentId: 'doc-vault-106',
      stage: 'declaration',
      pollingUnitId: 'pu-006',
      candidateId: 'cand-a',
      value: 450,
      enteredBy: 'usr-aud-01',
      confidence: 0.99,
      recordedAt: '2026-11-15T06:00:00Z',
    }
  );

  const expandedAlerts = runVerificationEngine(snap);
  assert.ok(
    expandedAlerts.some((a) => a.ruleId === 'CONFLICTING_SOURCES' && a.pollingUnitId === 'pu-001')
  );
  assert.ok(
    expandedAlerts.some((a) => a.ruleId === 'ARITHMETIC_CANDIDATE_TOTALS' && a.pollingUnitId === 'pu-002')
  );
  assert.ok(expandedAlerts.some((a) => a.ruleId === 'STATE_VS_LGAS'));
  assert.ok(expandedAlerts.some((a) => a.ruleId === 'DECLARED_VS_SUPPORTING'));
});

