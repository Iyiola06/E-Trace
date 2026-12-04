import { GlossaryTerm, ScreenHelpDefinition } from './types';

export const GLOSSARY_TERMS: GlossaryTerm[] = [
  {
    id: 'sha256',
    term: 'SHA-256',
    shortDefinition:
      'A unique 64-character digital fingerprint calculated directly from the exact bytes of a file.',
    plainExplanation:
      'Think of SHA-256 like a wax seal on a paper envelope. Change even one pixel or one letter in a file, and the fingerprint changes completely. A fingerprint proves a file has not changed since registration, though it cannot by itself prove the original paper was genuine.',
    workedExample:
      'File ec8a_kr_01_02_006.svg always produces the same SHA-256 prefix 4a9e...c102. If someone edits a single digit and saves it, the new SHA-256 no longer matches.',
    relatedLessonId: 'uploading-evidence',
  },
  {
    id: 'claim',
    term: 'Claim',
    shortDefinition:
      'A single recorded figure (such as votes for a candidate) tied to a specific document, stage, and reviewer.',
    plainExplanation:
      'Instead of storing one editable number in a spreadsheet, E-TRACE stores every extracted figure as an append-only claim. Each claim records who read it, who confirmed it, and which document box it came from.',
    workedExample:
      'Claim CLM-0032 records Candidate A = 320 at Polling Unit 19/01/02/006, linked directly to document ETR-2026-000104.',
    relatedLessonId: 'reading-and-reviewing-ai',
  },
  {
    id: 'supersede',
    term: 'Supersede',
    shortDefinition:
      'Adding a new corrected claim that points back to an earlier claim without deleting or hiding the original entry.',
    plainExplanation:
      'In forensic work, erasing mistakes destroys history. When two analysts find a transcription typo, they append a new claim that supersedes the old one and explain why. Both entries stay visible forever.',
    workedExample:
      'Reviewer 1 initially read 246 on a blurry copy. On Version 2, analysts recorded 264 as a superseding claim with the reason: clearer scan confirmed digit order.',
    relatedLessonId: 'reading-and-reviewing-ai',
  },
  {
    id: 'confidence',
    term: 'Confidence',
    shortDefinition:
      'A score from 0% to 100% showing how certain the AI reader is about a figure it proposed.',
    plainExplanation:
      'AI reading tools help save time, but they can misread smudges or handwriting. Any field with confidence below 85% (0.85) is automatically flagged "Needs review" so a human must inspect it carefully before confirmation.',
    workedExample:
      'A smudge over the rejected ballots box produces 61% confidence. E-TRACE blocks one-click confirmation and asks you to verify or edit the number yourself.',
    relatedLessonId: 'reading-and-reviewing-ai',
  },
  {
    id: 'severity',
    term: 'Severity',
    shortDefinition:
      'How urgent a discrepancy lead is (Low, Medium, or High) based on vote impact or missing safeguards.',
    plainExplanation:
      'Severity helps teams prioritize what to check first. High severity does not mean proof of wrongdoing. It simply means the size of the difference or the rule triggered requires prompt documentary checking.',
    workedExample:
      'A +100 vote difference between Polling Unit EC8A (320) and Ward Collation EC8B (420) is marked High severity because it exceeds the 50-vote priority threshold.',
    relatedLessonId: 'reading-result-history',
  },
  {
    id: 'chain-integrity',
    term: 'Chain integrity',
    shortDefinition:
      'A mathematical check confirming that every entry in the audit log links cleanly to the entry before it.',
    plainExplanation:
      'Each audit log entry includes the hash of the previous entry. When you open the Evidence Vault or Audit Log, your browser recomputes every link from Entry 1 onward. If anything were deleted or altered, the chain would immediately show as invalid.',
    workedExample:
      'Entry #8 includes Entry #7 hash in its calculation. When all 8 links recompute cleanly, E-TRACE displays "Chain integrity: valid".',
    relatedLessonId: 'reading-audit-log',
  },
  {
    id: 'ruleSetVersion',
    term: 'ruleSetVersion',
    shortDefinition:
      'The version number of the transparent verification rule configuration applied to an election.',
    plainExplanation:
      'Different elections can have slightly different rules, such as whether manual register fallback margins are allowed. Versioning the ruleset (for example v1.0.0) lets any observer see the exact rules and tolerances used to generate every alert.',
    workedExample:
      'Under ruleSetVersion 1.0.0, arithmetic tolerance is 0 votes. Every alert records "Rule PU_VS_WARD_COLLATION (v1.0.0)" so findings are reproducible.',
    relatedLessonId: 'opening-investigation',
  },
  {
    id: 'unexplained-difference',
    term: 'Unexplained difference',
    shortDefinition:
      'A documented gap between two stage records where no authorised correction note has yet been found.',
    plainExplanation:
      'E-TRACE uses neutral language. Calling something an "Unexplained difference" records the factual observation that numbers changed between stages and that supporting paperwork is currently missing, without accusing anyone.',
    workedExample:
      'On PU 19/01/02/006, Candidate A reads 320 at Polling Unit and Electronic Upload, then 420 at Ward Collation. With no Form EC40G memo attached, the status is "Unexplained".',
    relatedLessonId: 'reading-result-history',
  },
  {
    id: 'double-entry',
    term: 'Double-entry verification',
    shortDefinition:
      'Requiring two different reviewers to independently verify a figure before it becomes confirmed.',
    plainExplanation:
      'People make typing slips when tired. Having a second reviewer verify the same figure prevents accidental errors. If the two reviewers disagree, a third independent reviewer adjudicates.',
    workedExample:
      'Tunde reads 320 as Reviewer 1, and Halima confirms 320 as Reviewer 2. Only then does the figure lock as a confirmed claim.',
    relatedLessonId: 'reading-and-reviewing-ai',
  },
  {
    id: 'ndpa-2023',
    term: 'Nigeria Data Protection Act 2023',
    shortDefinition:
      'Nigeria national data protection law governing lawful, minimal, and secure handling of personal data.',
    plainExplanation:
      'Even when documenting public elections, observers and analysts handle personal data such as collector names, phone metadata, or private signatures. Under NDPA 2023 principles, collect only what is needed, restrict sensitive files appropriately, and never publish private personal details.',
    workedExample:
      'An observer dossier containing a witness phone number is registered with Access Level "Confidential" so Public User sessions cannot view personal contact details.',
    relatedLessonId: 'staying-safe-ndpa',
  },
];

