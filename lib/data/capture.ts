import type { ElectionStage, DocumentCategory, SourceClassification, AccessLevel } from './types';
import type { RegisterEvidenceInput } from './repository';

export function inferStageFromCategory(cat: DocumentCategory): ElectionStage {
  if (cat === 'Ward collation') return 'ward';
  if (cat === 'LGA collation') return 'lga';
  if (cat === 'State collation') return 'state';
  if (cat === 'Official declaration') return 'declaration';
  return 'polling_unit';
}

export interface CaptureLocation {
  label: string;
  pollingUnitId?: string;
  wardId?: string;
  lgaId?: string;
}

/** Pure builder so the capture page, the drawer and tests share one definition of a registration. */
export function buildCaptureInput(params: {
  electionId: string;
  location: CaptureLocation;
  category: DocumentCategory;
  file: File;
  sha256Hash: string;
  collectorName: string;
  organization: string;
  compressed: boolean;
  notes?: string;
  sourceClassification?: SourceClassification;
  accessLevel?: AccessLevel;
  duplicateOfDocumentId?: string;
}): RegisterEvidenceInput {
  const notes = [params.compressed ? 'Photo was compressed on the capture device before fingerprinting.' : '', params.notes ?? '']
    .filter(Boolean)
    .join(' ');
  return {
    electionId: params.electionId,
    stage: inferStageFromCategory(params.category),
    pollingUnitId: params.location.pollingUnitId,
    wardId: params.location.wardId,
    lgaId: params.location.lgaId,
    locationLabel: params.location.label,
    category: params.category,
    sourceClassification: params.sourceClassification ?? 'Observer submission',
    accessLevel: params.accessLevel ?? 'Restricted',
    sourceOrganization: params.organization,
    collectorName: params.collectorName,
    fileName: params.file.name,
    mimeType: params.file.type || 'application/octet-stream',
    fileSizeBytes: params.file.size,
    sha256Hash: params.sha256Hash,
    notes: notes || undefined,
    duplicateOfDocumentId: params.duplicateOfDocumentId,
    blob: params.file,
  };
}
