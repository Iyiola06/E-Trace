import type { ETraceSnapshot } from './types';

/**
 * Returns a view of the ledger limited to one election. The full ledger (including the
 * hash-chained audit log) is untouched; this only narrows what screens see.
 */
export function scopeSnapshot(snap: ETraceSnapshot, electionId: string): ETraceSnapshot {
  const election = snap.elections.find((e) => e.id === electionId);
  if (!election) return snap;
  const stateId = election.stateId;
  const unitIds = new Set(snap.pollingUnits.filter((u) => u.stateId === stateId).map((u) => u.id));
  const documents = snap.documents.filter((d) => d.electionId === electionId);
  const docIds = new Set(documents.map((d) => d.id));
  const discrepancies = snap.discrepancies.filter((d) => d.electionId === electionId);
  const discIds = new Set(discrepancies.map((d) => d.id));
  const candidates = snap.candidates.filter((c) => !c.electionId || c.electionId === electionId);
  const isSeedElection = snap.elections[0]?.id === electionId;

  return {
    ...snap,
    elections: [election],
    states: snap.states.filter((s) => s.id === stateId),
    lgas: snap.lgas.filter((l) => l.stateId === stateId),
    wards: snap.wards.filter((w) => w.stateId === stateId),
    pollingUnits: snap.pollingUnits.filter((u) => u.stateId === stateId),
    candidates: isSeedElection ? candidates : candidates.filter((c) => c.electionId === electionId),
    documents,
    claims: snap.claims.filter((c) => docIds.has(c.documentId) || unitIds.has(c.pollingUnitId)),
    collationRecords: snap.collationRecords.filter((r) => r.electionId === electionId),
    resultEvents: snap.resultEvents.filter((r) => r.electionId === electionId),
    discrepancies,
    investigations: snap.investigations.filter((i) => discIds.has(i.discrepancyId)),
    reports: snap.reports.filter((r) => r.electionId === electionId),
    notifications: snap.notifications.filter((n) => !n.pollingUnitId || unitIds.has(n.pollingUnitId)),
    ruleSets: snap.ruleSets,
  };
}
