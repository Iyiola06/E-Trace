import { getVaultBlob } from './blobStore';
import {
  buildSimulatedExtractionForDocument,
  DocumentReviewSession,
  flattenExtractionToReviewFields,
  ReviewPriority,
} from './extraction';
import { GeminiDocumentExtractionSchema } from './extractionSchema';
import { ETraceSnapshot, ResultDocument } from './types';

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = reader.result;
      if (typeof result !== 'string') {
        reject(new Error('Could not read file payload as base64.'));
        return;
      }
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Failed reading document blob.'));
    reader.readAsDataURL(blob);
  });
}

async function rasterizeSvgBlobToPngBase64(svgBlob: Blob): Promise<string> {
  const svgUrl = URL.createObjectURL(svgBlob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Failed to render SVG sheet onto canvas.'));
      el.src = svgUrl;
    });

    const width = img.naturalWidth || 720;
    const height = img.naturalHeight || 680;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D context unavailable.');
    }
    ctx.fillStyle = '#F5F2EA';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    const pngDataUrl = canvas.toDataURL('image/png');
    const commaIdx = pngDataUrl.indexOf(',');
    return commaIdx >= 0 ? pngDataUrl.slice(commaIdx + 1) : pngDataUrl;
  } finally {
    URL.revokeObjectURL(svgUrl);
  }
}

function inferPriority(doc: ResultDocument): ReviewPriority {
  if (doc.status === 'critical') return 'Critical';
  if (doc.status === 'discrepancy' || doc.accessLevel === 'Confidential') return 'High';
  return 'Standard';
}

export async function runDocumentExtraction(params: {
  doc: ResultDocument;
  snapshot: ETraceSnapshot;
  assigneeName: string;
}): Promise<DocumentReviewSession> {
  const { doc, snapshot, assigneeName } = params;
  const nowIso = new Date().toISOString();
  const priority = inferPriority(doc);

  let fallbackNotice: string | undefined;

  try {
    const blob = await getVaultBlob(doc.id, doc.sha256Hash);
    if (!blob) {
      throw new Error('Document binary was not found in IndexedDB.');
    }

    let mimeType = blob.type || doc.mimeType;
    let base64Data: string;

    if (mimeType === 'image/svg+xml' || doc.fileName.toLowerCase().endsWith('.svg')) {
      base64Data = await rasterizeSvgBlobToPngBase64(blob);
      mimeType = 'image/png';
    } else {
      base64Data = await blobToBase64(blob);
    }

    const res = await fetch('/api/extract', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mimeType,
        base64Data,
        documentCode: doc.documentCode,
        locationLabel: doc.locationLabel,
      }),
    });

    const data = (await res.json().catch(() => ({}))) as {
      error?: string;
      model?: string;
      extraction?: unknown;
    };

    if (!res.ok) {
      throw new Error(data.error || `Extraction API returned HTTP ${res.status}.`);
    }

    const validated = GeminiDocumentExtractionSchema.safeParse(data.extraction);
    if (!validated.success) {
      throw new Error('Extraction response failed client schema validation.');
    }

    return {
      documentId: doc.id,
      extractionMode: 'gemini_vision',
      modelLabel: data.model || 'gemini-4-hydrogen',
      extractedAt: nowIso,
      assigneeName,
      priority,
      fields: flattenExtractionToReviewFields(validated.data, snapshot),
    };
  } catch (err) {
    fallbackNotice =
      err instanceof Error
        ? err.message
        : 'Gemini Vision API unavailable; using simulated extraction.';
  }

  const simulated = buildSimulatedExtractionForDocument(doc, snapshot);
  return {
    documentId: doc.id,
    extractionMode: 'simulated_extraction',
    modelLabel: 'Simulated extraction (Fallback)',
    fallbackNotice,
    extractedAt: nowIso,
    assigneeName,
    priority,
    fields: flattenExtractionToReviewFields(simulated, snapshot),
  };
}
