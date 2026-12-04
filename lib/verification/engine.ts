import type {
  Candidate,
  ElectionStage,
  ETraceSnapshot,
  ExtractedFigure,
  InvestigationStatusLabel,
  PollingUnit,
  ResultDocument,
} from '../data/types';
import { createDefaultRuleSet } from './rules';
import type {
  ComparedRecordRef,
  ElectionRuleSet,
  VerificationAlert,
  VerificationRuleId,
} from './types';

export const ORDERED_STAGES: ElectionStage[] = [
  'polling_unit',
  'electronic_upload',
  'ward',
  'lga',
  'state',
  'declaration',
];

export const STAGE_LABELS: Record<ElectionStage, string> = {
  polling_unit: 'Polling Unit sheet',
  electronic_upload: 'Electronic upload',
  ward: 'Ward collation',
  lga: 'LGA collation',
  state: 'State collation',
  declaration: 'Declaration',
};

function getActiveClaims(claims: ExtractedFigure[]): ExtractedFigure[] {
  const supersededIds = new Set(
    claims.map((c) => c.supersedesClaimId).filter((id): id is string => Boolean(id))
  );
  return claims.filter((c) => !supersededIds.has(c.id));
}

function findUnitClaimsByStage(
  activeClaims: ExtractedFigure[],
  pollingUnitId: string,
  stage: ElectionStage
): ExtractedFigure[] {
  return activeClaims.filter(
    (c) => c.pollingUnitId === pollingUnitId && c.stage === stage
  );
}

function getCandidateName(candidates: Candidate[], candidateId?: string): string {
  if (!candidateId) return 'Unknown candidate';
  const c = candidates.find((cand) => cand.id === candidateId);
  return c ? `${c.fullName} (${c.partyCode})` : candidateId;
}

function findDoc(docs: ResultDocument[], docId?: string): ResultDocument | undefined {
  if (!docId) return undefined;
  return docs.find((d) => d.id === docId);
}

function isRuleSuppressed(
  ruleSet: ElectionRuleSet,
  ruleId: VerificationRuleId,
  pu?: PollingUnit
): boolean {
  if (ruleSet.disabledRules.includes(ruleId)) return true;
  if (!pu) return false;
  return ruleSet.exceptions.some(
    (ex) =>
      ex.ruleId === ruleId &&
      ((ex.pollingUnitId && ex.pollingUnitId === pu.id) ||
        (ex.wardId && ex.wardId === pu.wardId) ||
        (ex.lgaId && ex.lgaId === pu.lgaId))
  );
}

function resolveAlertStatus(
  snapshot: ETraceSnapshot,
  pollingUnitId?: string,
  defaultStatus: InvestigationStatusLabel = 'Flagged'
): InvestigationStatusLabel {
  if (!pollingUnitId) return defaultStatus;
  if (snapshot.unitInvestigationStatus && snapshot.unitInvestigationStatus[pollingUnitId]) {
    return snapshot.unitInvestigationStatus[pollingUnitId];
  }
  const disc = snapshot.discrepancies.find((d) => d.pollingUnitId === pollingUnitId);
  if (disc) {
    const inv = snapshot.investigations.find((i) => i.discrepancyId === disc.id);
    if (inv) {
      if (inv.status === 'Closed') return 'Closed';
      if (inv.status === 'Explained') return 'Explained';
      if (inv.status === 'Unexplained') return 'Unexplained';
      return 'Under investigation';
    }
    if (disc.status === 'explained') return 'Explained';
    if (disc.status === 'unresolved') return 'Unexplained';
    return 'Flagged';
  }
  return defaultStatus;
}

