/** One JSON object per line: easy to ship to any log platform. Never log passwords, tokens or file contents. */
type Level = 'info' | 'warn' | 'error';

export function log(level: Level, event: string, fields: Record<string, unknown> = {}): void {
  const line = JSON.stringify({ ts: new Date().toISOString(), level, event, ...fields });
  (level === 'error' ? console.error : level === 'warn' ? console.warn : console.log)(line);
}

export function errorFields(err: unknown): Record<string, unknown> {
  return err instanceof Error ? { message: err.message, name: err.name } : { message: String(err) };
}
