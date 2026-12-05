import { downloadEvidenceBlob } from './syncClient';

export interface ResultSheetTemplateInput {
  documentCode: string;
  formType: string;
  locationLabel: string;
  jurisdictionCode: string;
  stageLabel: string;
  sourceClassification: string;
  accreditedVoters: number;
  rows: Array<{ partyCode: string; candidateName: string; votes: number }>;
  rejectedVotes: number;
  statedTotal: number;
  version: number;
  noteLine?: string;
}

/**
 * Generates a deterministic, realistic placeholder result-sheet SVG image string.
 * Because the bytes are 100% deterministic, the SHA-256 digest computed during seed
 * matches the Blob stored in IndexedDB byte-for-byte during live browser re-verification.
 */
export function buildResultSheetSvgString(input: ResultSheetTemplateInput): string {
  const rowsMarkup = input.rows
    .map((r, idx) => {
      const y = 268 + idx * 38;
      return `
  <rect x="44" y="${y}" width="632" height="38" fill="${idx % 2 === 0 ? '#FFFFFF' : '#F8F6F0'}" stroke="#C7C1B2" stroke-width="1"/>
  <text x="58" y="${y + 24}" font-family="monospace" font-size="13" font-weight="600" fill="#14181D">${r.partyCode}</text>
  <text x="148" y="${y + 24}" font-family="sans-serif" font-size="13" fill="#14181D">${r.candidateName}</text>
  <text x="654" y="${y + 24}" font-family="monospace" font-size="15" font-weight="700" text-anchor="end" fill="#14181D">${r.votes}</text>`;
    })
    .join('');

  const footerY = 268 + input.rows.length * 38 + 22;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="720" height="680" viewBox="0 0 720 680">
  <rect width="720" height="680" fill="#F5F2EA"/>
  <rect x="24" y="24" width="672" height="632" fill="#FFFFFF" stroke="#B8B2A2" stroke-width="1.5"/>
  <rect x="24" y="24" width="672" height="68" fill="#10161D"/>
  <text x="44" y="54" font-family="serif" font-size="22" fill="#E8ECEF">${input.formType}</text>
  <text x="44" y="75" font-family="monospace" font-size="11" fill="#8A98A8">DEMO RESULT SHEET, NOT REAL ELECTION DATA | DOC ${input.documentCode} | v${input.version}</text>
  <text x="676" y="54" font-family="monospace" font-size="12" text-anchor="end" fill="#34D3A8">${input.sourceClassification.toUpperCase()}</text>
  <text x="676" y="75" font-family="monospace" font-size="11" text-anchor="end" fill="#8A98A8">${input.stageLabel}</text>

  <text x="44" y="124" font-family="sans-serif" font-size="11" fill="#5A6572">LOCATION / COLLATION CENTRE</text>
  <text x="44" y="146" font-family="sans-serif" font-size="16" font-weight="600" fill="#14181D">${input.locationLabel}</text>
  <text x="676" y="146" font-family="monospace" font-size="13" text-anchor="end" fill="#14181D">CODE: ${input.jurisdictionCode}</text>

  <line x1="44" y1="164" x2="676" y2="164" stroke="#D9D4C7" stroke-width="1"/>

  <rect x="44" y="178" width="308" height="44" fill="#F8F6F0" stroke="#D9D4C7"/>
  <text x="58" y="196" font-family="sans-serif" font-size="10" fill="#5A6572">ACCREDITED VOTERS</text>
  <text x="58" y="214" font-family="monospace" font-size="15" font-weight="700" fill="#14181D">${input.accreditedVoters}</text>

  <rect x="368" y="178" width="308" height="44" fill="#F8F6F0" stroke="#D9D4C7"/>
  <text x="382" y="196" font-family="sans-serif" font-size="10" fill="#5A6572">DOCUMENT VERSION</text>
  <text x="382" y="214" font-family="monospace" font-size="15" font-weight="700" fill="#14181D">Version ${input.version}</text>

  <rect x="44" y="238" width="632" height="30" fill="#161E27"/>
  <text x="58" y="257" font-family="sans-serif" font-size="11" font-weight="600" fill="#E8ECEF">PARTY</text>
  <text x="148" y="257" font-family="sans-serif" font-size="11" font-weight="600" fill="#E8ECEF">CANDIDATE</text>
  <text x="654" y="257" font-family="sans-serif" font-size="11" font-weight="600" text-anchor="end" fill="#E8ECEF">RECORDED VOTES</text>
  ${rowsMarkup}

  <rect x="44" y="${footerY}" width="308" height="46" fill="#F8F6F0" stroke="#C7C1B2"/>
  <text x="58" y="${footerY + 18}" font-family="sans-serif" font-size="10" fill="#5A6572">REJECTED BALLOTS</text>
  <text x="58" y="${footerY + 37}" font-family="monospace" font-size="16" font-weight="700" fill="#14181D">${input.rejectedVotes}</text>

  <rect x="368" y="${footerY}" width="308" height="46" fill="#EFECE2" stroke="#14181D" stroke-width="1.2"/>
  <text x="382" y="${footerY + 18}" font-family="sans-serif" font-size="10" fill="#5A6572">STATED TOTAL VOTES CAST</text>
  <text x="382" y="${footerY + 37}" font-family="monospace" font-size="16" font-weight="700" fill="#14181D">${input.statedTotal}</text>

  <text x="44" y="${footerY + 76}" font-family="sans-serif" font-size="11" fill="#5A6572">${input.noteLine ?? 'Presiding Officer / Observer Verification Copy: Demo Artifact'}</text>
  <rect x="44" y="${footerY + 92}" width="200" height="34" fill="none" stroke="#C7C1B2" stroke-dasharray="4 3"/>
  <text x="54" y="${footerY + 113}" font-family="monospace" font-size="10" fill="#8A98A8">DEMO STAMP: ${input.documentCode}</text>
</svg>`;
}

const DB_NAME = 'etrace_vault_blobs_v1';
const STORE_NAME = 'document_blobs';
const DB_VERSION = 1;

const memoryBlobFallback = new Map<string, Blob>();
let activeBlobNamespace: 'live' | 'practice' = 'live';

export function setBlobNamespace(ns: 'live' | 'practice'): void {
  activeBlobNamespace = ns;
}

function namespacedKey(documentId: string): string {
  return activeBlobNamespace === 'practice' ? `practice:${documentId}` : documentId;
}

function openBlobDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const request = window.indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function putVaultBlob(documentId: string, blob: Blob): Promise<void> {
  const key = namespacedKey(documentId);
  memoryBlobFallback.set(key, blob);
  const db = await openBlobDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(blob, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function deleteVaultBlob(documentId: string): Promise<void> {
  const key = namespacedKey(documentId);
  memoryBlobFallback.delete(key);
  const db = await openBlobDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function getVaultBlob(documentId: string, sha256?: string): Promise<Blob | null> {
  const local = await getLocalVaultBlob(documentId);
  if (local || !sha256 || activeBlobNamespace === 'practice') return local;
  // Not on this device: fetch the write-once copy from the server and cache it.
  const remote = await downloadEvidenceBlob(sha256);
  if (remote) await putVaultBlob(documentId, remote);
  return remote;
}

async function getLocalVaultBlob(documentId: string): Promise<Blob | null> {
  const key = namespacedKey(documentId);
  const db = await openBlobDb();
  if (db) {
    const idbResult = await new Promise<Blob | null>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).get(key);
        req.onsuccess = () => resolve((req.result as Blob | undefined) ?? null);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
    if (idbResult) return idbResult;
  }
  return memoryBlobFallback.get(key) ?? null;
}

export async function clearVaultBlobs(): Promise<void> {
  for (const k of Array.from(memoryBlobFallback.keys())) {
    if (!k.startsWith('practice:')) {
      memoryBlobFallback.delete(k);
    }
  }
  const db = await openBlobDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAllKeys();
      req.onsuccess = () => {
        const keys = (req.result as IDBValidKey[]) ?? [];
        for (const k of keys) {
          if (typeof k === 'string' && !k.startsWith('practice:')) {
            store.delete(k);
          }
        }
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function clearPracticeBlobs(): Promise<void> {
  for (const k of Array.from(memoryBlobFallback.keys())) {
    if (k.startsWith('practice:')) {
      memoryBlobFallback.delete(k);
    }
  }
  const db = await openBlobDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAllKeys();
      req.onsuccess = () => {
        const keys = (req.result as IDBValidKey[]) ?? [];
        for (const k of keys) {
          if (typeof k === 'string' && k.startsWith('practice:')) {
            store.delete(k);
          }
        }
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}
