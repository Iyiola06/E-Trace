import type { BoundingBox } from './extractionSchema';
import type { DocumentReviewSession } from './extraction';
import type { ElectionRuleSet } from '../verification/types';

export type Role =
  | 'Super Administrator'
  | 'Evidence Collector'
  | 'Verification Analyst'
  | 'Independent Auditor'
  | 'Public User';

export type ElectionStage =
  | 'polling_unit'
  | 'electronic_upload'
  | 'ward'
  | 'lga'
  | 'state'
  | 'declaration';

export type InvestigationStatusLabel =
  | 'Not flagged'
  | 'Flagged'
  | 'Under investigation'
  | 'Explained'
  | 'Unexplained'
  | 'Closed';

export type VerificationStatus =
  | 'verified'
  | 'pending'
  | 'discrepancy'
  | 'critical'
  | 'missing'
  | 'duplicate';

export type ScenarioTag =
  | 'consistent_unit'
  | 'canonical_plus_100'
  | 'votes_exceed_accreditation'
  | 'arithmetic_mismatch'
  | 'missing_collation_doc'
  | 'duplicate_upload';

export type DocumentCategory =
  | 'Polling unit result sheet'
  | 'Ward collation'
  | 'LGA collation'
  | 'State collation'
  | 'Official declaration'
  | 'Observer report'
  | 'Party agent copy'
  | 'Other';

export type SourceClassification =
  | 'Official record'
  | 'Observer submission'
  | 'Supporting evidence';

export type AccessLevel = 'Public' | 'Restricted' | 'Confidential';

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  organization: string;
  badgeCode: string;
  active: boolean;
  createdAt: string;
}

export interface Election {
  id: string;
  title: string;
  cycleYear: number;
  electionType: 'Governorship' | 'Presidential' | 'Legislative';
  stateId: string;
  electionDate: string;
  status: 'monitoring' | 'archived' | 'scheduled';
  isDemoData: boolean;
  demoDisclaimer: string;
}

export interface State {
  id: string;
  name: string;
  code: string;
  capital: string;
  registeredVoters: number;
}

export interface LGA {
  id: string;
  stateId: string;
  name: string;
  code: string;
  wardCount: number;
}

export interface Ward {
  id: string;
  lgaId: string;
  stateId: string;
  name: string;
  code: string;
  collationCenter: string;
}

export interface PollingUnit {
  id: string;
  wardId: string;
  lgaId: string;
  stateId: string;
  code: string;
  name: string;
  registeredVoters: number;
  accreditedVoters: number;
  verificationStatus: VerificationStatus;
  scenarioTag?: ScenarioTag;
  scenarioLabel?: string;
}

export interface PoliticalParty {
  id: string;
  code: string;
  name: string;
  colorHex: string;
  isDemoFictional: boolean;
}

export interface Candidate {
  id: string;
  fullName: string;
  partyId: string | null;
  partyCode: string;
  ballotOrder: number;
  runningMate?: string;
  electionId?: string;
}

export interface ResultDocument {
  id: string;
  electionId: string;
  stage: ElectionStage;
  pollingUnitId?: string;
  wardId?: string;
  lgaId?: string;
  locationLabel: string;
  slotKey: string;
  category: DocumentCategory;
  sourceClassification: SourceClassification;
  accessLevel: AccessLevel;
  sourceOrganization: string;
  collectorName: string;
  originalCreatedAt?: string;
  formType: string;
  documentCode: string;
  fileName: string;
  sha256Hash: string;
  fileSizeBytes: number;
  mimeType: string;
  capturedAt: string;
  uploadedAt: string;
  uploadedBy: string;
  evidenceSourceId: string;
  version: number;
  previousDocumentId?: string;
  duplicateOfDocumentId?: string;
  status: VerificationStatus;
  notes?: string;
  lastVerifiedAt?: string;
  lastVerifyResult?: 'match' | 'mismatch';
  seedTemplateKey?: string;
  timestampReliability?: 'reliably_established' | 'unverified';
  /** Set when the file's bytes were permanently removed. Hash, metadata and audit trail remain. */
  redactedAt?: string;
  redactionReason?: string;
}

export interface EvidenceSource {
  id: string;
  label: string;
  sourceType: 'field_observer' | 'party_agent' | 'civic_portal' | 'official_gazette';
  collectorId: string;
  collectorName: string;
  deviceFingerprint: string;
  gpsCoordinates?: string;
  chainCustodyVerified: boolean;
  submittedAt: string;
}

