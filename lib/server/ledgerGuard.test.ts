import test from 'node:test';
import assert from 'node:assert/strict';
import { createSeedSnapshot } from '../data/seed';
import { computeAuditEntryHashSync } from '../data/crypto';
import type { AuditLog } from '../data/types';
import {
  authorizeChange,
  checkAppendedAttribution,
  diffAppendOnly,
  verifyAuditChain,
} from './ledgerGuard';

function appendEntry(logs: AuditLog[], role: AuditLog['actorRole'] = 'Verification Analyst'): AuditLog[] {
  const last = [...logs].sort((a, b) => a.sequence - b.sequence).at(-1)!;
  const base = {
    id: `aud-${String(last.sequence + 1).padStart(3, '0')}`,
    sequence: last.sequence + 1,
    timestamp: new Date().toISOString(),
    actorId: 'u1',
    actorName: 'Test',
    actorRole: role,
    action: 'TEST',
    targetType: 'system' as const,
    targetId: 'x',
    detail: 'test entry',
    previousHash: last.entryHash,
  };
  const entryHash = computeAuditEntryHashSync(base);
  return [{ ...base, entryHash, integrityHash: entryHash } as AuditLog, ...logs];
}

test('seed audit chain verifies', () => {
  const snap = createSeedSnapshot();
  assert.equal(verifyAuditChain(snap.auditLogs).valid, true);
});

test('altering any entry breaks the chain', () => {
  const snap = createSeedSnapshot();
  const tampered = snap.auditLogs.map((e, i) => (i === 3 ? { ...e, detail: 'edited' } : e));
  const res = verifyAuditChain(tampered);
  assert.equal(res.valid, false);
});

test('legitimate append is accepted and detected as the only new entry', () => {
  const snap = createSeedSnapshot();
  const next = appendEntry(snap.auditLogs);
  assert.equal(verifyAuditChain(next).valid, true);
  const diff = diffAppendOnly(snap.auditLogs, next);
  assert.ok(diff.ok);
  if (diff.ok) assert.equal(diff.appended.length, 1);
});

test('removing history is rejected', () => {
  const snap = createSeedSnapshot();
  const diff = diffAppendOnly(snap.auditLogs, snap.auditLogs.slice(1));
  assert.equal(diff.ok, false);
});

test('rewriting history with a self-consistent forged chain is rejected against stored hashes', () => {
  const snap = createSeedSnapshot();
  const forgedBase = snap.auditLogs.map((e) => ({ ...e }));
  // Rebuild the entire chain with an edited first-in-time entry so it is internally valid.
  const asc = [...forgedBase].sort((a, b) => a.sequence - b.sequence);
  let prev = '0'.repeat(64);
  const rebuilt = asc.map((e, i) => {
    const base = { ...e, detail: i === 0 ? 'rewritten' : e.detail, previousHash: prev };
    const h = computeAuditEntryHashSync(base);
    prev = h;
    return { ...base, entryHash: h, integrityHash: h } as AuditLog;
  });
  assert.equal(verifyAuditChain(rebuilt).valid, true, 'forged chain is internally valid');
  const diff = diffAppendOnly(snap.auditLogs, rebuilt);
  assert.equal(diff.ok, false, 'but the stored prefix hashes expose it');
});

test('appended entries must carry the real role', () => {
  const snap = createSeedSnapshot();
  const next = appendEntry(snap.auditLogs, 'Super Administrator');
  const diff = diffAppendOnly(snap.auditLogs, next);
  assert.ok(diff.ok);
  if (diff.ok) {
    assert.ok(checkAppendedAttribution(diff.appended, 'Public User'));
    assert.equal(checkAppendedAttribution(diff.appended, 'Super Administrator'), null);
  }
});

test('role permissions gate which collections can change', () => {
  const prev = createSeedSnapshot();
  const next = structuredClone(prev);
  next.investigations = [];
  assert.ok(authorizeChange('Public User', prev, next), 'public cannot edit investigations');
  assert.ok(authorizeChange('Evidence Collector', prev, next), 'collector cannot edit investigations');
  assert.equal(authorizeChange('Verification Analyst', prev, next), null);

  const upload = structuredClone(prev);
  upload.documents = [...upload.documents];
  upload.documents.pop();
  assert.equal(authorizeChange('Evidence Collector', prev, upload), null);
  assert.ok(authorizeChange('Independent Auditor', prev, upload), 'auditor is read-only on the vault');

  const election = structuredClone(prev);
  election.elections = [...election.elections, { ...election.elections[0], id: 'el-x' }];
  assert.ok(authorizeChange('Independent Auditor', prev, election));
  assert.equal(authorizeChange('Super Administrator', prev, election), null);
});
