import { BoundingBox, GeminiDocumentExtraction } from './extractionSchema';
import { VAULT_SEED_TEMPLATES } from './seed';
import {
  ClaimField,
  ETraceSnapshot,
  ResultDocument,
  Role,
} from './types';

export type ExtractionFieldStatus =
  | 'Extracted'
  | 'Needs review'
  | 'Confirmed'
  | 'Rejected';

export interface ReviewerConfirmation {
  reviewerName: string;
  reviewerRole: Role;
  value: string | number | null;
  decidedAt: string;
  action: 'confirm' | 'edit' | 'accept_as_read' | 'reject';
  reason?: string;
}

export interface ReviewableExtractedField {
  id: string;
  fieldKey: string;
  label: string;
  group: 'metadata' | 'accreditation' | 'candidate' | 'totals';
  valueType: 'text' | 'number';
  partyCode?: string;
  candidateId?: string;
  claimField?: ClaimField;
  aiProposedValue: string | number | null;
  currentValue: string | number | null;
  confidence: number;
  boundingBox: BoundingBox;
  status: ExtractionFieldStatus;
  requiresHumanResolution: boolean;
  acceptAsReadReason?: string;
  reviewer1?: ReviewerConfirmation;
  reviewer2?: ReviewerConfirmation;
  reviewer3?: ReviewerConfirmation;
  needsThirdReviewer: boolean;
  committedClaimId?: string;
}

export type DocumentReviewQueueStage =
  | 'Pending extraction'
  | 'Extracted'
  | 'In review'
  | 'Awaiting second reviewer'
  | 'Confirmed';

export type ReviewPriority = 'Critical' | 'High' | 'Standard';

export interface DocumentReviewSession {
  documentId: string;
  /** 'gemini_vision' is the legacy name stored by older sessions; treat it as AI extraction. */
  extractionMode: 'ai_vision' | 'gemini_vision' | 'simulated_extraction';
  modelLabel: string;
  fallbackNotice?: string;
  extractedAt: string;
  assigneeName: string;
  priority: ReviewPriority;
  fields: ReviewableExtractedField[];
}

export function isAiExtraction(mode: DocumentReviewSession['extractionMode']): boolean {
  return mode === 'ai_vision' || mode === 'gemini_vision';
}