export type ClaimField =
  | 'registered_voters'
  | 'accredited_voters'
  | 'valid_votes'
  | 'rejected_votes'
  | 'total_votes_cast';

/**
 * Append-only forensic claim.
 * Nothing is ever overwritten; a correction creates a new claim referencing `supersedesClaimId`.
 */
export interface ExtractedFigure {
  id: string;
  documentId: string;
  stage: ElectionStage;
  pollingUnitId: string;
  candidateId?: string;
  field?: ClaimField;
  value: number;
  enteredBy: string;
  confirmedBy?: string;
  confidence: number;
  recordedAt: string;
  supersedesClaimId?: string;
  correctionReason?: string;
  boundingBox?: BoundingBox;
  sourceFieldKey?: string;
}

export interface CollationRecord {
  id: string;
  electionId: string;
  stage: ElectionStage;
  wardId?: string;
  lgaId?: string;
  pollingUnitId: string;
  documentId?: string;
  status: VerificationStatus;
  totalRecordedVotes: number;
  collatedAt?: string;
  collationOfficerTitle?: string;
}

export interface ResultEvent {
  id: string;
  electionId: string;
  pollingUnitId: string;
  stage: ElectionStage;
  eventType:
    | 'evidence_registered'
    | 'figure_extracted'
    | 'double_entry_confirmed'
    | 'claim_superseded'
    | 'collation_logged'
    | 'discrepancy_flagged'
    | 'duplicate_detected'
    | 'missing_document_alert';
  title: string;
  description: string;
  documentId?: string;
  actorId: string;
  actorName: string;
  occurredAt: string;
}

export interface Discrepancy {
  id: string;
  electionId: string;
  pollingUnitId: string;
  scenarioTag: ScenarioTag;
  severity: 'amber' | 'critical';
  category:
    | 'stage_figure_alteration'
    | 'over_voting_accreditation'
    | 'arithmetic_mismatch'
    | 'missing_collation_chain'
    | 'duplicate_submission';
  title: string;
  summary: string;
  expectedValue?: number;
  observedValue?: number;
  variance?: number;
  affectedStage: ElectionStage;
  evidenceDocumentIds: string[];
  status: 'open' | 'under_review' | 'explained' | 'unresolved';
  detectedAt: string;
}

export type InvestigationWorkflowStatus =
  | 'Open'
  | 'In review'
  | 'Awaiting evidence'
  | 'Explained'
  | 'Unexplained'
  | 'Closed';

export interface InvestigationQuestion {
  id: string;
  question: string;
  resolved: boolean;
  addedBy: string;
  addedAt: string;
}

export interface InvestigationActivityEntry {
  id: string;
  timestamp: string;
  actorName: string;
  actorRole: Role;
  action: string;
  note?: string;
}

export interface AuditorSignOff {
  auditorName: string;
  auditorRole: Role;
  findings: string;
  signedOffAt: string;
  status: 'approved' | 'flagged_further';
}

export interface Investigation {
  id: string;
  discrepancyId: string;
  caseCode: string;
  title: string;
  leadAnalystId: string;
  leadAnalystName: string;
  assignedAnalystId?: string;
  assignedAnalystName?: string;
  status: InvestigationWorkflowStatus;
  openedAt: string;
  summaryNote: string;
  attachedDocumentIds: string[];
  unresolvedQuestions: InvestigationQuestion[];
  activityLog: InvestigationActivityEntry[];
  auditorSignOff?: AuditorSignOff;
}

export interface ReportDocumentSnapshot {
  id: string;
  documentCode: string;
  category: string;
  stage: ElectionStage;
  sha256Hash: string;
  sourceClassification: SourceClassification;
  collectorName: string;
  accessLevel: AccessLevel;
}

export interface ReportStageComparison {
  candidateOrMetric: string;
  originalStage: string;
  originalValue: number | null;
  subsequentStage: string;
  subsequentValue: number | null;
  difference: number | null;
}

export interface ReportVerificationResultRow {
  ruleId: string;
  title: string;
  severity: string;
  status: string;
  ruleSetVersion: string;
}

