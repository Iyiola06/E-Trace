import { ElectionRuleSet, RuleMetadata } from './types';

export const VERIFICATION_RULES_CATALOG: RuleMetadata[] = [
  {
    ruleId: 'PU_VS_ELECTRONIC_UPLOAD',
    name: 'Polling Unit vs Electronic Upload',
    category: 'Unexplained difference',
    defaultSeverity: 'High',
    description:
      'Compares confirmed polling unit physical sheet tallies against the transmitted electronic upload record.',
  },
  {
    ruleId: 'PU_VS_WARD_COLLATION',
    name: 'Polling Unit vs Ward Collation',
    category: 'Unexplained difference',
    defaultSeverity: 'High',
    description:
      'Checks whether polling unit candidate figures change when transcribed onto the Ward Collation sheet.',
  },
  {
    ruleId: 'WARD_VS_SUM_OF_PU',
    name: 'Ward Totals vs Sum of Polling Units',
    category: 'Aggregation mismatch',
    defaultSeverity: 'High',
    description:
      'Sums underlying polling unit totals within each ward and compares against ward collation aggregate totals.',
  },
  {
    ruleId: 'LGA_VS_WARDS',
    name: 'LGA Totals vs Sum of Wards',
    category: 'Aggregation mismatch',
    defaultSeverity: 'High',
    description:
      'Compares LGA collation figures against the sum of recorded ward collation totals in that LGA.',
  },
  {
    ruleId: 'STATE_VS_LGAS',
    name: 'State Totals vs Sum of LGAs',
    category: 'Aggregation mismatch',
    defaultSeverity: 'High',
    description:
      'Compares state collation totals against the sum of underlying LGA collation records.',
  },
  {
    ruleId: 'DECLARED_VS_SUPPORTING',
    name: 'Official Declaration vs Supporting Records',
    category: 'Conflicting sources',
    defaultSeverity: 'High',
    description:
      'Verifies whether declared totals align with verified supporting collation and observer records.',
  },
  {
    ruleId: 'ARITHMETIC_CANDIDATE_TOTALS',
    name: 'Arithmetic Consistency of Candidate Totals',
    category: 'Arithmetic mismatch',
    defaultSeverity: 'Medium',
    description:
      'Checks that the sum of individual candidate vote claims equals the stated total valid votes.',
  },
  {
    ruleId: 'REJECTED_BALLOTS_ACCOUNTED',
    name: 'Rejected Ballots Accounted For',
    category: 'Arithmetic mismatch',
    defaultSeverity: 'Medium',
    description:
      'Verifies that valid votes plus rejected ballots equal the stated total votes cast.',
  },
  {
    ruleId: 'VOTES_EXCEED_ACCREDITATION',
    name: 'Votes Cast vs Accredited Voters',
    category: 'Over-accreditation',
    defaultSeverity: 'High',
    description:
      'Flags records where stated total votes cast exceed the accredited voter count beyond configured margin.',
  },
  {
    ruleId: 'MISSING_REQUIRED_FIELDS',
    name: 'Missing Required Fields',
    category: 'Missing record',
    defaultSeverity: 'Medium',
    description:
      'Checks that submitted stage records contain accredited voters, valid votes, rejected ballots, and total votes.',
  },
  {
    ruleId: 'MISSING_COLLATION_RECORDS',
    name: 'Missing Upward Collation Records',
    category: 'Missing record',
    defaultSeverity: 'Medium',
    description:
      'Flags verified polling units that lack a corresponding upward ward collation entry.',
  },
  {
    ruleId: 'DUPLICATE_DOCUMENTS',
    name: 'Duplicate SHA-256 Submissions',
    category: 'Duplicate document',
    defaultSeverity: 'Low',
    description:
      'Detects multiple evidence submissions carrying identical SHA-256 byte digests.',
  },
  {
    ruleId: 'INCONSISTENT_TIMESTAMPS',
    name: 'Chronological Timestamp Consistency',
    category: 'Timestamp inconsistency',
    defaultSeverity: 'Medium',
    description:
      'Verifies that collation timestamps do not precede polling unit capture and registration does not precede creation.',
  },
  {
    ruleId: 'CONFLICTING_SOURCES',
    name: 'Conflicting Evidence Across Sources',
    category: 'Conflicting sources',
    defaultSeverity: 'High',
    description:
      'Compares Official records, Observer submissions, and Supporting evidence for the same stage and unit.',
  },
];

export function createDefaultRuleSet(electionId = 'el-kora-gov-2026'): ElectionRuleSet {
  return {
    ruleSetVersion: '1.0.0',
    electionId,
    name: 'Nigerian Standard Electoral Verification Ruleset',
    updatedAt: '2026-11-14T08:00:00Z',
    maxArithmeticTolerance: 0,
    allowManualAccreditationMargin: 0,
    maxTimestampSkewMinutes: 5,
    requireElectronicUploadMirror: false,
    disabledRules: [],
    exceptions: [],
  };
}