export const GLOSSARY_MAP: Record<string, GlossaryTerm> = Object.fromEntries(
  GLOSSARY_TERMS.map((t) => [t.id, t])
);

export const SCREEN_HELP_DEFINITIONS: ScreenHelpDefinition[] = [
  {
    routePrefix: '/overview',
    screenTitle: 'Overview Dashboard',
    explanation:
      'Your home desk summarizing monitored polling units, registered evidence counts, open investigative leads, and your Academy progress.',
    recommendedLessonId: 'what-etrace-is',
    recommendedTourId: 'tour-app-shell',
  },
  {
    routePrefix: '/evidence-vault',
    screenTitle: 'Evidence Vault',
    explanation:
      'Stores result sheets, collation records, and supporting dossiers with browser-computed SHA-256 fingerprints. Originals are never replaced; new uploads create Version N+1.',
    recommendedLessonId: 'uploading-evidence',
    recommendedTourId: 'tour-upload-evidence',
  },
  {
    routePrefix: '/verification-queue',
    screenTitle: 'Verification Queue',
    explanation:
      'Lists documents awaiting AI-assisted reading, double-entry review, or third-reviewer adjudication for disagreements.',
    recommendedLessonId: 'reading-and-reviewing-ai',
    recommendedTourId: 'tour-review-extraction',
  },
  {
    routePrefix: '/result-history',
    screenTitle: 'Result History Reconstruction',
    explanation:
      'Traces a single polling unit across six stages from physical sheet to declaration, highlighting exact stage deltas and whether documented explanations exist.',
    recommendedLessonId: 'reading-result-history',
    recommendedTourId: 'tour-result-history',
  },
  {
    routePrefix: '/discrepancies',
    screenTitle: 'Discrepancies & Verification Rules',
    explanation:
      'Shows deterministic leads flagged by the active Election Ruleset. Remember: an anomaly is an investigative lead, never proof of wrongdoing.',
    recommendedLessonId: 'opening-investigation',
    recommendedTourId: 'tour-open-investigation',
  },
  {
    routePrefix: '/investigations',
    screenTitle: 'Investigations Dossier',
    explanation:
      'Tracks active inquiries opened from discrepancy alerts. Analysts record neutral verification notes and link additional documentary evidence.',
    recommendedLessonId: 'opening-investigation',
    recommendedTourId: 'tour-open-investigation',
  },
  {
    routePrefix: '/audit-log',
    screenTitle: 'Append-Only Audit Log',
    explanation:
      'A chronological, hash-chained record of every upload, review decision, status change, and ruleset update.',
    recommendedLessonId: 'reading-audit-log',
    recommendedTourId: 'tour-app-shell',
  },
  {
    routePrefix: '/academy',
    screenTitle: 'E-TRACE Academy',
    explanation:
      'Role-based lessons, interactive practice sandboxes, guided platform tours, and plain-English glossary references.',
    recommendedLessonId: 'what-etrace-is',
    recommendedTourId: 'tour-app-shell',
  },
  {
    routePrefix: '/settings',
    screenTitle: 'Workspace Settings',
    explanation:
      'Switch between Ink dark and Paper light themes, enter Practice mode, replay the welcome guide, or reset demo data.',
    recommendedLessonId: 'staying-safe-ndpa',
    recommendedTourId: 'tour-app-shell',
  },
];

export function resolveScreenHelp(pathname: string): ScreenHelpDefinition {
  // Handle review workspace specifically if inside /evidence-vault/.../review
  if (pathname.includes('/evidence-vault/') && pathname.includes('/review')) {
    return {
      routePrefix: '/evidence-vault/review',
      screenTitle: 'Split-View Extraction Review',
      explanation:
        'Compare AI-proposed figures on the right with highlighted bounding boxes on the source document on the left. Fields below 85% confidence require human confirmation.',
      recommendedLessonId: 'reading-and-reviewing-ai',
      recommendedTourId: 'tour-review-extraction',
    };
  }
  return (
    SCREEN_HELP_DEFINITIONS.find((d) => pathname.startsWith(d.routePrefix)) ??
    SCREEN_HELP_DEFINITIONS[0]
  );
}
