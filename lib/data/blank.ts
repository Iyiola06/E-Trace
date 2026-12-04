import { createSeedSnapshot } from './seed';
import type { ETraceSnapshot } from './types';

/**
 * Production starting point: no elections, no demo people, no fabricated results.
 * Only reference data (political parties) is retained.
 */
export function createBlankSnapshot(): ETraceSnapshot {
  const seed = createSeedSnapshot();
  return {
    schemaVersion: seed.schemaVersion,
    demoBanner: '',
    users: [],
    elections: [],
    states: [],
    lgas: [],
    wards: [],
    pollingUnits: [],
    parties: seed.parties,
    candidates: [],
    documents: [],
    evidenceSources: [],
    claims: [],
    collationRecords: [],
    resultEvents: [],
    discrepancies: [],
    investigations: [],
    reports: [],
    auditLogs: [],
    notifications: [],
    reviewSessions: {},
    ruleSets: {},
    unitInvestigationStatus: {},
  };
}