export function buildSimulatedExtractionForDocument(
  doc: ResultDocument,
  snapshot: ETraceSnapshot
): GeminiDocumentExtraction {
  const tpl = doc.seedTemplateKey
    ? VAULT_SEED_TEMPLATES[doc.seedTemplateKey]
    : undefined;

  if (tpl) {
    const validSum = tpl.rows.reduce((sum, r) => sum + r.votes, 0);
    const footerYNorm = (268 + tpl.rows.length * 38 + 22) / 680;
    const isGlareDoc = doc.id === 'doc-vault-101';
    const isArithmeticMismatch = doc.id === 'doc-vault-108';
    const isOverAccredited = doc.id === 'doc-vault-107';

    return {
      documentType: {
        value: tpl.formType,
        confidence: 0.96,
        boundingBox: { x: 0.055, y: 0.045, width: 0.56, height: 0.05 },
      },
      layoutSection: {
        value: tpl.stageLabel,
        confidence: 0.94,
        boundingBox: { x: 0.68, y: 0.08, width: 0.27, height: 0.04 },
      },
      pollingUnitName: {
        value: tpl.locationLabel,
        confidence: 0.92,
        boundingBox: { x: 0.055, y: 0.185, width: 0.61, height: 0.042 },
      },
      pollingUnitCode: {
        value: tpl.jurisdictionCode,
        confidence: 0.95,
        boundingBox: { x: 0.72, y: 0.185, width: 0.225, height: 0.042 },
      },
      accreditedVoters: {
        value: tpl.accreditedVoters,
        confidence: isOverAccredited ? 0.81 : 0.95,
        boundingBox: { x: 0.061, y: 0.262, width: 0.428, height: 0.065 },
      },
      candidates: tpl.rows.map((row, idx) => {
        const yNorm = (268 + idx * 38) / 680;
        const hNorm = 38 / 680;
        // Simulate glare on v1 Candidate A and occasional low-confidence row to demonstrate mandatory human review
        let conf = 0.95;
        let votesVal: number | null = row.votes;
        if (isGlareDoc && idx === 0) {
          conf = 0.72; // Amber: Needs review
          votesVal = 246; // Proposed slightly blurred transposition so analyst corrects to 264!
        } else if (doc.id === 'doc-vault-105' && idx === 0) {
          conf = 0.82; // Amber: Needs review on +100 Ward sheet
        } else if (doc.id === 'doc-vault-112' && idx === 1) {
          conf = 0.54; // Vermilion low confidence
          votesVal = null;
        }
        return {
          party: {
            value: row.partyCode,
            confidence: 0.96,
            boundingBox: { x: 0.061, y: yNorm, width: 0.12, height: hNorm },
          },
          candidateName: {
            value: row.candidateName,
            confidence: 0.93,
            boundingBox: { x: 0.185, y: yNorm, width: 0.54, height: hNorm },
          },
          votes: {
            value: votesVal,
            confidence: conf,
            boundingBox: { x: 0.75, y: yNorm, width: 0.189, height: hNorm },
          },
        };
      }),
      totalValidVotes: {
        value: isArithmeticMismatch ? null : validSum,
        confidence: isArithmeticMismatch ? 0.52 : 0.91,
        boundingBox: { x: 0.511, y: footerYNorm - 0.02, width: 0.428, height: 0.04 },
      },
      rejectedBallots: {
        value: tpl.rejectedVotes,
        confidence: 0.89,
        boundingBox: { x: 0.061, y: footerYNorm, width: 0.428, height: 0.068 },
      },
      statedTotalVotes: {
        value: tpl.statedTotal,
        confidence: isArithmeticMismatch ? 0.76 : 0.94,
        boundingBox: { x: 0.511, y: footerYNorm, width: 0.428, height: 0.068 },
      },
    };
  }

  // Generic fallback for newly uploaded user documents when API is unavailable
  const pu = doc.pollingUnitId
    ? snapshot.pollingUnits.find((u) => u.id === doc.pollingUnitId)
    : undefined;

  return {
    documentType: {
      value: doc.category,
      confidence: 0.88,
      boundingBox: { x: 0.06, y: 0.05, width: 0.55, height: 0.05 },
    },
    layoutSection: {
      value: doc.stage.replace('_', ' '),
      confidence: 0.86,
      boundingBox: { x: 0.65, y: 0.05, width: 0.28, height: 0.05 },
    },
    pollingUnitName: {
      value: pu?.name ?? doc.locationLabel,
      confidence: 0.89,
      boundingBox: { x: 0.06, y: 0.16, width: 0.55, height: 0.05 },
    },
    pollingUnitCode: {
      value: pu?.code ?? null,
      confidence: pu?.code ? 0.9 : 0.45,
      boundingBox: { x: 0.65, y: 0.16, width: 0.28, height: 0.05 },
    },
    accreditedVoters: {
      value: pu?.accreditedVoters ?? null,
      confidence: pu ? 0.83 : 0.42,
      boundingBox: { x: 0.06, y: 0.26, width: 0.42, height: 0.06 },
    },
    candidates: snapshot.candidates.map((cand, idx) => ({
      party: {
        value: cand.partyCode,
        confidence: 0.91,
        boundingBox: { x: 0.06, y: 0.36 + idx * 0.065, width: 0.12, height: 0.055 },
      },
      candidateName: {
        value: cand.fullName,
        confidence: 0.9,
        boundingBox: { x: 0.19, y: 0.36 + idx * 0.065, width: 0.52, height: 0.055 },
      },
      votes: {
        value: null,
        confidence: 0.48,
        boundingBox: { x: 0.74, y: 0.36 + idx * 0.065, width: 0.2, height: 0.055 },
      },
    })),
    totalValidVotes: {
      value: null,
      confidence: 0.44,
      boundingBox: { x: 0.51, y: 0.78, width: 0.42, height: 0.06 },
    },
    rejectedBallots: {
      value: null,
      confidence: 0.42,
      boundingBox: { x: 0.06, y: 0.84, width: 0.42, height: 0.06 },
    },
    statedTotalVotes: {
      value: null,
      confidence: 0.41,
      boundingBox: { x: 0.51, y: 0.84, width: 0.42, height: 0.06 },
    },
  };
}

