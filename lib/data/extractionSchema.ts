import { z } from 'zod';

export const BoundingBoxSchema = z.object({
  x: z.number().min(0).max(1),
  y: z.number().min(0).max(1),
  width: z.number().min(0).max(1),
  height: z.number().min(0).max(1),
});

export const ExtractedTextFieldSchema = z.object({
  value: z.string().nullable(),
  confidence: z.number().min(0).max(1),
  boundingBox: BoundingBoxSchema,
});

export const ExtractedNumberFieldSchema = z.object({
  value: z.number().int().nonnegative().nullable(),
  confidence: z.number().min(0).max(1),
  boundingBox: BoundingBoxSchema,
});

export const ExtractedCandidateRowSchema = z.object({
  party: ExtractedTextFieldSchema,
  candidateName: ExtractedTextFieldSchema,
  votes: ExtractedNumberFieldSchema,
});

export const DocumentExtractionSchema = z.object({
  documentType: ExtractedTextFieldSchema,
  layoutSection: ExtractedTextFieldSchema,
  pollingUnitName: ExtractedTextFieldSchema,
  pollingUnitCode: ExtractedTextFieldSchema,
  accreditedVoters: ExtractedNumberFieldSchema,
  candidates: z.array(ExtractedCandidateRowSchema),
  totalValidVotes: ExtractedNumberFieldSchema,
  rejectedBallots: ExtractedNumberFieldSchema,
  statedTotalVotes: ExtractedNumberFieldSchema,
});

/** @deprecated Old name kept for existing imports; the schema is provider-neutral. */
export const GeminiDocumentExtractionSchema = DocumentExtractionSchema;

export type BoundingBox = z.infer<typeof BoundingBoxSchema>;
export type DocumentExtraction = z.infer<typeof DocumentExtractionSchema>;
/** @deprecated Use DocumentExtraction. */
export type GeminiDocumentExtraction = DocumentExtraction;
