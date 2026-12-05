// End-to-end API smoke test. Usage: BASE=http://localhost:3000 node scripts/smoke.mjs
// Expects a FRESH database (first registered user becomes Super Administrator).
import { createHash, randomUUID } from 'node:crypto';

const BASE = process.env.BASE ?? 'http://localhost:3000';
let failures = 0;
const ok = (name, cond, extra = '') => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${cond ? '' : '  ' + extra}`);
  if (!cond) failures++;
};

class Client {
  cookie = '';
  async req(path, init = {}) {
    const res = await fetch(BASE + path, { ...init, headers: { ...(init.headers ?? {}), cookie: this.cookie }, redirect: 'manual' });
    const set = res.headers.get('set-cookie');
    if (set) this.cookie = set.split(';')[0];
    return res;
  }
  json(path, method, body) {
    return this.req(path, { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  }
}

const tag = randomUUID().slice(0, 8);
const admin = new Client();
const analyst = new Client();
const publicUser = new Client();
const anon = new Client();

// --- health
ok('health endpoint reports ok', (await anon.req('/api/health')).status === 200);

// --- auth
ok('anonymous ledger read is rejected', (await anon.req('/api/ledger')).status === 401);
ok('weak password rejected', (await anon.json('/api/auth/register', 'POST', { email: `x${tag}@t.com`, name: 'X', password: 'short' })).status === 400);
const r1 = await admin.json('/api/auth/register', 'POST', { email: `admin${tag}@t.com`, name: 'Admin', password: 'correct horse battery' });
const adminUser = (await r1.json()).user;
ok('first account becomes Super Administrator', adminUser?.role === 'Super Administrator', JSON.stringify(adminUser));
const r2 = await analyst.json('/api/auth/register', 'POST', { email: `ana${tag}@t.com`, name: 'Ana', password: 'correct horse battery' });
const anaUser = (await r2.json()).user;
ok('second account starts as Public User', anaUser?.role === 'Public User');
await publicUser.json('/api/auth/register', 'POST', { email: `pub${tag}@t.com`, name: 'Pub', password: 'correct horse battery' });
ok('duplicate email rejected', (await anon.json('/api/auth/register', 'POST', { email: `admin${tag}@t.com`, name: 'D', password: 'correct horse battery' })).status === 409);
ok('wrong password rejected', (await anon.json('/api/auth/login', 'POST', { email: `admin${tag}@t.com`, password: 'wrong wrong wrong' })).status === 401);
ok('forged cookie rejected', (await new Client().req('/api/ledger', { headers: { cookie: 'etrace_session=abc.9999999999.zzz' } })).status === 401);

ok('cross-site write is blocked', (await anon.req('/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json', origin: 'https://evil.example' }, body: JSON.stringify({ email: 'a@b.co', password: 'x' }) })).status === 403);
ok('common password rejected', (await anon.json('/api/auth/register', 'POST', { email: `c${tag}@t.com`, name: 'C', password: 'Password123' })).status === 400);

// --- role management
ok('non-admin cannot list users', (await analyst.req('/api/users')).status === 403);
ok('admin promotes analyst', (await admin.json('/api/users', 'PATCH', { id: anaUser.id, role: 'Verification Analyst' })).status === 200);
ok('admin cannot demote self', (await admin.json('/api/users', 'PATCH', { id: adminUser.id, role: 'Public User' })).status === 400);

// --- ledger
const g = await admin.req('/api/ledger');
const ledger = await g.json();
ok('ledger loads with demo data in dev', g.status === 200 && ledger.snapshot.pollingUnits.length > 0 && ledger.version >= 1);
const chain = ledger.snapshot.auditLogs;
ok('server returned audit chain', chain.length > 0);

// helper to append a valid audit entry
const { createHash: ch } = await import('node:crypto');
const sha = (t) => ch('sha256').update(t).digest('hex');
function appendAudit(logs, role, detail = 'smoke') {
  const last = [...logs].sort((a, b) => a.sequence - b.sequence).at(-1);
  const base = { id: `aud-${String(last.sequence + 1).padStart(3, '0')}`, timestamp: new Date().toISOString(), actorId: 'u', actorName: 'smoke', actorRole: role, action: 'SMOKE', targetType: 'system', targetId: 'smoke', detail, previousHash: last.entryHash };
  const entryHash = sha(JSON.stringify(base));
  return [{ ...base, sequence: last.sequence + 1, entryHash, integrityHash: entryHash }, ...logs];
}

// valid write by admin
const next = structuredClone(ledger.snapshot);
next.auditLogs = appendAudit(next.auditLogs, 'Super Administrator', 'valid append');
const put1 = await admin.json('/api/ledger', 'PUT', { baseVersion: ledger.version, snapshot: next });
ok('valid append accepted', put1.status === 200, await put1.clone().text());
const v2 = (await put1.json()).version;

// stale version
const stale = await admin.json('/api/ledger', 'PUT', { baseVersion: ledger.version, snapshot: next });
ok('stale baseVersion -> 409', stale.status === 409);

// tamper: rewrite history
const cur = (await (await admin.req('/api/ledger')).json());
const tampered = structuredClone(cur.snapshot);
tampered.auditLogs[tampered.auditLogs.length - 1].detail = 'rewritten';
const tp = await admin.json('/api/ledger', 'PUT', { baseVersion: cur.version, snapshot: tampered });
ok('altered history rejected', tp.status === 422, String(tp.status));

// removal
const removed = structuredClone(cur.snapshot);
removed.auditLogs = removed.auditLogs.slice(1);
ok('deleted audit entries rejected', (await admin.json('/api/ledger', 'PUT', { baseVersion: cur.version, snapshot: removed })).status === 422);

// role spoofing
const spoof = structuredClone(cur.snapshot);
spoof.auditLogs = appendAudit(spoof.auditLogs, 'Independent Auditor');
ok('audit entry with wrong role rejected', (await admin.json('/api/ledger', 'PUT', { baseVersion: cur.version, snapshot: spoof })).status === 403);

// public user cannot change data
const pubLedger = await (await publicUser.req('/api/ledger')).json();
const pubEdit = structuredClone(pubLedger.snapshot);
pubEdit.investigations = [];
pubEdit.auditLogs = appendAudit(pubEdit.auditLogs, 'Public User');
ok('Public User write rejected', (await publicUser.json('/api/ledger', 'PUT', { baseVersion: pubLedger.version, snapshot: pubEdit })).status === 403);

// analyst (promoted) may edit investigations but not users/other
const anaLedger = await (await analyst.req('/api/ledger')).json();
ok('promoted role is applied server-side', anaLedger.user.role === 'Verification Analyst');
const anaEdit = structuredClone(anaLedger.snapshot);
anaEdit.investigations = anaEdit.investigations.slice(0, 1);
anaEdit.auditLogs = appendAudit(anaEdit.auditLogs, 'Verification Analyst');
ok('analyst investigation edit accepted', (await analyst.json('/api/ledger', 'PUT', { baseVersion: anaLedger.version, snapshot: anaEdit })).status === 200);

// --- blobs
const bytes = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><rect width="1" height="1"/></svg>' + tag);
const hash = createHash('sha256').update(bytes).digest('hex');
const up = (c, h, body, type = 'image/svg+xml') => c.req(`/api/blobs/${h}`, { method: 'PUT', headers: { 'content-type': type }, body });
ok('public user cannot upload evidence', (await up(publicUser, hash, bytes)).status === 403);
ok('hash mismatch rejected', (await up(admin, 'a'.repeat(64), bytes)).status === 422);
ok('disallowed type rejected', (await up(admin, hash, bytes, 'text/html')).status === 415);
ok('valid upload stored', (await up(admin, hash, bytes)).status === 201);
ok('re-upload is idempotent', (await up(admin, hash, bytes)).status === 200);
const dl = await admin.req(`/api/blobs/${hash}`);
ok('download returns identical bytes', dl.status === 200 && Buffer.from(await dl.arrayBuffer()).equals(bytes));
ok('anonymous blob read rejected', (await anon.req(`/api/blobs/${hash}`)).status === 401);

// --- blob access levels
ok('unregistered blob hidden from non-uploaders', (await analyst.req(`/api/blobs/${hash}`)).status === 404);
const mkBlob = async (label) => {
  const b = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg"><title>${label}${tag}</title></svg>`);
  const h = createHash('sha256').update(b).digest('hex');
  await up(admin, h, b);
  return h;
};
const restrictedHash = await mkBlob('r');
const publicHash = await mkBlob('p');
const curL = await (await admin.req('/api/ledger')).json();
const withDocs = structuredClone(curL.snapshot);
withDocs.documents = [
  ...withDocs.documents,
  { ...withDocs.documents[0], id: `doc-smoke-r-${tag}`, sha256Hash: restrictedHash, accessLevel: 'Restricted' },
  { ...withDocs.documents[0], id: `doc-smoke-p-${tag}`, sha256Hash: publicHash, accessLevel: 'Public' },
];
withDocs.auditLogs = appendAudit(withDocs.auditLogs, 'Super Administrator');
ok('admin registers access-level documents', (await admin.json('/api/ledger', 'PUT', { baseVersion: curL.version, snapshot: withDocs })).status === 200);
ok('public user blocked from restricted blob', (await publicUser.req(`/api/blobs/${restrictedHash}`)).status === 404);
ok('public user can read public blob', (await publicUser.req(`/api/blobs/${publicHash}`)).status === 200);
ok('analyst can read restricted blob', (await analyst.req(`/api/blobs/${restrictedHash}`)).status === 200);

