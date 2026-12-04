/** Photos from phones are often 4-8 MB. On weak networks we shrink big ones before fingerprinting. */
export const COMPRESS_THRESHOLD_BYTES = 2.5 * 1024 * 1024;
export const MAX_DIMENSION = 2400;

export function shouldCompress(file: { type: string; size: number }): boolean {
  return /^image\/(jpeg|png|webp)$/.test(file.type) && file.size > COMPRESS_THRESHOLD_BYTES;
}

export function targetSize(width: number, height: number, max = MAX_DIMENSION): { width: number; height: number } {
  const longest = Math.max(width, height);
  if (longest <= max) return { width, height };
  const scale = max / longest;
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

/**
 * Returns a smaller JPEG, or the original if compression is not possible or not smaller.
 * IMPORTANT: the SHA-256 must be computed on the returned file, so the stored bytes match their fingerprint.
 */
export async function compressImageIfLarge(file: File): Promise<{ file: File; compressed: boolean }> {
  if (!shouldCompress(file) || typeof createImageBitmap === 'undefined') return { file, compressed: false };
  try {
    const bitmap = await createImageBitmap(file);
    const { width, height } = targetSize(bitmap.width, bitmap.height);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return { file, compressed: false };
    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close?.();
    const blob: Blob | null = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', 0.82));
    if (!blob || blob.size >= file.size) return { file, compressed: false };
    const name = file.name.replace(/\.[^.]+$/, '') + '.jpg';
    return { file: new File([blob], name, { type: 'image/jpeg', lastModified: file.lastModified }), compressed: true };
  } catch {
    return { file, compressed: false };
  }
}