export function runVerificationEngine(
  snapshot: ETraceSnapshot,
  customRuleSet?: ElectionRuleSet
): VerificationAlert[] {
  const electionId = snapshot.elections[0]?.id ?? 'el-kora-gov-2026';
  const ruleSet =
    customRuleSet ??
    snapshot.ruleSets?.[electionId] ??
    createDefaultRuleSet(electionId);

  const activeClaims = getActiveClaims(snapshot.claims);
  const alerts: VerificationAlert[] = [];
  const docById = new Map(snapshot.documents.map((d) => [d.id, d]));

  const makeAlertId = (ruleId: VerificationRuleId, suffix: string) =>
    `va-${ruleId.toLowerCase()}-${suffix}`;

  // Per-polling-unit rules
  for (const pu of snapshot.pollingUnits) {
    const puClaims = findUnitClaimsByStage(activeClaims, pu.id, 'polling_unit');
    const elecClaims = findUnitClaimsByStage(activeClaims, pu.id, 'electronic_upload');
    const wardClaims = findUnitClaimsByStage(activeClaims, pu.id, 'ward');
    const lgaClaims = findUnitClaimsByStage(activeClaims, pu.id, 'lga');
    const puDocs = snapshot.documents.filter(
      (d) => d.pollingUnitId === pu.id && d.status !== 'duplicate'
    );

    // 1. PU_VS_ELECTRONIC_UPLOAD
    if (!isRuleSuppressed(ruleSet, 'PU_VS_ELECTRONIC_UPLOAD', pu)) {
      if (puClaims.length > 0 && elecClaims.length > 0) {
        for (const cand of snapshot.candidates) {
          const puCand = puClaims.find((c) => c.candidateId === cand.id);
          const elCand = elecClaims.find((c) => c.candidateId === cand.id);
          if (puCand && elCand) {
            const diff = elCand.value - puCand.value;
            if (Math.abs(diff) > ruleSet.maxArithmeticTolerance) {
              const puDoc = docById.get(puCand.documentId);
              const elDoc = docById.get(elCand.documentId);
              alerts.push({
                id: makeAlertId('PU_VS_ELECTRONIC_UPLOAD', `${pu.id}-${cand.id}`),
                ruleId: 'PU_VS_ELECTRONIC_UPLOAD',
                ruleSetVersion: ruleSet.ruleSetVersion,
                electionId,
                pollingUnitId: pu.id,
                wardId: pu.wardId,
                lgaId: pu.lgaId,
                affectedStage: 'electronic_upload',
                earliestStage: 'electronic_upload',
                category: 'Unexplained difference',
                title: `${pu.name}: Unexplained difference of ${diff > 0 ? `+${diff}` : diff} votes for ${cand.fullName} (${cand.partyCode}) in Electronic Upload`,
                whatDetected: `Polling Unit physical sheet records ${puCand.value} votes for ${cand.fullName} (${cand.partyCode}), whereas Electronic Upload records ${elCand.value}.`,
                whyFlagged: `Rule PU_VS_ELECTRONIC_UPLOAD (v${ruleSet.ruleSetVersion}) detected variance ${diff} exceeding tolerance ${ruleSet.maxArithmeticTolerance}.`,
                comparedRecords: [
                  {
                    label: `${STAGE_LABELS.polling_unit} (${puDoc?.documentCode ?? puCand.documentId})`,
                    stage: 'polling_unit',
                    documentId: puDoc?.id,
                    documentCode: puDoc?.documentCode,
                    claimId: puCand.id,
                    pollingUnitId: pu.id,
                    value: puCand.value,
                  },
                  {
                    label: `${STAGE_LABELS.electronic_upload} (${elDoc?.documentCode ?? elCand.documentId})`,
                    stage: 'electronic_upload',
                    documentId: elDoc?.id,
                    documentCode: elDoc?.documentCode,
                    claimId: elCand.id,
                    pollingUnitId: pu.id,
                    value: elCand.value,
                  },
                ],
                severity: 'High',
                confidenceLevel: 'High',
                confidenceScore: Math.min(puCand.confidence, elCand.confidence),
                requiredEvidence:
                  'Original transmitted EC8A portal image and presiding officer transmission log.',
                expectedValue: puCand.value,
                observedValue: elCand.value,
                variance: diff,
                candidateId: cand.id,
                status: resolveAlertStatus(snapshot, pu.id, 'Unexplained'),
                detectedAt: elCand.recordedAt,
              });
            }
          }
        }
      } else if (
        ruleSet.requireElectronicUploadMirror &&
        puClaims.length > 0 &&
        elecClaims.length === 0 &&
        !puDocs.some((d) => d.stage === 'electronic_upload')
      ) {
        alerts.push({
          id: makeAlertId('PU_VS_ELECTRONIC_UPLOAD', `${pu.id}-missing-mirror`),
          ruleId: 'PU_VS_ELECTRONIC_UPLOAD',
          ruleSetVersion: ruleSet.ruleSetVersion,
          electionId,
          pollingUnitId: pu.id,
          wardId: pu.wardId,
          lgaId: pu.lgaId,
          affectedStage: 'electronic_upload',
          earliestStage: 'electronic_upload',
          category: 'Missing record',
          title: `${pu.name}: Missing electronic upload portal mirror`,
          whatDetected:
            'Polling unit result sheet is verified, but no electronic upload mirror has been registered under current election configuration.',
          whyFlagged: `Rule PU_VS_ELECTRONIC_UPLOAD (v${ruleSet.ruleSetVersion}) requires an electronic upload mirror when requireElectronicUploadMirror is enabled.`,
          comparedRecords: puDocs.map((d) => ({
            label: `${STAGE_LABELS[d.stage]} (${d.documentCode})`,
            stage: d.stage,
            documentId: d.id,
            documentCode: d.documentCode,
            pollingUnitId: pu.id,
          })),
          severity: 'Medium',
          confidenceLevel: 'High',
          confidenceScore: 0.92,
          requiredEvidence: 'Official portal upload screenshot or transmission timestamp log.',
          status: resolveAlertStatus(snapshot, pu.id, 'Flagged'),
          detectedAt: puDocs[0]?.uploadedAt ?? '2026-11-14T18:00:00Z',
        });
      }
    }

    // 2. PU_VS_WARD_COLLATION
    if (!isRuleSuppressed(ruleSet, 'PU_VS_WARD_COLLATION', pu)) {
      for (const cand of snapshot.candidates) {
        const puCand = puClaims.find((c) => c.candidateId === cand.id);
        const wardCand = wardClaims.find((c) => c.candidateId === cand.id);
        if (puCand && wardCand) {
          const diff = wardCand.value - puCand.value;
          if (Math.abs(diff) > ruleSet.maxArithmeticTolerance) {
            const puDoc = docById.get(puCand.documentId);
            const elecCand = elecClaims.find((c) => c.candidateId === cand.id);
            const elDoc = elecCand ? docById.get(elecCand.documentId) : undefined;
            const wardDoc = docById.get(wardCand.documentId);
            const hasCorrectionExplanation = Boolean(wardCand.supersedesClaimId && wardCand.correctionReason);

            const compared: ComparedRecordRef[] = [
              {
                label: `${STAGE_LABELS.polling_unit} (${puDoc?.documentCode ?? puCand.documentId})`,
                stage: 'polling_unit',
                documentId: puDoc?.id,
                documentCode: puDoc?.documentCode,
                claimId: puCand.id,
                pollingUnitId: pu.id,
                value: puCand.value,
              },
            ];
            if (elecCand) {
              compared.push({
                label: `${STAGE_LABELS.electronic_upload} (${elDoc?.documentCode ?? elecCand.documentId})`,
                stage: 'electronic_upload',
                documentId: elDoc?.id,
                documentCode: elDoc?.documentCode,
                claimId: elecCand.id,
                pollingUnitId: pu.id,
                value: elecCand.value,
              });
            }
            compared.push({
              label: `${STAGE_LABELS.ward} (${wardDoc?.documentCode ?? wardCand.documentId})`,
              stage: 'ward',
              documentId: wardDoc?.id,
              documentCode: wardDoc?.documentCode,
              claimId: wardCand.id,
              pollingUnitId: pu.id,
              value: wardCand.value,
            });

            alerts.push({
              id: makeAlertId('PU_VS_WARD_COLLATION', `${pu.id}-${cand.id}`),
              ruleId: 'PU_VS_WARD_COLLATION',
              ruleSetVersion: ruleSet.ruleSetVersion,
              electionId,
              pollingUnitId: pu.id,
              wardId: pu.wardId,
              lgaId: pu.lgaId,
              affectedStage: 'ward',
              earliestStage: 'ward',
              category: 'Unexplained difference',
              title: `${pu.name}: Unexplained difference of ${diff > 0 ? `+${diff}` : diff} votes for ${cand.fullName} (${cand.partyCode}) at Ward Collation`,
              whatDetected: `Candidate ${cand.partyCode} was recorded as ${puCand.value} at the polling unit${
                elecCand ? ` and ${elecCand.value} in the electronic upload` : ''
              }, then recorded as ${wardCand.value} at Ward Collation (${diff > 0 ? `+${diff}` : diff} votes).`,
              whyFlagged: `Rule PU_VS_WARD_COLLATION (v${ruleSet.ruleSetVersion}) flagged a cross-stage difference of ${diff} exceeding tolerance ${ruleSet.maxArithmeticTolerance} with no documented correction sheet.`,
              comparedRecords: compared,
              severity: Math.abs(diff) >= 50 ? 'High' : 'Medium',
              confidenceLevel: 'High',
              confidenceScore: Math.min(puCand.confidence, wardCand.confidence),
              requiredEvidence:
                'Signed Ward Collation remark sheet (Form EC40G/correction memo) or party agent counter-signed recount ledger.',
              expectedValue: puCand.value,
              observedValue: wardCand.value,
              variance: diff,
              candidateId: cand.id,
              status: resolveAlertStatus(
                snapshot,
                pu.id,
                hasCorrectionExplanation ? 'Explained' : 'Unexplained'
              ),
              detectedAt: wardCand.recordedAt,
            });
          }
        }
      }
    }

    // 7, 8, 9, 10: Stage-internal arithmetic, accreditation, and missing-field checks
    const stageChecks: Array<{ stage: ElectionStage; claims: ExtractedFigure[] }> = [
      { stage: 'polling_unit', claims: puClaims },
      { stage: 'electronic_upload', claims: elecClaims },
      { stage: 'ward', claims: wardClaims },
      { stage: 'lga', claims: lgaClaims },
    ];

    for (const { stage, claims } of stageChecks) {
      if (claims.length === 0) continue;
      const candClaims = claims.filter((c) => Boolean(c.candidateId));
      const validClaim = claims.find((c) => c.field === 'valid_votes');
      const rejectedClaim = claims.find((c) => c.field === 'rejected_votes');
      const totalClaim = claims.find((c) => c.field === 'total_votes_cast');
      const accreditedClaim = claims.find((c) => c.field === 'accredited_voters');
      const stageDoc = docById.get(claims[0].documentId);

      // 7. ARITHMETIC_CANDIDATE_TOTALS
      if (
        !isRuleSuppressed(ruleSet, 'ARITHMETIC_CANDIDATE_TOTALS', pu) &&
        candClaims.length > 0 &&
        validClaim
      ) {
        const candSum = candClaims.reduce((s, c) => s + c.value, 0);
        const diff = validClaim.value - candSum;
        if (Math.abs(diff) > ruleSet.maxArithmeticTolerance) {
          alerts.push({
            id: makeAlertId('ARITHMETIC_CANDIDATE_TOTALS', `${pu.id}-${stage}`),
            ruleId: 'ARITHMETIC_CANDIDATE_TOTALS',
            ruleSetVersion: ruleSet.ruleSetVersion,
            electionId,
            pollingUnitId: pu.id,
            wardId: pu.wardId,
            lgaId: pu.lgaId,
            affectedStage: stage,
            earliestStage: stage,
            category: 'Arithmetic mismatch',
            title: `${pu.name}: Candidate sum (${candSum}) differs from Total Valid Votes (${validClaim.value})`,
            whatDetected: `Sum of ${candClaims.length} candidate tallies is ${candSum}, whereas stated valid votes is ${validClaim.value} (difference: ${diff > 0 ? `+${diff}` : diff}).`,
            whyFlagged: `Rule ARITHMETIC_CANDIDATE_TOTALS (v${ruleSet.ruleSetVersion}) requires candidate sum parity within tolerance ${ruleSet.maxArithmeticTolerance}.`,
            comparedRecords: [
              {
                label: `${STAGE_LABELS[stage]} (${stageDoc?.documentCode ?? validClaim.documentId})`,
                stage,
                documentId: stageDoc?.id,
                documentCode: stageDoc?.documentCode,
                claimId: validClaim.id,
                pollingUnitId: pu.id,
                value: `${candSum} vs ${validClaim.value}`,
              },
            ],
            severity: 'Medium',
            confidenceLevel: 'High',
            confidenceScore: validClaim.confidence,
            requiredEvidence: 'High-resolution scan of candidate tally rows and valid-votes subtotal line.',
            expectedValue: candSum,
            observedValue: validClaim.value,
            variance: diff,
            status: resolveAlertStatus(snapshot, pu.id, 'Flagged'),
            detectedAt: validClaim.recordedAt,
          });
        }
      }

      // 8. REJECTED_BALLOTS_ACCOUNTED
      if (
        !isRuleSuppressed(ruleSet, 'REJECTED_BALLOTS_ACCOUNTED', pu) &&
        rejectedClaim &&
        totalClaim &&
        (validClaim || candClaims.length > 0)
      ) {
        const validBase = validClaim
          ? validClaim.value
          : candClaims.reduce((s, c) => s + c.value, 0);
        const expectedTotal = validBase + rejectedClaim.value;
        const diff = totalClaim.value - expectedTotal;
        if (Math.abs(diff) > ruleSet.maxArithmeticTolerance) {
          alerts.push({
            id: makeAlertId('REJECTED_BALLOTS_ACCOUNTED', `${pu.id}-${stage}`),
            ruleId: 'REJECTED_BALLOTS_ACCOUNTED',
            ruleSetVersion: ruleSet.ruleSetVersion,
            electionId,
            pollingUnitId: pu.id,
            wardId: pu.wardId,
            lgaId: pu.lgaId,
            affectedStage: stage,
            earliestStage: stage,
            category: 'Arithmetic mismatch',
            title: `${pu.name}: Unexplained difference of ${diff > 0 ? `+${diff}` : diff} between valid plus rejected (${expectedTotal}) and stated total (${totalClaim.value})`,
            whatDetected: `Valid votes (${validBase}) plus rejected ballots (${rejectedClaim.value}) equal ${expectedTotal}, whereas stated total votes cast is ${totalClaim.value}.`,
            whyFlagged: `Rule REJECTED_BALLOTS_ACCOUNTED (v${ruleSet.ruleSetVersion}) detected arithmetic difference ${diff} exceeding tolerance ${ruleSet.maxArithmeticTolerance}.`,
            comparedRecords: [
              {
                label: `${STAGE_LABELS[stage]} (${stageDoc?.documentCode ?? totalClaim.documentId})`,
                stage,
                documentId: stageDoc?.id,
                documentCode: stageDoc?.documentCode,
                claimId: totalClaim.id,
                pollingUnitId: pu.id,
                value: `${expectedTotal} vs ${totalClaim.value}`,
              },
            ],
            severity: Math.abs(diff) >= 25 ? 'Medium' : 'Low',
            confidenceLevel: 'High',
            confidenceScore: totalClaim.confidence,
            requiredEvidence: 'Ballot accounting statement (Form EC40A) showing unused, spoiled, and rejected ballots.',
            expectedValue: expectedTotal,
            observedValue: totalClaim.value,
            variance: diff,
            status: resolveAlertStatus(snapshot, pu.id, 'Flagged'),
            detectedAt: totalClaim.recordedAt,
          });
        }
      }

      // 9. VOTES_EXCEED_ACCREDITATION
      if (!isRuleSuppressed(ruleSet, 'VOTES_EXCEED_ACCREDITATION', pu) && totalClaim) {
        const accredited = accreditedClaim?.value ?? pu.accreditedVoters;
        const excess = totalClaim.value - accredited;
        if (excess > ruleSet.allowManualAccreditationMargin) {
          alerts.push({
            id: makeAlertId('VOTES_EXCEED_ACCREDITATION', `${pu.id}-${stage}`),
            ruleId: 'VOTES_EXCEED_ACCREDITATION',
            ruleSetVersion: ruleSet.ruleSetVersion,
            electionId,
            pollingUnitId: pu.id,
            wardId: pu.wardId,
            lgaId: pu.lgaId,
            affectedStage: stage,
            earliestStage: stage,
            category: 'Over-accreditation',
            title: `${pu.name}: Total votes cast (${totalClaim.value}) exceed accredited voters (${accredited}) by +${excess}`,
            whatDetected: `Total votes cast (${totalClaim.value}) exceed recorded accredited voters (${accredited}) by ${excess} at ${STAGE_LABELS[stage]}.`,
            whyFlagged: `Rule VOTES_EXCEED_ACCREDITATION (v${ruleSet.ruleSetVersion}) permits manual accreditation margin of ${ruleSet.allowManualAccreditationMargin}; observed excess is +${excess}.`,
            comparedRecords: [
              {
                label: `Accreditation Register (${pu.code})`,
                stage,
                documentId: stageDoc?.id,
                documentCode: stageDoc?.documentCode,
                claimId: accreditedClaim?.id,
                pollingUnitId: pu.id,
                value: accredited,
              },
              {
                label: `${STAGE_LABELS[stage]} Total Cast (${stageDoc?.documentCode ?? totalClaim.documentId})`,
                stage,
                documentId: stageDoc?.id,
                documentCode: stageDoc?.documentCode,
                claimId: totalClaim.id,
                pollingUnitId: pu.id,
                value: totalClaim.value,
              },
            ],
            severity: 'High',
            confidenceLevel: 'High',
            confidenceScore: totalClaim.confidence,
            requiredEvidence: 'Biometric accreditation device export log and incident form confirming any manual voter verification.',
            expectedValue: accredited,
            observedValue: totalClaim.value,
            variance: excess,
            status: resolveAlertStatus(snapshot, pu.id, 'Under investigation'),
            detectedAt: totalClaim.recordedAt,
          });
        }
      }

      // 10. MISSING_REQUIRED_FIELDS (at polling_unit stage)
      if (!isRuleSuppressed(ruleSet, 'MISSING_REQUIRED_FIELDS', pu) && stage === 'polling_unit') {
        const missingFields: string[] = [];
        if (!accreditedClaim) missingFields.push('accredited_voters');
        if (!validClaim) missingFields.push('valid_votes');
        if (!rejectedClaim) missingFields.push('rejected_votes');
        if (!totalClaim) missingFields.push('total_votes_cast');
        if (candClaims.length === 0) missingFields.push('candidate_tallies');

        // Also check reviewSession null fields if a review session exists for this doc
        const reviewSess = stageDoc ? snapshot.reviewSessions?.[stageDoc.id] : undefined;
        const nullReviewFields =
          reviewSess?.fields
            .filter((f) => f.status !== 'Rejected' && f.currentValue === null)
            .map((f) => f.label) ?? [];

        if (missingFields.length > 0 || nullReviewFields.length > 0) {
          const combined = Array.from(new Set([...missingFields, ...nullReviewFields]));
          alerts.push({
            id: makeAlertId('MISSING_REQUIRED_FIELDS', `${pu.id}-${stage}`),
            ruleId: 'MISSING_REQUIRED_FIELDS',
            ruleSetVersion: ruleSet.ruleSetVersion,
            electionId,
            pollingUnitId: pu.id,
            wardId: pu.wardId,
            lgaId: pu.lgaId,
            affectedStage: stage,
            earliestStage: stage,
            category: 'Missing record',
            title: `${pu.name}: Missing or illegible required fields (${combined.join(', ')})`,
            whatDetected: `Required result sheet fields could not be confirmed: ${combined.join(', ')}.`,
            whyFlagged: `Rule MISSING_REQUIRED_FIELDS (v${ruleSet.ruleSetVersion}) requires accredited voters, valid votes, rejected ballots, total cast, and candidate lines.`,
            comparedRecords: stageDoc
              ? [
                  {
                    label: `${STAGE_LABELS[stage]} (${stageDoc.documentCode})`,
                    stage,
                    documentId: stageDoc.id,
                    documentCode: stageDoc.documentCode,
                    pollingUnitId: pu.id,
                  },
                ]
              : [],
            severity: 'Medium',
            confidenceLevel: 'Medium',
            confidenceScore: 0.72,
            requiredEvidence: 'Clearer supplemental photograph or certified copy from party agent / electoral office.',
            status: resolveAlertStatus(snapshot, pu.id, 'Flagged'),
            detectedAt: stageDoc?.uploadedAt ?? '2026-11-14T18:00:00Z',
          });
        }
      }
    }

    // 11. MISSING_COLLATION_RECORDS
    if (!isRuleSuppressed(ruleSet, 'MISSING_COLLATION_RECORDS', pu)) {
      const wardCollation = snapshot.collationRecords.find(
        (cr) => cr.pollingUnitId === pu.id && cr.stage === 'ward'
      );
      if (
        puClaims.length > 0 &&
        (!wardCollation || wardCollation.status === 'missing' || wardClaims.length === 0)
      ) {
        const puDoc = docById.get(puClaims[0].documentId);
        alerts.push({
          id: makeAlertId('MISSING_COLLATION_RECORDS', pu.id),
          ruleId: 'MISSING_COLLATION_RECORDS',
          ruleSetVersion: ruleSet.ruleSetVersion,
          electionId,
          pollingUnitId: pu.id,
          wardId: pu.wardId,
          lgaId: pu.lgaId,
          affectedStage: 'ward',
          earliestStage: 'ward',
          category: 'Missing record',
          title: `${pu.name}: Missing Ward Collation record (Form EC8B)`,
          whatDetected:
            'Polling Unit EC8A result sheet is verified and hashed, but no corresponding Ward Collation entry exists.',
          whyFlagged: `Rule MISSING_COLLATION_RECORDS (v${ruleSet.ruleSetVersion}) checks upward collation completeness for every verified polling unit.`,
          comparedRecords: puDoc
            ? [
                {
                  label: `Polling Unit Sheet (${puDoc.documentCode})`,
                  stage: 'polling_unit',
                  documentId: puDoc.id,
                  documentCode: puDoc.documentCode,
                  pollingUnitId: pu.id,
                },
              ]
            : [],
          severity: 'Medium',
          confidenceLevel: 'High',
          confidenceScore: 0.96,
          requiredEvidence: 'Certified copy of Ward Collation Form EC8B covering this polling unit row.',
          status: resolveAlertStatus(snapshot, pu.id, 'Flagged'),
          detectedAt: puDoc?.uploadedAt ?? '2026-11-15T00:15:00Z',
        });
      }
    }

    // 13. INCONSISTENT_TIMESTAMPS
    if (!isRuleSuppressed(ruleSet, 'INCONSISTENT_TIMESTAMPS', pu) && puDocs.length > 0) {
      const skewMs = ruleSet.maxTimestampSkewMinutes * 60 * 1000;
      const puOrigin = puDocs
        .filter((d) => d.stage === 'polling_unit')
        .map((d) => new Date(d.originalCreatedAt || d.capturedAt).getTime())
        .sort((a, b) => a - b)[0];

      for (const doc of puDocs) {
        if (doc.originalCreatedAt) {
          const origMs = new Date(doc.originalCreatedAt).getTime();
          const upMs = new Date(doc.uploadedAt).getTime();
          if (upMs + skewMs < origMs) {
            alerts.push({
              id: makeAlertId('INCONSISTENT_TIMESTAMPS', doc.id),
              ruleId: 'INCONSISTENT_TIMESTAMPS',
              ruleSetVersion: ruleSet.ruleSetVersion,
              electionId,
              pollingUnitId: pu.id,
              wardId: pu.wardId,
              lgaId: pu.lgaId,
              affectedStage: doc.stage,
              earliestStage: doc.stage,
              category: 'Timestamp inconsistency',
              title: `${pu.name}: Document ${doc.documentCode} upload time precedes creation timestamp`,
              whatDetected: `Upload timestamp (${doc.uploadedAt}) precedes recorded creation date (${doc.originalCreatedAt}).`,
              whyFlagged: `Rule INCONSISTENT_TIMESTAMPS (v${ruleSet.ruleSetVersion}) allows max skew of ${ruleSet.maxTimestampSkewMinutes} minutes.`,
              comparedRecords: [
                {
                  label: `${STAGE_LABELS[doc.stage]} (${doc.documentCode})`,
                  stage: doc.stage,
                  documentId: doc.id,
                  documentCode: doc.documentCode,
                  pollingUnitId: pu.id,
                  value: doc.originalCreatedAt,
                },
              ],
              severity: 'Medium',
              confidenceLevel: 'High',
              confidenceScore: 0.9,
              requiredEvidence: 'Device EXIF metadata or server ingestion log confirming clock offset.',
              status: resolveAlertStatus(snapshot, pu.id, 'Flagged'),
              detectedAt: doc.uploadedAt,
            });
          }
        }
        if (
          puOrigin &&
          (doc.stage === 'ward' || doc.stage === 'lga' || doc.stage === 'state')
        ) {
          const stageTime = new Date(doc.originalCreatedAt || doc.capturedAt).getTime();
          if (stageTime + skewMs < puOrigin) {
            alerts.push({
              id: makeAlertId('INCONSISTENT_TIMESTAMPS', `${doc.id}-stage-order`),
              ruleId: 'INCONSISTENT_TIMESTAMPS',
              ruleSetVersion: ruleSet.ruleSetVersion,
              electionId,
              pollingUnitId: pu.id,
              wardId: pu.wardId,
              lgaId: pu.lgaId,
              affectedStage: doc.stage,
              earliestStage: doc.stage,
              category: 'Timestamp inconsistency',
              title: `${pu.name}: ${STAGE_LABELS[doc.stage]} timestamp precedes Polling Unit capture`,
              whatDetected: `${doc.documentCode} (${STAGE_LABELS[doc.stage]}) carries an earlier timestamp than the underlying polling unit sheet.`,
              whyFlagged: `Rule INCONSISTENT_TIMESTAMPS (v${ruleSet.ruleSetVersion}) flagged out-of-order stage chronology exceeding ${ruleSet.maxTimestampSkewMinutes}m.`,
              comparedRecords: [
                {
                  label: `${STAGE_LABELS[doc.stage]} (${doc.documentCode})`,
                  stage: doc.stage,
                  documentId: doc.id,
                  documentCode: doc.documentCode,
                  pollingUnitId: pu.id,
                  value: doc.originalCreatedAt || doc.capturedAt,
                },
              ],
              severity: 'Medium',
              confidenceLevel: 'Medium',
              confidenceScore: 0.82,
              requiredEvidence: 'Collation center attendance sheet confirming actual declaration hour.',
              status: resolveAlertStatus(snapshot, pu.id, 'Flagged'),
              detectedAt: doc.uploadedAt,
            });
          }
        }
      }
    }

    // 14. CONFLICTING_SOURCES (Official vs Observer vs Supporting for same stage & unit)
    if (!isRuleSuppressed(ruleSet, 'CONFLICTING_SOURCES', pu)) {
      for (const stage of ORDERED_STAGES) {
        const docsAtStage = puDocs.filter((d) => d.stage === stage);
        const sourceTypes = new Set(docsAtStage.map((d) => d.sourceClassification));
        if (sourceTypes.size < 2) continue;

        const claimsAtStage = findUnitClaimsByStage(activeClaims, pu.id, stage);
        for (const cand of snapshot.candidates) {
          const candClaimsByDoc = claimsAtStage.filter((c) => c.candidateId === cand.id);
          const bySource = new Map<string, { val: number; doc: ResultDocument; claim: ExtractedFigure }>();
          for (const clm of candClaimsByDoc) {
            const d = docById.get(clm.documentId);
            if (d) {
              bySource.set(d.sourceClassification, { val: clm.value, doc: d, claim: clm });
            }
          }
          const entries = Array.from(bySource.entries());
          if (entries.length >= 2) {
            const vals = entries.map(([, e]) => e.val);
            const minV = Math.min(...vals);
            const maxV = Math.max(...vals);
            if (maxV - minV > ruleSet.maxArithmeticTolerance) {
              alerts.push({
                id: makeAlertId('CONFLICTING_SOURCES', `${pu.id}-${stage}-${cand.id}`),
                ruleId: 'CONFLICTING_SOURCES',
                ruleSetVersion: ruleSet.ruleSetVersion,
                electionId,
                pollingUnitId: pu.id,
                wardId: pu.wardId,
                lgaId: pu.lgaId,
                affectedStage: stage,
                earliestStage: stage,
                category: 'Conflicting sources',
                title: `${pu.name}: Conflicting ${STAGE_LABELS[stage]} figures between source classes for ${cand.partyCode}`,
                whatDetected: entries
                  .map(([cls, e]) => `${cls} (${e.doc.documentCode}): ${e.val}`)
                  .join(' vs '),
                whyFlagged: `Rule CONFLICTING_SOURCES (v${ruleSet.ruleSetVersion}) detected variance ${maxV - minV} across independent source classifications.`,
                comparedRecords: entries.map(([cls, e]) => ({
                  label: `${cls} (${e.doc.documentCode})`,
                  stage,
                  documentId: e.doc.id,
                  documentCode: e.doc.documentCode,
                  claimId: e.claim.id,
                  pollingUnitId: pu.id,
                  value: e.val,
                })),
                severity: 'High',
                confidenceLevel: 'High',
                confidenceScore: 0.9,
                requiredEvidence: 'Independent third-source verification (certified duplicate or presiding officer sheet).',
                expectedValue: minV,
                observedValue: maxV,
                variance: maxV - minV,
                candidateId: cand.id,
                status: resolveAlertStatus(snapshot, pu.id, 'Flagged'),
                detectedAt: entries[0][1].doc.uploadedAt,
              });
            }
          }
        }
      }
    }
  }

  // 3. WARD_VS_SUM_OF_PU: Compare ward collation totals vs sum of underlying polling unit totals
  for (const ward of snapshot.wards) {
    const wardUnits = snapshot.pollingUnits.filter((u) => u.wardId === ward.id);
    if (wardUnits.length === 0) continue;

    let puSum = 0;
    let wardSum = 0;
    let anyWardCollation = false;

    for (const u of wardUnits) {
      const puTotal = findUnitClaimsByStage(activeClaims, u.id, 'polling_unit').find(
        (c) => c.field === 'total_votes_cast'
      );
      const wardTotal = findUnitClaimsByStage(activeClaims, u.id, 'ward').find(
        (c) => c.field === 'total_votes_cast'
      );
      if (puTotal) puSum += puTotal.value;
      if (wardTotal) {
        wardSum += wardTotal.value;
        anyWardCollation = true;
      } else if (puTotal && u.verificationStatus !== 'missing') {
        wardSum += puTotal.value;
      }
    }

    const sampleUnit = wardUnits[0];
    if (
      anyWardCollation &&
      !isRuleSuppressed(ruleSet, 'WARD_VS_SUM_OF_PU', sampleUnit) &&
      Math.abs(wardSum - puSum) > ruleSet.maxArithmeticTolerance
    ) {
      const diff = wardSum - puSum;
      alerts.push({
        id: makeAlertId('WARD_VS_SUM_OF_PU', ward.id),
        ruleId: 'WARD_VS_SUM_OF_PU',
        ruleSetVersion: ruleSet.ruleSetVersion,
        electionId,
        wardId: ward.id,
        lgaId: ward.lgaId,
        pollingUnitId: wardUnits.find((u) => u.scenarioTag === 'canonical_plus_100')?.id ?? sampleUnit.id,
        affectedStage: 'ward',
        earliestStage: 'ward',
        category: 'Aggregation mismatch',
        title: `${ward.name} Ward: Ward collation aggregate (${wardSum}) differs from sum of Polling Units (${puSum}) by ${diff > 0 ? `+${diff}` : diff}`,
        whatDetected: `Sum of underlying Polling Unit totals in ${ward.name} is ${puSum}, whereas Ward Collation records sum to ${wardSum}.`,
        whyFlagged: `Rule WARD_VS_SUM_OF_PU (v${ruleSet.ruleSetVersion}) flagged ward-level aggregation variance ${diff}.`,
        comparedRecords: [
          {
            label: `Sum of ${wardUnits.length} Polling Units (${ward.code})`,
            stage: 'polling_unit',
            value: puSum,
          },
          {
            label: `Ward Collation Aggregate (${ward.name})`,
            stage: 'ward',
            value: wardSum,
          },
        ],
        severity: 'High',
        confidenceLevel: 'High',
        confidenceScore: 0.97,
        requiredEvidence: 'Ward Collation summary sheet (Form EC8B) and unit-by-unit breakdown check.',
        expectedValue: puSum,
        observedValue: wardSum,
        variance: diff,
        status: resolveAlertStatus(
          snapshot,
          wardUnits.find((u) => u.scenarioTag === 'canonical_plus_100')?.id,
          'Unexplained'
        ),
        detectedAt: '2026-11-14T22:04:00Z',
      });
    }
  }

  // 4. LGA_VS_WARDS: Compare LGA-stage aggregate totals against sum of ward totals
  for (const lga of snapshot.lgas) {
    const lgaDocs = snapshot.documents.filter(
      (d) => d.lgaId === lga.id && d.stage === 'lga' && d.status !== 'duplicate'
    );
    if (lgaDocs.length === 0) continue;

    // If an LGA aggregate claim exists where pollingUnitId is a placeholder or full LGA sum, verify against ward sums
    const lgaTotalClaims = activeClaims.filter(
      (c) =>
        c.stage === 'lga' &&
        c.field === 'total_votes_cast' &&
        snapshot.pollingUnits.some((u) => u.id === c.pollingUnitId && u.lgaId === lga.id)
    );
    for (const lgaClaim of lgaTotalClaims) {
      const unit = snapshot.pollingUnits.find((u) => u.id === lgaClaim.pollingUnitId);
      if (!unit || isRuleSuppressed(ruleSet, 'LGA_VS_WARDS', unit)) continue;
      const wardClaim = findUnitClaimsByStage(activeClaims, unit.id, 'ward').find(
        (c) => c.field === 'total_votes_cast'
      );
      if (wardClaim && Math.abs(lgaClaim.value - wardClaim.value) > ruleSet.maxArithmeticTolerance) {
        const diff = lgaClaim.value - wardClaim.value;
        const lgaDoc = findDoc(snapshot.documents, lgaClaim.documentId);
        const wardDoc = findDoc(snapshot.documents, wardClaim.documentId);
        alerts.push({
          id: makeAlertId('LGA_VS_WARDS', `${lga.id}-${unit.id}`),
          ruleId: 'LGA_VS_WARDS',
          ruleSetVersion: ruleSet.ruleSetVersion,
          electionId,
          pollingUnitId: unit.id,
          wardId: unit.wardId,
          lgaId: lga.id,
          affectedStage: 'lga',
          earliestStage: 'lga',
          category: 'Aggregation mismatch',
          title: `${lga.name} LGA: LGA figure (${lgaClaim.value}) differs from Ward collation (${wardClaim.value})`,
          whatDetected: `LGA collation sheet records ${lgaClaim.value} for ${unit.name} while Ward collation records ${wardClaim.value}.`,
          whyFlagged: `Rule LGA_VS_WARDS (v${ruleSet.ruleSetVersion}) detected ward-to-LGA variance ${diff}.`,
          comparedRecords: [
            {
              label: `Ward Collation (${wardDoc?.documentCode ?? wardClaim.documentId})`,
              stage: 'ward',
              documentId: wardDoc?.id,
              documentCode: wardDoc?.documentCode,
              value: wardClaim.value,
            },
            {
              label: `LGA Collation (${lgaDoc?.documentCode ?? lgaClaim.documentId})`,
              stage: 'lga',
              documentId: lgaDoc?.id,
              documentCode: lgaDoc?.documentCode,
              value: lgaClaim.value,
            },
          ],
          severity: 'High',
          confidenceLevel: 'High',
          confidenceScore: 0.95,
          requiredEvidence: 'LGA Returning Officer collation ledger (Form EC8C).',
          expectedValue: wardClaim.value,
          observedValue: lgaClaim.value,
          variance: diff,
          status: resolveAlertStatus(snapshot, unit.id, 'Flagged'),
          detectedAt: lgaClaim.recordedAt,
        });
      }
    }
  }

  // 5. STATE_VS_LGAS
  if (!isRuleSuppressed(ruleSet, 'STATE_VS_LGAS')) {
    const stateTotalClaims = activeClaims.filter(
      (c) => c.stage === 'state' && c.field === 'total_votes_cast'
    );
    if (stateTotalClaims.length > 0) {
      const lgaSum = activeClaims
        .filter((c) => c.stage === 'lga' && c.field === 'total_votes_cast')
        .reduce((s, c) => s + c.value, 0);
      const stateSum = stateTotalClaims.reduce((s, c) => s + c.value, 0);
      if (lgaSum > 0 && Math.abs(stateSum - lgaSum) > ruleSet.maxArithmeticTolerance) {
        alerts.push({
          id: makeAlertId('STATE_VS_LGAS', electionId),
          ruleId: 'STATE_VS_LGAS',
          ruleSetVersion: ruleSet.ruleSetVersion,
          electionId,
          affectedStage: 'state',
          earliestStage: 'state',
          category: 'Aggregation mismatch',
          title: `State Collation aggregate (${stateSum}) differs from LGA collation sum (${lgaSum})`,
          whatDetected: `State collation records sum to ${stateSum} whereas underlying LGA collation totals sum to ${lgaSum}.`,
          whyFlagged: `Rule STATE_VS_LGAS (v${ruleSet.ruleSetVersion}) flagged state-vs-LGA aggregation variance.`,
          comparedRecords: [
            { label: 'LGA Collation Sum', stage: 'lga', value: lgaSum },
            { label: 'State Collation Total', stage: 'state', value: stateSum },
          ],
          severity: 'High',
          confidenceLevel: 'High',
          confidenceScore: 0.95,
          requiredEvidence: 'Certified Form EC8D State Collation sheet.',
          expectedValue: lgaSum,
          observedValue: stateSum,
          variance: stateSum - lgaSum,
          status: 'Flagged',
          detectedAt: stateTotalClaims[0].recordedAt,
        });
      }
    }
  }

  // 6. DECLARED_VS_SUPPORTING
  if (!isRuleSuppressed(ruleSet, 'DECLARED_VS_SUPPORTING')) {
    const declaredClaims = activeClaims.filter(
      (c) => c.stage === 'declaration' && c.candidateId
    );
    for (const dec of declaredClaims) {
      const stateCounterpart = activeClaims.find(
        (c) =>
          c.stage === 'state' &&
          c.candidateId === dec.candidateId &&
          c.pollingUnitId === dec.pollingUnitId
      );
      if (
        stateCounterpart &&
        Math.abs(dec.value - stateCounterpart.value) > ruleSet.maxArithmeticTolerance
      ) {
        const decDoc = findDoc(snapshot.documents, dec.documentId);
        const stDoc = findDoc(snapshot.documents, stateCounterpart.documentId);
        alerts.push({
          id: makeAlertId('DECLARED_VS_SUPPORTING', `${dec.id}`),
          ruleId: 'DECLARED_VS_SUPPORTING',
          ruleSetVersion: ruleSet.ruleSetVersion,
          electionId,
          pollingUnitId: dec.pollingUnitId,
          affectedStage: 'declaration',
          earliestStage: 'declaration',
          category: 'Conflicting sources',
          title: `Declared figure (${dec.value}) differs from State supporting record (${stateCounterpart.value}) for ${getCandidateName(snapshot.candidates, dec.candidateId)}`,
          whatDetected: `Official declaration states ${dec.value}, whereas State collation record states ${stateCounterpart.value}.`,
          whyFlagged: `Rule DECLARED_VS_SUPPORTING (v${ruleSet.ruleSetVersion}) detected declaration mismatch.`,
          comparedRecords: [
            {
              label: `State Collation (${stDoc?.documentCode ?? stateCounterpart.documentId})`,
              stage: 'state',
              documentId: stDoc?.id,
              documentCode: stDoc?.documentCode,
              value: stateCounterpart.value,
            },
            {
              label: `Official Declaration (${decDoc?.documentCode ?? dec.documentId})`,
              stage: 'declaration',
              documentId: decDoc?.id,
              documentCode: decDoc?.documentCode,
              value: dec.value,
            },
          ],
          severity: 'High',
          confidenceLevel: 'High',
          confidenceScore: 0.96,
          requiredEvidence: 'Signed final declaration transcript (Form EC8E) and collation addendum.',
          expectedValue: stateCounterpart.value,
          observedValue: dec.value,
          variance: dec.value - stateCounterpart.value,
          candidateId: dec.candidateId,
          status: resolveAlertStatus(snapshot, dec.pollingUnitId, 'Flagged'),
          detectedAt: dec.recordedAt,
        });
      }
    }
  }

  // 12. DUPLICATE_DOCUMENTS
  const byHash = new Map<string, ResultDocument[]>();
  for (const doc of snapshot.documents) {
    const key = doc.sha256Hash.toLowerCase();
    const list = byHash.get(key) ?? [];
    list.push(doc);
    byHash.set(key, list);
  }
  for (const [, docsWithHash] of byHash.entries()) {
    if (docsWithHash.length < 2) continue;
    const ordered = [...docsWithHash].sort(
      (a, b) => new Date(a.uploadedAt).getTime() - new Date(b.uploadedAt).getTime()
    );
    const primary = ordered[0];
    const dup = ordered[1];
    const pu = snapshot.pollingUnits.find((u) => u.id === dup.pollingUnitId);
    if (isRuleSuppressed(ruleSet, 'DUPLICATE_DOCUMENTS', pu)) continue;

    alerts.push({
      id: makeAlertId('DUPLICATE_DOCUMENTS', dup.id),
      ruleId: 'DUPLICATE_DOCUMENTS',
      ruleSetVersion: ruleSet.ruleSetVersion,
      electionId,
      pollingUnitId: dup.pollingUnitId,
      wardId: dup.wardId,
      lgaId: dup.lgaId,
      affectedStage: dup.stage,
      earliestStage: dup.stage,
      category: 'Duplicate document',
      title: `${pu?.name ?? dup.locationLabel}: Duplicate SHA-256 file submission (${dup.documentCode})`,
      whatDetected: `Upload ${dup.documentCode} shares an identical SHA-256 byte digest (${dup.sha256Hash.slice(0, 12)}...) with earlier record ${primary.documentCode}.`,
      whyFlagged: `Rule DUPLICATE_DOCUMENTS (v${ruleSet.ruleSetVersion}) isolated duplicate byte ingestion without replacing original record ${primary.documentCode}.`,
      comparedRecords: ordered.map((d) => ({
        label: `${d.documentCode} (${d.collectorName})`,
        stage: d.stage,
        documentId: d.id,
        documentCode: d.documentCode,
        pollingUnitId: d.pollingUnitId,
        value: d.uploadedAt,
      })),
      severity: 'Low',
      confidenceLevel: 'High',
      confidenceScore: 1,
      requiredEvidence: 'Collector upload receipt confirming whether re-submission was accidental.',
      status: resolveAlertStatus(snapshot, dup.pollingUnitId, 'Explained'),
      detectedAt: dup.uploadedAt,
    });
  }

  return alerts;
}
