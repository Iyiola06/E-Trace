/** Reporter-safety helpers. Pure functions are unit-tested; the canvas step needs a browser. */

/** Public receipt code for a fingerprint: ETR-XXXX-XXXX (first 8 hex characters). Reveals nothing about the file. */
export function receiptCode(sha256Hex: string): string {
  const h = sha256Hex.slice(0, 8).toUpperCase();
  return `ETR-${h.slice(0, 4)}-${h.slice(4, 8)}`;
}

/** Returns the 8 hex-character prefix for a typed code, or null if malformed. */
export function parseReceiptCode(input: string): string | null {
  const m = input.trim().toUpperCase().match(/^(?:ETR-?)?([0-9A-F]{4})-?([0-9A-F]{4})$/);
  return m ? `${m[1]}${m[2]}`.toLowerCase() : null;
}

/** Stable per-election pseudonym so one observer is recognisable to reviewers without being named. */
export async function observerPseudonym(userId: string, electionId: string): Promise<string> {
  const data = new TextEncoder().encode(`etrace-observer:${userId}:${electionId}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  const hex = Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('');
  return `Observer-${hex.slice(0, 6).toUpperCase()}`;
}

const REENCODABLE = /^image\/(jpeg|png|webp)$/;

/**
 * Re-encodes a photo through a canvas, which drops EXIF/GPS/device metadata. The SHA-256 must be
 * computed on the RETURNED file. Non-images and unsupported types are returned unchanged.
 */
export async function stripImageMetadata(file: File): Promise<{ file: File; stripped: boolean }> {
  if (!REENCODABLE.test(file.type) || typeof document === 'undefined') return { file, stripped: false };
  try {
    const bitmap = await createImageBitmap(file);
    const canvas = document.createElement('canvas');
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return { file, stripped: false };
    ctx.drawImage(bitmap, 0, 0);
    bitmap.close?.();
    const type = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
    const blob: Blob | null = await new Promise((r) => canvas.toBlob(r, type, 0.92));
    if (!blob) return { file, stripped: false };
    return { file: new File([blob], file.name, { type, lastModified: Date.now() }), stripped: true };
  } catch {
    return { file, stripped: false };
  }
}
