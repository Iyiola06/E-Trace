import type { ElectionStage, InvestigationStatusLabel } from '../data/types';

export type VerificationRuleId =
  | 'PU_VS_ELECTRONIC_UPLOAD'
  | 'PU_VS_WARD_COLLATION'
  | 'WARD_VS_SUM_OF_PU'
  | 'LGA_VS_WARDS'
  | 'STATE_VS_LGAS'
  | 'DECLARED_VS_SUPPORTING'
  | 'ARITHMETIC_CANDIDATE_TOTALS'
  | 'REJECTED_BALLOTS_ACCOUNTED'
  | 'VOTES_EXCEED_ACCREDITATION'
  | 'MISSING_REQUIRED_FIELDS'
  | 'MISSING_COLLATION_RECORDS'
  | 'DUPLICATE_DOCUMENTS'
  | 'INCONSISTENT_TIMESTAMPS'
  | 'CONFLICTING_SOURCES';

export type DiscrepancyCategoryLabel =
  | 'Unexplained difference'
  | 'Aggregation mismatch'
  | 'Arithmetic mismatch'
  | 'Over-accreditation'
  | 'Missing record'
  | 'Duplicate document'
  | 'Timestamp inconsistency'
  | 'Conflicting sources';

export type VerificationSeverity = 'Low' | 'Medium' | 'High';
export type VerificationConfidence = 'High' | 'Medium' | 'Low';

export interface ComparedRecordRef {
  label: string;
  stage: ElectionStage;
  documentId?: string;
  documentCode?: string;
  claimId?: string;
  pollingUnitId?: string;
  value?: number | string;
}

export interface VerificationAlert {
  id: string;
  ruleId: VerificationRuleId;
  ruleSetVersion: string;
  electionId: string;
  pollingUnitId?: string;
  wardId?: string;
  lgaId?: string;
  affectedStage: ElectionStage;
  earliestStage: ElectionStage;
  category: DiscrepancyCategoryLabel;
  title: string;
  whatDetected: string;
  whyFlagged: string;
  comparedRecords: ComparedRecordRef[];
  severity: VerificationSeverity;
  confidenceLevel: VerificationConfidence;
  confidenceScore: number;
  requiredEvidence: string;
  expectedValue?: number;
  observedValue?: number;
  variance?: number;
  candidateId?: string;
  status: InvestigationStatusLabel;
  detectedAt: string;
}

export interface StageRuleException {
  pollingUnitId?: string;
  wardId?: string;
  lgaId?: string;
  ruleId: VerificationRuleId;
  reason: string;
  approvedBy: string;
}

export interface ElectionRuleSet {
  ruleSetVersion: string;
  electionId: string;
  name: string;
  updatedAt: string;
  /** Tolerated vote difference for arithmetic rounding or documented manual register allowances */
  maxArithmeticTolerance: number;
  /** Tolerated votes above biometric accreditation when manual register fallback is permitted */
  allowManualAccreditationMargin: number;
  /** Maximum clock skew in minutes before an upload vs original timestamp order is flagged */
  maxTimestampSkewMinutes: number;
  /** Whether a missing electronic upload mirror triggers an alert when physical EC8A exists */
  requireElectronicUploadMirror: boolean;
  /** Rules explicitly disabled for this election configuration */
  disabledRules: VerificationRuleId[];
  /** Documented election-specific exceptions so known anomalies are not misclassified */
  exceptions: StageRuleException[];
}

export interface RuleMetadata {
  ruleId: VerificationRuleId;
  name: string;
  category: DiscrepancyCategoryLabel;
  defaultSeverity: VerificationSeverity;
  description: string;
}
