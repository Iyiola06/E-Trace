# Threat Model: E-TRACE (STRIDE)

Scope: the E-TRACE web application, its Postgres database, the offline capture client and the public receipt page, as a **simulated** electoral evidence platform. No live electoral system is touched.

## Assets
1. **Evidence files and their SHA-256 fingerprints** (integrity above all).
2. **The audit chain** (append-only, hash-linked).
3. **Reporter identity and location** (confidentiality; physical safety).
4. **Accounts, roles and sessions.**
5. **Availability during polling hours**, including with no mobile signal.

## Actors
Anonymous internet user; registered Public User; field Evidence Collector; analyst; auditor; Super Administrator; compromised app server; database operator; network attacker.

## Trust boundaries
Phone ⇄ Internet ⇄ App (Next.js) ⇄ Postgres. The browser is **untrusted**: every rule is re-checked on the server.

## STRIDE

| # | Threat | Where | Mitigation (and where it lives) | Residual risk |
|---|---|---|---|---|
| S1 | Stolen or forged session | Cookie | HMAC-signed, httpOnly, SameSite cookie; role re-read from the database on every request; deactivated users rejected (`lib/server/auth.ts`, `middleware.ts`) | Cookie is stateless: a stolen cookie works until expiry (12 h) or account deactivation |
| S2 | Password guessing | Login | scrypt hashing; per-IP+email limit (8/15 min) **and** per-account ceiling (30/h) in Postgres; weak/common password rejection (`passwordPolicy.ts`) | No MFA; no breached-password lookup |
| S3 | Rate-limit evasion by spoofing `X-Forwarded-For` | Rate limiter | `clientIp()` trusts platform headers first, then the *last* proxy hop (`lib/server/net.ts`, unit-tested) | Correct only if the deployment sits behind a proxy that appends the real client address |
| S4 | A stranger becomes the first administrator on a fresh deployment | Registration | `ETRACE_ADMIN_EMAIL` restricts who may become first admin | If unset, first registrant wins: register immediately after deploying |
| T1 | Edit or delete audit history | DB, API | Database triggers forbid UPDATE/DELETE on `audit_chain`; server re-verifies the full hash chain and append-only prefix on every write (`ledgerGuard.ts`) | A database **owner** can drop triggers. Run the app with the restricted role in the Setup Guide |
| T2 | Swap an evidence file after upload | DB, API | Write-once `evidence_blobs`; server recomputes SHA-256 and rejects mismatches; re-verify button | Same owner caveat as T1 |
| T3 | Client claims a higher role in its audit entries | Ledger PUT | Appended entries must carry the session's real role; per-collection role permissions (`COLLECTION_RULES`) | None known |
| T4 | Lost edits from concurrent writers | Sync | Optimistic `baseVersion`; 409 conflict adopts server state; evidence capture replays commands so it is never discarded | Non-evidence edits made during a conflict are discarded |
| T5 | Cross-site request forgery | State-changing APIs | SameSite cookies plus an Origin check on every non-GET API call (`middleware.ts`, smoke-tested) | Requests with no Origin header (non-browser) are allowed; they still need a valid cookie |
| R1 | Actor denies an action | Audit | Every action is an audit entry with role, time and hash link; deletion of a file is itself logged (`EVIDENCE_REDACTED`) | The audit shows the *role* and pseudonym, by design, not the person (see I1) |
| I1 | **Reporter re-identification** | Ledger, files | Anonymous mode (default): per-election pseudonym; ledger stores role-based actor ids, never user ids; photo metadata stripped on the phone; public receipt shows only date and status | The server still links account to submission (`recorded_by`), visible only to a database operator. Faces or landmarks inside a photo can identify someone. PDFs are not stripped |
| I2 | Read a file above your clearance | Blob API | Blob reads gated by the document's access level; unknown or forbidden files return 404 | Anyone cleared for a level sees everything at that level |
| I3 | Probe receipt codes | `/api/receipt` | 20 lookups/min/IP; ambiguous matches return "not found"; reveals only date and coarse status | 32-bit code space: a determined distributed attacker could confirm that *some* report exists, never what it says |
| I4 | Leak via logs | Logs | Structured logs omit passwords, emails and file contents | Pseudonymous user ids appear in some events |
| I5 | Data exposed through the hosting database's public API (Supabase) | Postgres | `scripts/supabase.sql` enables row-level security and revokes `anon`/`authenticated` | Must be run; otherwise tables are readable with the public key |
| D1 | Flood the API or uploads | All APIs | Size and MIME limits; per-user extraction limit; shared rate limits | A large distributed flood needs an upstream CDN/WAF |
| D2 | No signal at polling units | Capture | Installable PWA; photos fingerprinted on the phone and queued; replay with retries | Browser storage can be cleared by the user; queue is not encrypted at rest |
| D3 | Database outage | Platform | `/api/health` for monitoring; queued captures survive | Single database, no failover in this prototype |
| E1 | Privilege escalation | Roles | Roles assigned only by an administrator; self-registration is read-only; admin cannot demote themselves | Stolen administrator account = full control |
| E2 | Malicious document tries to steer the AI extractor (prompt injection) | `/api/extract` | Document declared untrusted in the system prompt; output constrained to a strict JSON schema enforced by Azure OpenAI structured outputs, then re-validated with Zod; AI values are proposals only, confirmed by two independent human reviewers | A crafted image could still produce a wrong proposal; the human step is the real control |
| E3 | Malicious upload | Blob API | Allowlist of MIME types; served with `nosniff` and a sandboxing CSP; never executed | SVG is allowed and served sandboxed |
| E4 | Vulnerable dependency | Supply chain | CI runs a production dependency audit and fails on *critical* | Known: PostCSS advisories (high) in build tooling bundled with Next.js; build-time only, no attacker CSS is processed |
| E5 | Cross-site scripting | UI | React escaping; CSP; `frame-ancestors 'none'` | CSP still permits `'unsafe-inline'` scripts because of Next.js; a nonce-based CSP is future work |

## Out of scope / not claimed
Penetration testing by a third party, formal verification, protection from a malicious database administrator, protection of the hosting platform, and denial-of-service by a large botnet.

## Responsible disclosure
Report vulnerabilities privately to the repository owner. No live or third-party system was scanned, probed or load-tested in this work; all abuse tests ran against a local copy.