// --- public receipt + redaction
const code = `ETR-${restrictedHash.slice(0, 4).toUpperCase()}-${restrictedHash.slice(4, 8).toUpperCase()}`;
const rc = await anon.req(`/api/receipt?code=${code}`);
const rcBody = await rc.json();
ok('anonymous receipt lookup works', rc.status === 200 && rcBody.found === true && /^\d{4}-\d{2}-\d{2}$/.test(rcBody.receivedOn), JSON.stringify(rcBody));
ok('receipt reveals only date and stage', Object.keys(rcBody).sort().join() === 'found,receivedOn,stage', Object.keys(rcBody).join());
ok('unknown receipt is "not found"', (await (await anon.req('/api/receipt?code=ETR-0000-0000')).json()).found === false);
ok('malformed receipt rejected', (await anon.req('/api/receipt?code=nope')).status === 400);
ok('non-admin cannot redact', (await analyst.json(`/api/blobs/${publicHash}/redact`, 'POST', { reason: 'testing redaction' })).status === 403);
ok('redaction needs a reason', (await admin.json(`/api/blobs/${publicHash}/redact`, 'POST', { reason: 'x' })).status === 400);
ok('admin redacts a file', (await admin.json(`/api/blobs/${publicHash}/redact`, 'POST', { reason: 'photo shows a reporter face' })).status === 200);
ok('redacted file returns 410', (await admin.req(`/api/blobs/${publicHash}`)).status === 410);
ok('redacting twice is refused', (await admin.json(`/api/blobs/${publicHash}/redact`, 'POST', { reason: 'second attempt here' })).status === 404);

// --- extract endpoint hardening
ok('extract requires auth', (await anon.json('/api/extract', 'POST', { mimeType: 'image/png', base64Data: 'AAAA' })).status === 401);

// --- logout
await admin.json('/api/auth/logout', 'POST', {});
void v2;
console.log(failures ? `\n${failures} FAILED` : '\nAll smoke checks passed');
process.exit(failures ? 1 : 0);
