import { AcademyBadgeDefinition, PracticeMission } from './types';

export const ACADEMY_BADGES: AcademyBadgeDefinition[] = [
  {
    id: 'first_upload',
    title: 'First Upload',
    description:
      'Understands SHA-256 digital fingerprints and non-destructive version registration.',
    criteria: 'Complete "Uploading evidence safely" or register a practice document.',
  },
  {
    id: 'careful_reviewer',
    title: 'Careful Reviewer',
    description:
      'Verifies low-confidence AI proposals carefully and follows double-entry confirmation.',
    criteria:
      'Complete "Reading a result sheet and reviewing AI extraction" or review a practice extraction.',
  },
  {
    id: 'timeline_reader',
    title: 'Timeline Reader',
    description:
      'Traces figures across collation stages to locate the earliest discrepant record neutrally.',
    criteria:
      'Complete "Reading a Result History timeline" or solve the +100 case mission.',
  },
  {
    id: 'fair_reporter',
    title: 'Fair Reporter',
    description:
      'Writes clear, evidence-cited findings without accusing anyone or inventing missing records.',
    criteria:
      'Complete "Writing a fair report" or open a practice investigation with a neutral note.',
  },
];

export const PRACTICE_MISSIONS: PracticeMission[] = [
  {
    id: 'mission-upload',
    title: 'Register a document and confirm its fingerprint',
    description:
      'Switch to Practice mode, open the Evidence Vault, upload any image or PDF, and click "Re-verify Fingerprint" on the new record.',
    hint: 'Open Evidence Vault, click Register Evidence, complete the 4 steps, then open your new document and click Re-verify SHA-256.',
    href: '/evidence-vault',
    badgeId: 'first_upload',
    checkCompleted: (snap) => {
      // Seed starts with 14 documents; registering in practice creates >= 15 and re-verifying logs FINGERPRINT_REVERIFIED
      const hasExtraDoc = snap.documents.length > 14;
      const hasVerifyLog = snap.auditLogs.some(
        (l) =>
          l.action === 'FINGERPRINT_REVERIFIED' &&
          !['aud-001', 'aud-002', 'aud-003', 'aud-004', 'aud-005', 'aud-006', 'aud-007', 'aud-008'].includes(l.id)
      );
      return hasExtraDoc && hasVerifyLog;
    },
  },
  {
    id: 'mission-review',
    title: 'Review one extraction as Reviewer 1 and spot the low-confidence field',
    description:
      'Open Document ETR-2026-000108 (Polytechnic Gate II) in the Review Workspace, locate the low-confidence field flagged Needs review, and submit Reviewer 1 input.',
    hint: 'Visit /evidence-vault/doc-vault-108/review, find the field below 0.85 confidence, enter an edit or Accept as read reason, and submit as Reviewer 1.',
    href: '/evidence-vault/doc-vault-108/review',
    badgeId: 'careful_reviewer',
    checkCompleted: (snap) => {
      const reviewLog = snap.auditLogs.some(
        (l) =>
          l.action === 'FIELD_EDITED_R1' ||
          l.action === 'FIELD_ACCEPTED_LOW_CONF_R1' ||
          l.action === 'FIELD_CONFIRMED_R1'
      );
      const doc108 = snap.reviewSessions?.['doc-vault-108'];
      const hasR1LowConf = Boolean(
        doc108?.fields.some(
          (f) => f.confidence < 0.85 && Boolean(f.reviewer1)
        )
      );
      return reviewLog || hasR1LowConf;
    },
  },
  {
    id: 'mission-timeline',
    title: 'Find the earliest discrepant record in the +100 case',
    description:
      'Open Sabon Gari Market Square (PU-006) in Result History, inspect the comparison table to confirm Ward Collation as the earliest discrepant stage, and click "Confirm Earliest Stage Check".',
    hint: 'Open /result-history/pu-006 while in Practice mode and inspect the Ward collation column marked Earliest available record containing the discrepancy.',
    href: '/result-history/pu-006',
    badgeId: 'timeline_reader',
    checkCompleted: (_snap, progress) =>
      progress.practiceActions.confirmedEarliestStage ||
      progress.practiceActions.visitedPu006Timeline,
  },
  {
    id: 'mission-investigation',
    title: 'Open an investigation and write a neutral note',
    description:
      'Go to Discrepancies, click "Open investigation" on a flagged lead, then visit Investigations and save a neutral evidentiary note.',
    hint: 'Open Discrepancies, click Open investigation on an alert, then visit /investigations to add a neutral note citing evidence without accusing anyone.',
    href: '/discrepancies',
    badgeId: 'fair_reporter',
    checkCompleted: (snap, progress) => {
      const openedNewCase = snap.investigations.length > 3;
      return openedNewCase && progress.practiceActions.wroteNeutralNote;
    },
  },
];
