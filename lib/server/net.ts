/**
 * Best-effort client IP for rate limiting.
 * Prefers headers that the hosting platform sets itself and a client cannot forge
 * (Vercel: x-vercel-forwarded-for, x-real-ip). Falls back to the LAST x-forwarded-for hop,
 * which is the one appended by our own trusted proxy; the first hop is client-controlled.
 */
export function clientIp(headers: Headers): string {
  const platform = headers.get('x-vercel-forwarded-for') ?? headers.get('x-real-ip');
  if (platform) return platform.split(',')[0].trim();
  const xff = headers.get('x-forwarded-for');
  if (xff) {
    const hops = xff.split(',').map((h) => h.trim()).filter(Boolean);
    if (hops.length) return hops[hops.length - 1];
  }
  return 'local';
}