export interface VerificationReport {
  id: string;
  electionId: string;
  reportCode: string;
  targetType: 'polling_unit' | 'investigation' | 'election_summary';
  targetId: string;
  pollingUnitId?: string;
  investigationId?: string;
  electionTitle: string;
  locationLabel: string;
  title: string;
  subtitle: string;
  issueDescription: string;
  publishedAt: string;
  authorTeam: string;
  generatedBy: string;
  scopeSummary: string;
  pollingUnitsReviewed: number;
  verifiedCount: number;
  discrepancyCount: number;
  sha256Digest: string;
  ruleSetVersion: string;
  claimIds: string[];
  documentSnapshots: ReportDocumentSnapshot[];
  stageComparisons: ReportStageComparison[];
  chronologicalEvents: Array<{
    id: string;
    occurredAt: string;
    stage: ElectionStage;
    title: string;
    description: string;
    documentId?: string;
  }>;
  verificationResults: ReportVerificationResultRow[];
  analystObservations: string;
  unresolvedQuestions: string[];
  findingsSummary: string[];
  status: string;
  isReleasableToPublic: boolean;
  isDemoData: boolean;
}

export interface AuditLog {
  id: string;
  sequence: number;
  timestamp: string;
  actorId: string;
  actorName: string;
  actorRole: Role;
  action: string;
  targetType: 'claim' | 'document' | 'discrepancy' | 'investigation' | 'report' | 'system';
  targetId: string;
  previousHash: string;
  entryHash: string;
  integrityHash: string;
  detail: string;
}

export type NotificationCategory =
  | 'new_evidence'
  | 'processing_complete'
  | 'discrepancy_detected'
  | 'investigation_assigned'
  | 'report_completed';

export interface Notification {
  id: string;
  category: NotificationCategory;
  title: string;
  body: string;
  severity: 'info' | 'amber' | 'critical' | 'verified';
  createdAt: string;
  read: boolean;
  pollingUnitId?: string;
  href?: string;
}

export interface ETraceSnapshot {
  schemaVersion: number;
  demoBanner: string;
  users: User[];
  elections: Election[];
  states: State[];
  lgas: LGA[];
  wards: Ward[];
  pollingUnits: PollingUnit[];
  parties: PoliticalParty[];
  candidates: Candidate[];
  documents: ResultDocument[];
  evidenceSources: EvidenceSource[];
  claims: ExtractedFigure[];
  collationRecords: CollationRecord[];
  resultEvents: ResultEvent[];
  discrepancies: Discrepancy[];
  investigations: Investigation[];
  reports: VerificationReport[];
  auditLogs: AuditLog[];
  notifications: Notification[];
  reviewSessions: Record<string, DocumentReviewSession>;
  ruleSets: Record<string, ElectionRuleSet>;
  unitInvestigationStatus: Record<string, InvestigationStatusLabel>;
}

export interface SearchResultItem {
  type: 'polling_unit' | 'document' | 'discrepancy';
  id: string;
  code: string;
  title: string;
  subtitle: string;
  status: VerificationStatus;
  hash?: string;
  pollingUnitId?: string;
}

export interface OverviewMetrics {
  electionsCount: number;
  totalPollingUnits: number;
  verifiedUnits: number;
  pendingUnits: number;
  discrepancyUnits: number;
  criticalUnits: number;
  missingUnits: number;
  duplicateUnits: number;
  totalDocuments: number;
  documentsReceived: number;
  documentsProcessed: number;
  recordsVerified: number;
  pollingUnitDocs: number;
  wardDocs: number;
  lgaDocs: number;
  totalClaims: number;
  confirmedClaims: number;
  supersededClaims: number;
  openDiscrepancies: number;
  unresolvedDiscrepancies: number;
  missingDocuments: number;
  activeInvestigations: number;
  investigationsOpen: number;
  investigationsCompleted: number;
}

export interface NewElectionInput {
  title: string;
  electionType: Election['electionType'];
  electionDate: string;
  stateName: string;
  stateCode: string;
  capital?: string;
  lgaCount: number;
  wardsPerLga: number;
  unitsPerWard: number;
  lgaNames: string[];
  /** Imported real geography; when present it replaces the generated lgaCount/wards/units structure. */
  geography?: Array<{ lga: string; ward: string; puName: string; puCode?: string; registeredVoters?: number }>;
  candidates: Array<{ fullName: string; partyCode: string }>;
}
