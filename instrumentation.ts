import { log } from '@/lib/server/log';

/** Next.js hook: every unhandled server error becomes one structured log line (wire to Sentry/Datadog here if desired). */
export async function onRequestError(err: unknown, request: { path: string; method: string }) {
  log('error', 'request.unhandled', {
    path: request.path,
    method: request.method,
    message: err instanceof Error ? err.message : String(err),
  });
}
