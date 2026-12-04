import type { ETraceSnapshot, Role } from './types';

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  role: Role;
}

export type FetchLedgerResult =
  | { status: 'ok'; version: number; snapshot: ETraceSnapshot; user: SessionUser }
  | { status: 'unauthenticated' }
  | { status: 'error'; message: string };

function timeoutSignal(ms: number): AbortSignal {
  const c = new AbortController();
  setTimeout(() => c.abort(), ms);
  return c.signal;
}

export async function fetchLedger(): Promise<FetchLedgerResult> {
  try {
    // Short timeout: on flaky networks we would rather fall back to the local copy than hang.
    const res = await fetch('/api/ledger', { cache: 'no-store', credentials: 'same-origin', signal: timeoutSignal(10000) });
    if (res.status === 401) return { status: 'unauthenticated' };
    if (!res.ok) return { status: 'error', message: `Server returned ${res.status}` };
    const data = await res.json();
    return { status: 'ok', version: data.version, snapshot: data.snapshot, user: data.user };
  } catch (e) {
    return { status: 'error', message: e instanceof Error ? e.message : 'Network error' };
  }
}

export type PushResult =
  | { ok: true; version: number }
  | { ok: false; status: number; error: string; currentVersion?: number };

export async function pushLedger(baseVersion: number, snapshot: ETraceSnapshot): Promise<PushResult> {
  try {
    const res = await fetch('/api/ledger', {
      method: 'PUT',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ baseVersion, snapshot }),
      signal: timeoutSignal(30000),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) return { ok: true, version: data.version };
    return { ok: false, status: res.status, error: data.error ?? 'Save failed', currentVersion: data.currentVersion };
  } catch (e) {
    return { ok: false, status: 0, error: e instanceof Error ? e.message : 'Network error' };
  }
}

/** Upload an evidence file; the server recomputes SHA-256 and stores it write-once. */
export async function uploadEvidenceBlob(
  sha256: string,
  blob: Blob
): Promise<{ ok: boolean; status: number; error?: string }> {
  try {
    const res = await fetch(`/api/blobs/${sha256}`, {
      method: 'PUT',
      credentials: 'same-origin',
      headers: { 'Content-Type': blob.type || 'application/octet-stream' },
      body: blob,
      signal: timeoutSignal(120000),
    });
    if (res.ok) return { ok: true, status: res.status };
    const data = await res.json().catch(() => ({}));
    return { ok: false, status: res.status, error: data.error ?? `Upload failed (${res.status})` };
  } catch (e) {
    return { ok: false, status: 0, error: e instanceof Error ? e.message : 'Network error' };
  }
}

export async function downloadEvidenceBlob(sha256: string): Promise<Blob | null> {
  try {
    const res = await fetch(`/api/blobs/${sha256}`, { credentials: 'same-origin' });
    return res.ok ? await res.blob() : null;
  } catch {
    return null;
  }
}

export async function signOut(): Promise<void> {
  await fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' }).catch(() => undefined);
}
