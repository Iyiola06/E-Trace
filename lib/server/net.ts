/**
 * Best-effort client IP for rate limiting.
 * Prefers headers that the hosting platform sets itself and a client cannot forge
 * (Vercel: x-vercel-forwarded-for, x-real-ip; Azure App Service: x-client-ip). Falls back to the
 * LAST x-forwarded-for hop, which is the one appended by our own trusted proxy; the first hop is
 * client-controlled.
 *
 * Azure App Service appends the client as "ip:port" (e.g. "203.0.113.5:51234", "[2001:db8::1]:443").
 * The source port changes on every connection, so it is stripped; otherwise each login attempt
 * would get a fresh rate-limit bucket.
 */
export function clientIp(headers: Headers): string {
  const platform =
    headers.get('x-vercel-forwarded-for') ?? headers.get('x-real-ip') ?? headers.get('x-client-ip');
  if (platform) return stripPort(platform.split(',')[0].trim());
  const xff = headers.get('x-forwarded-for');
  if (xff) {
    const hops = xff.split(',').map((h) => h.trim()).filter(Boolean);
    if (hops.length) return stripPort(hops[hops.length - 1]);
  }
  return 'local';
}

/** Removes a trailing ":port" from an IPv4 or bracketed IPv6 address; bare IPv6 is left as is. */
export function stripPort(addr: string): string {
  const bracketed = addr.match(/^\[([^\]]+)\](?::\d+)?$/);
  if (bracketed) return bracketed[1];
  const v4 = addr.match(/^(\d{1,3}(?:\.\d{1,3}){3}):\d+$/);
  if (v4) return v4[1];
  return addr;
}
