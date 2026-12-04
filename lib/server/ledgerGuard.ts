import { computeAuditEntryHashSync } from '@/lib/data/crypto';
import { ROLE_PERMISSION_SPECS, type WorkspaceAction } from '@/lib/auth/permissions';
import type { AuditLog, ETraceSnapshot, Role } from '@/lib/data/types';

export const GENESIS_HASH = '0'.repeat(64);

export interface ChainCheck {
  valid: boolean;
  checked: number;
  brokenAt?: string;
  reason?: string;
}

/** Re-computes the whole SHA-256 hash chain. Entries may be supplied in any order. */
export function verifyAuditChain(entries: AuditLog[]): ChainCheck {
  const ordered = [...entries].sort((a, b) => a.sequence - b.sequence);
  let prev = GENESIS_HASH;
  for (let i = 0; i < ordered.length; i++) {
    const e = ordered[i];
    if (e.sequence !== i + 1) {
      return { valid: false, checked: i, brokenAt: e.id, reason: `Sequence gap at ${e.id}` };
    }
    if (e.previousHash !== prev) {
      return { valid: false, checked: i, brokenAt: e.id, reason: `previousHash mismatch at ${e.id}` };
    }
    const recomputed = computeAuditEntryHashSync({
      id: e.id,
      sequence: e.sequence,
      timestamp: e.timestamp,
      actorId: e.actorId,
      actorName: e.actorName,
      actorRole: e.actorRole,
      action: e.action,
      targetType: e.targetType,
      targetId: e.targetId,
      detail: e.detail,
      previousHash: e.previousHash,
    });
    if (recomputed !== e.entryHash) {
      return { valid: false, checked: i, brokenAt: e.id, reason: `Hash mismatch at ${e.id}` };
    }
    prev = e.entryHash;
  }
  return { valid: true, checked: ordered.length };
}

/**
 * The stored chain must be an untouched prefix of the incoming chain.
 * Returns the newly appended entries, or an error string.
 */
export function diffAppendOnly(
  stored: Array<Pick<AuditLog, 'sequence' | 'entryHash'>>,
  incoming: AuditLog[]
): { ok: true; appended: AuditLog[] } | { ok: false; error: string } {
  const inc = [...incoming].sort((a, b) => a.sequence - b.sequence);
  if (inc.length < stored.length) {
    return { ok: false, error: 'Audit entries were removed. The audit chain is append-only.' };
  }
  const storedSorted = [...stored].sort((a, b) => a.sequence - b.sequence);
  for (let i = 0; i < storedSorted.length; i++) {
    if (inc[i].sequence !== storedSorted[i].sequence || inc[i].entryHash !== storedSorted[i].entryHash) {
      return { ok: false, error: `Audit entry #${storedSorted[i].sequence} was altered. The audit chain is append-only.` };
    }
  }
  return { ok: true, appended: inc.slice(storedSorted.length) };
}

type Acceptable = WorkspaceAction | 'manage_elections' | 'admin' | 'any_signed_in';

/** Which actions permit modifying each ledger collection (any-of). */
export const COLLECTION_RULES: Record<string, Acceptable[]> = {
  documents: ['upload_evidence'],
  evidenceSources: ['upload_evidence'],
  claims: ['review_extraction', 'edit_claims'],
  reviewSessions: ['review_extraction', 'edit_claims'],
  investigations: ['manage_investigation', 'assign_investigation', 'auditor_sign_off'],
  unitInvestigationStatus: ['manage_investigation', 'assign_investigation', 'auditor_sign_off'],
  reports: ['generate_report'],
  ruleSets: ['configure_ruleset'],
  elections: ['manage_elections'],
  states: ['manage_elections'],
  lgas: ['manage_elections'],
  wards: ['manage_elections'],
  candidates: ['manage_elections'],
  parties: ['manage_elections'],
  // Derived/system records follow the work that produces them.
  pollingUnits: ['upload_evidence', 'review_extraction', 'manage_investigation', 'manage_elections'],
  discrepancies: ['upload_evidence', 'review_extraction', 'manage_investigation', 'manage_elections'],
  collationRecords: ['upload_evidence', 'review_extraction', 'manage_investigation'],
  resultEvents: ['upload_evidence', 'review_extraction', 'manage_investigation', 'manage_elections'],
  notifications: ['any_signed_in'],
  users: ['admin'],
};

const SKIP_KEYS = new Set(['auditLogs']);

function roleMay(role: Role, a: Acceptable): boolean {
  if (a === 'any_signed_in') return true;
  if (a === 'admin') return role === 'Super Administrator';
  if (a === 'manage_elections') return role === 'Super Administrator' || role === 'Verification Analyst';
  return ROLE_PERMISSION_SPECS[role].actions[a];
}

export function changedCollections(prev: ETraceSnapshot, next: ETraceSnapshot): string[] {
  const keys = new Set([...Object.keys(prev), ...Object.keys(next)]);
  const changed: string[] = [];
  for (const k of keys) {
    if (SKIP_KEYS.has(k)) continue;
    const a = (prev as unknown as Record<string, unknown>)[k];
    const b = (next as unknown as Record<string, unknown>)[k];
    if (JSON.stringify(a) !== JSON.stringify(b)) changed.push(k);
  }
  return changed;
}

/** Returns an error string if `role` may not make this change, otherwise null. */
export function authorizeChange(role: Role, prev: ETraceSnapshot, next: ETraceSnapshot): string | null {
  for (const k of changedCollections(prev, next)) {
    const allowed = COLLECTION_RULES[k] ?? ['admin'];
    if (!allowed.some((a) => roleMay(role, a))) {
      return `${role} is not permitted to modify "${k}".`;
    }
  }
  return null;
}

/** New audit entries must be attributed to the authenticated user's real role. */
export function checkAppendedAttribution(appended: AuditLog[], role: Role): string | null {
  const bad = appended.find((e) => e.actorRole !== role);
  return bad ? `Audit entry ${bad.id} claims role "${bad.actorRole}" but the signed-in role is "${role}".` : null;
}
