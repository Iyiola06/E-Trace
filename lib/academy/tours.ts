import { TourDefinition } from './types';

export const GUIDED_TOURS: TourDefinition[] = [
  {
    id: 'tour-app-shell',
    title: 'App shell and navigation',
    description:
      'Learn how to move through the workspace, search any polling unit or hash, switch demo roles, and toggle Ink or Paper mode.',
    durationLabel: '2 min tour',
    steps: [
      {
        id: 'shell-1',
        route: '/overview',
        selector: '[data-tour="sidebar-nav"]',
        title: '1. Workspace modules on the left',
        body: 'Every core step of electoral verification lives in this sidebar: Evidence Vault for storing files, Verification Queue for reading figures, Result History for timelines, and Discrepancies for flagged leads.',
        placement: 'right',
      },
      {
        id: 'shell-2',
        route: '/overview',
        selector: '[data-tour="global-search"]',
        title: '2. Search any code, document, or SHA-256 hash',
        body: 'Type a polling unit name, a unit code like 19/01/02/006, a document ID like ETR-2026-000104, or paste part of a SHA-256 hash to jump straight to its record.',
        placement: 'bottom',
      },
      {
        id: 'shell-3',
        route: '/overview',
        selector: '[data-tour="role-switcher"]',
        title: '3. Role switcher (demo)',
        body: 'E-TRACE limits sensitive records and review actions by role. Switch roles here to experience how Evidence Collectors, Verification Analysts, Independent Auditors, and Public Users see the workspace.',
        placement: 'bottom',
      },
      {
        id: 'shell-4',
        route: '/overview',
        selector: '[data-tour="theme-toggle"]',
        title: '4. Ink dark and Paper light themes',
        body: 'Ink is calm on the eyes for long forensic sessions. Paper switches to crisp warm daylight optimized for reading reports and printing.',
        placement: 'bottom',
      },
      {
        id: 'shell-5',
        route: '/overview',
        selector: '[data-tour="learn-nav"]',
        title: '5. Always-available Academy & Help',
        body: 'Return to Learn anytime for lessons, badges, Practice mode, or the plain-English glossary. You can also click the "?" button in the corner on any screen.',
        placement: 'right',
      },
    ],
  },
  {
    id: 'tour-upload-evidence',
    title: 'Uploading a document to the Evidence Vault',
    description:
      'See how E-TRACE fingerprints files in your browser before upload, detects duplicates, and preserves version history without overwriting originals.',
    durationLabel: '2 min tour',
    steps: [
      {
        id: 'vault-1',
        route: '/evidence-vault',
        selector: '[data-tour="vault-upload-btn"]',
        title: '1. Register new evidence safely',
        body: 'Click "Register Evidence" to open the multi-step upload drawer. It computes a SHA-256 fingerprint right inside your browser before saving anything, and warns you if an identical file already exists.',
        placement: 'bottom',
      },
      {
        id: 'vault-2',
        route: '/evidence-vault',
        selector: '[data-tour="vault-hash-col"]',
        title: '2. SHA-256 fingerprints and version chains',
        body: 'Each registered file displays a shortened SHA-256 chip with a one-click copy button. Uploading a clearer copy for the same polling unit creates Version 2 rather than replacing Version 1.',
        placement: 'top',
      },
      {
        id: 'vault-3',
        route: '/evidence-vault',
        selector: '[data-tour="vault-chain-indicator"]',
        title: '3. Tamper-evident chain integrity',
        body: 'Every upload, view, and verification action writes to an append-only audit log. This indicator recomputes the hash chain in real time to verify nothing was silently altered.',
        placement: 'bottom',
      },
    ],
  },
  {
    id: 'tour-review-extraction',
    title: 'Reviewing extracted figures',
    description:
      'Walk through the split-view document review screen where AI proposes figures and two human reviewers confirm every number.',
    durationLabel: '2 min tour',
    steps: [
      {
        id: 'rev-1',
        route: '/evidence-vault/doc-vault-108/review',
        selector: '[data-tour="review-canvas"]',
        title: '1. Source document with colour-coded boxes',
        body: 'Every extracted field highlights its exact location on the result sheet. Green means high confidence, amber means medium confidence requiring careful review, and red marks low confidence or missing handwriting.',
        placement: 'right',
      },
      {
        id: 'rev-2',
        route: '/evidence-vault/doc-vault-108/review',
        selector: '[data-tour="review-fields-table"]',
        title: '2. Mandatory human review under 85%',
        body: 'AI proposes values, never decides them. Any field below 0.85 confidence is automatically flagged "Needs review" and cannot be confirmed without a human edit or a written "Accept as read" reason.',
        placement: 'left',
      },
      {
        id: 'rev-3',
        route: '/evidence-vault/doc-vault-108/review',
        selector: '[data-tour="review-double-entry"]',
        title: '3. Double-entry confirmation',
        body: 'Two different analysts must agree before a figure becomes an official append-only claim. Use the active reviewer selector here to simulate Reviewer 1 and Reviewer 2, or escalate a disagreement to a third reviewer.',
        placement: 'bottom',
      },
      {
        id: 'rev-4',
        route: '/evidence-vault/doc-vault-108/review',
        selector: '[data-tour="review-arithmetic"]',
        title: '4. Live arithmetic check',
        body: 'As you edit or confirm numbers, E-TRACE checks whether candidate votes plus rejected ballots equal the stated total votes cast, surfacing mismatches immediately.',
        placement: 'top',
      },
    ],
  },
  {
    id: 'tour-result-history',
    title: 'Reading Result History for the +100 case',
    description:
      'Trace Sabon Gari Market Square (PU 19/01/02/006) across six stages to pinpoint where Candidate A changed from 320 to 420.',
    durationLabel: '3 min tour',
    steps: [
      {
        id: 'rhre-1',
        route: '/result-history/pu-006',
        selector: '[data-tour="rhre-status-bar"]',
        title: '1. Polling unit header and investigation status',
        body: 'This header shows the polling unit code, accredited voter count, and current investigation status. Note the banner above: an anomaly is always an investigative lead, never proof of wrongdoing.',
        placement: 'bottom',
      },
      {
        id: 'rhre-2',
        route: '/result-history/pu-006',
        selector: '[data-tour="rhre-timeline"]',
        title: '2. Six-stage chronological timeline',
        body: 'Follow the sheet from Polling Unit (320) to Electronic Upload (320), then notice the connector turn amber (+100) entering Ward Collation (420). Stages without registered files explicitly state "No documentation available".',
        placement: 'bottom',
      },
      {
        id: 'rhre-3',
        route: '/result-history/pu-006',
        selector: '[data-tour="rhre-comparison-table"]',
        title: '3. Stage-by-stage comparison table',
        body: 'The Ward Collation column is tagged "Earliest available record containing the discrepancy" because 420 first appears there while Candidate B stays unchanged at 180.',
        placement: 'top',
      },
      {
        id: 'rhre-4',
        route: '/result-history/pu-006',
        selector: '[data-tour="rhre-graph"]',
        title: '4. Evidence Relationship Graph',
        body: 'Click any node in the graph to inspect how registered SHA-256 documents connect to append-only claims and verification alerts, and jump straight to the source document.',
        placement: 'top',
      },
      {
        id: 'rhre-5',
        route: '/result-history/pu-006',
        selector: '[data-tour="rhre-corrections"]',
        title: '5. Corrections and Explanations panel',
        body: 'Because no Form EC40G correction memo or authorised explanation is linked here, E-TRACE explicitly states "No documentation available" rather than inventing an excuse.',
        placement: 'top',
      },
    ],
  },
  {
    id: 'tour-open-investigation',
    title: 'Opening an investigation',
    description:
      'Inspect deterministic discrepancy alerts, review configurable rules, and open a formal investigation case.',
    durationLabel: '2 min tour',
    steps: [
      {
        id: 'inv-1',
        route: '/discrepancies',
        selector: '[data-tour="disc-neutrality"]',
        title: '1. Neutral evidentiary standard',
        body: 'Every alert page opens with E-TRACE core principle: an anomaly is an investigative lead, not proof of wrongdoing.',
        placement: 'bottom',
      },
      {
        id: 'inv-2',
        route: '/discrepancies',
        selector: '[data-tour="disc-filters"]',
        title: '2. Filter alerts or switch to LGA & Ward grid',
        body: 'Filter leads by category, severity, status, or stage, or switch to the LGA and Ward Grid to see all 40 polling units colour-coded geographically.',
        placement: 'bottom',
      },
      {
        id: 'inv-3',
        route: '/discrepancies',
        selector: '[data-tour="disc-ruleset-btn"]',
        title: '3. Transparent configurable ruleset',
        body: 'Open Ruleset v1.0.0 to inspect all 14 deterministic verification rules, tolerances, and documented election exceptions.',
        placement: 'bottom',
      },
      {
        id: 'inv-4',
        route: '/discrepancies',
        selector: '[data-tour="disc-open-investigation"]',
        title: '4. Open an investigation case',
        body: 'Each alert card lists what was detected, compared records, why it was flagged, and what evidence is missing. Click "Open investigation" to assign a formal case dossier.',
        placement: 'top',
      },
    ],
  },
];

export function getTourById(id: string): TourDefinition | undefined {
  return GUIDED_TOURS.find((t) => t.id === id);
}