export function flattenExtractionToReviewFields(
  extraction: GeminiDocumentExtraction,
  snapshot: ETraceSnapshot
): ReviewableExtractedField[] {
  const makeField = (params: {
    id: string;
    fieldKey: string;
    label: string;
    group: ReviewableExtractedField['group'];
    valueType: 'text' | 'number';
    raw: { value: string | number | null; confidence: number; boundingBox: BoundingBox };
    partyCode?: string;
    candidateId?: string;
    claimField?: ClaimField;
  }): ReviewableExtractedField => {
    const lowConf = params.raw.confidence < 0.85 || params.raw.value === null;
    return {
      id: params.id,
      fieldKey: params.fieldKey,
      label: params.label,
      group: params.group,
      valueType: params.valueType,
      partyCode: params.partyCode,
      candidateId: params.candidateId,
      claimField: params.claimField,
      aiProposedValue: params.raw.value,
      currentValue: params.raw.value,
      confidence: params.raw.confidence,
      boundingBox: params.raw.boundingBox,
      status: lowConf ? 'Needs review' : 'Extracted',
      requiresHumanResolution: lowConf,
      needsThirdReviewer: false,
    };
  };

  const fields: ReviewableExtractedField[] = [
    makeField({
      id: 'fld-doc-type',
      fieldKey: 'documentType',
      label: 'Document Type',
      group: 'metadata',
      valueType: 'text',
      raw: extraction.documentType,
    }),
    makeField({
      id: 'fld-layout-section',
      fieldKey: 'layoutSection',
      label: 'Layout Section',
      group: 'metadata',
      valueType: 'text',
      raw: extraction.layoutSection,
    }),
    makeField({
      id: 'fld-pu-name',
      fieldKey: 'pollingUnitName',
      label: 'Polling Unit / Location Name',
      group: 'metadata',
      valueType: 'text',
      raw: extraction.pollingUnitName,
    }),
    makeField({
      id: 'fld-pu-code',
      fieldKey: 'pollingUnitCode',
      label: 'Polling Unit / Jurisdiction Code',
      group: 'metadata',
      valueType: 'text',
      raw: extraction.pollingUnitCode,
    }),
    makeField({
      id: 'fld-accredited',
      fieldKey: 'accreditedVoters',
      label: 'Accredited Voters',
      group: 'accreditation',
      valueType: 'number',
      claimField: 'accredited_voters',
      raw: extraction.accreditedVoters,
    }),
  ];

  extraction.candidates.forEach((candRow, idx) => {
    const partyStr = candRow.party.value ?? `PTY-${idx + 1}`;
    const nameStr = candRow.candidateName.value ?? `Candidate ${idx + 1}`;
    const matchedCand = snapshot.candidates.find(
      (c) =>
        c.partyCode.toLowerCase() === partyStr.toLowerCase() ||
        nameStr.toLowerCase().includes(c.fullName.toLowerCase().split(' ').pop() || '')
    );

    fields.push(
      makeField({
        id: `fld-cand-votes-${idx}`,
        fieldKey: `candidate_${partyStr}_votes`,
        label: `${partyStr} · ${nameStr}`,
        group: 'candidate',
        valueType: 'number',
        partyCode: partyStr,
        candidateId: matchedCand?.id,
        raw: candRow.votes,
      })
    );
  });

  fields.push(
    makeField({
      id: 'fld-valid-votes',
      fieldKey: 'totalValidVotes',
      label: 'Total Valid Votes',
      group: 'totals',
      valueType: 'number',
      claimField: 'valid_votes',
      raw: extraction.totalValidVotes,
    }),
    makeField({
      id: 'fld-rejected-ballots',
      fieldKey: 'rejectedBallots',
      label: 'Rejected Ballots',
      group: 'totals',
      valueType: 'number',
      claimField: 'rejected_votes',
      raw: extraction.rejectedBallots,
    }),
    makeField({
      id: 'fld-stated-total',
      fieldKey: 'statedTotalVotes',
      label: 'Total Votes Cast (Stated)',
      group: 'totals',
      valueType: 'number',
      claimField: 'total_votes_cast',
      raw: extraction.statedTotalVotes,
    })
  );

  return fields;
}

export function computeQueueStage(
  session: DocumentReviewSession | undefined
): DocumentReviewQueueStage {
  if (!session || session.fields.length === 0) return 'Pending extraction';

  const activeFields = session.fields.filter((f) => f.status !== 'Rejected');
  if (activeFields.length === 0) return 'In review';

  const allConfirmed = activeFields.every((f) => f.status === 'Confirmed');
  if (allConfirmed) return 'Confirmed';

  const anyNeedsThird = activeFields.some((f) => f.needsThirdReviewer);
  if (anyNeedsThird) return 'In review';

  const anyHasR1Only = activeFields.some((f) => f.reviewer1 && !f.reviewer2);
  const allHaveAtLeastR1 = activeFields.every((f) => Boolean(f.reviewer1));
  if (allHaveAtLeastR1 && anyHasR1Only) return 'Awaiting second reviewer';

  if (activeFields.some((f) => Boolean(f.reviewer1) || f.status === 'Confirmed')) {
    return 'In review';
  }

  return 'Extracted';
}
