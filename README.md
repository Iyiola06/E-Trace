# E-TRACE: Electoral Traceability, Reconstruction and Accountability for Complete Elections

E-TRACE is an independent electoral verification and digital forensics platform built with Next.js (App Router), TypeScript, and Tailwind CSS.

> Core promise: Every election result has a traceable history, every documented alteration requires an explanation, and every finding requires verifiable evidence. E-TRACE is **not** an official election-result declaration authority and never presents anomalies as proof of fraud.

## 1. Key Modules

- **Forensic Overview (`/overview`)**: Distinguishes uploaded/processed records from independently verified tallies, charts verification progress and discrepancy types with Recharts, maps 40 polling units across LGAs in an interactive coverage heatmap, and tracks E-TRACE Academy completion.
- **Evidence Vault (`/evidence-vault`)**: Computes client-side SHA-256 digests via Web Crypto API before registration, detects duplicates by hash, preserves immutable version chains (originals are never overwritten), stores binary blobs in IndexedDB, and provides deep inspection with zoom/pan/rotate and live fingerprint re-verification.
- **AI-Assisted Document Recognition (`/evidence-vault/[id]/review`, `/verification-queue`)**: Server-side AI vision extraction (`/api/extract`) on **Azure OpenAI** (strict JSON-schema output, `gpt-4.1-mini` by default; Gemini optional) validated with Zod (plus clearly labelled simulated extraction fallback when no API key is configured), interactive confidence-colored bounding boxes, mandatory double-entry human confirmation, and append-only superseding corrections.
- **Result History Reconstruction Engine (`/result-history`, `/result-history/[pollingUnitId]`)**: Chronological stage-by-stage timeline (Polling Unit sheet, Electronic upload, Ward collation, LGA collation, State collation, Declaration), variance comparison matrix highlighting earliest discrepancy stages, interactive evidence relationship graph, and documentary custody notes.
- **Discrepancies & Ruleset Engine (`/discrepancies`)**: Deterministic cross-stage and arithmetic verification rules (`R-01` through `R-08`), configurable thresholds per election, and LGA/Ward status grid.
- **Investigations (`/investigations`)**: Case lifecycle (`Open`, `In review`, `Awaiting evidence`, `Explained`, `Unexplained`, `Closed`), analyst assignment, neutral-language notes, vault attachments, unresolved questions checklist, activity log, and Independent Auditor sign-off.
- **Verification Reports (`/reports`, `/reports/[reportId]`)**: Reproducible Paper-theme forensic briefs for polling units or investigations, including SHA-256 evidence fingerprints, stage comparisons, verification metadata footers (`reportHash`, `generatedAt`, `ruleSetVersion`, `claimIds`), PDF print export, and CSV export.
- **Notifications Centre**: Top-bar alert centre triggered automatically on evidence registration, extraction review completion, discrepancy detection, investigation assignment, and report generation.
- **E-TRACE Academy (`/academy`, `/academy/glossary`)**: Role-based learning paths, interactive try-it steps, quizzes, Practice Sandbox mode, guided tours, and plain-English glossary.
- **Governance & Ethics (`/governance`)**: Methodology statement, formal definitions of Verified / Disputed / Unexplained, Nigeria Data Protection Act 2023 (NDPA 2023) safeguards, independence notice, and right-of-reply process.

## 2. Architecture & Data Integrity

- **Append-only claims model:** confirmed figures create immutable `FigureClaim` entries; corrections supersede, never overwrite.
- **Server of record (Postgres):** users, the ledger document, a hash-chained audit table and write-once evidence blobs live in Postgres (`lib/server/*`). Any Postgres works (Supabase, Neon, RDS, self-hosted); the schema is created automatically.
- **Database-level immutability:** triggers on `audit_chain` and `evidence_blobs` reject `UPDATE`/`DELETE`.
- **Every ledger write is guarded server-side** (`lib/server/ledgerGuard.ts`): the SHA-256 audit chain is re-verified, stored history must be an untouched prefix (no edits, removals or forged rewrites), new entries must carry the caller's *real* role, and the role must be permitted to change each collection. Stale writes get `409`.
- **Evidence integrity:** the server recomputes SHA-256 on upload and rejects mismatches; files are stored write-once by hash.
- **Auth:** email + password (scrypt), signed httpOnly session cookies, role read from the database on every request. The first account becomes Super Administrator; others start as Public User until promoted in Settings → Team.
- **Client:** the browser keeps a fast local copy of the ledger and syncs it to the server (`lib/data/syncClient.ts`). Practice mode never leaves the device.
- **Hardening:** CSP and security headers, login/registration rate limits, extraction endpoint requires a signed-in role, per-user rate limit, and size/type limits.

## 3. Setup & Commands

```bash
bun install
cp .env.example .env.local      # set DATABASE_URL and SESSION_SECRET
npm run dev                     # http://localhost:3000
npm run lint && npm run typecheck
npm test                        # rule engine + ledger guard unit tests
npm run build && npx next start # production build
npm run smoke                   # API end-to-end checks (needs a running server and a FRESH database)
```

### Environment Variables

See `.env.example`.

- `DATABASE_URL` (required in production) and `SESSION_SECRET` (required, 32+ chars). The app refuses to start in production without them.
- `ETRACE_DEMO_DATA`: seeds the demo Kano election on first start (default on in dev, off in production, so a real deployment starts blank).
- `AZURE_OPENAI_ENDPOINT`, `AZURE_OPENAI_API_KEY` (or `AZURE_OPENAI_USE_MANAGED_IDENTITY=true`), `AZURE_OPENAI_DEPLOYMENT`: AI figure extraction on Azure OpenAI. `GEMINI_API_KEY` / `GEMINI_MODEL` remain as an optional alternate (`EXTRACTION_PROVIDER=gemini`). With no provider configured, extraction falls back to labelled simulated extraction.

### Production notes

- Run the app with a **restricted database role** (no superuser, cannot drop triggers or alter tables) so the immutability triggers cannot be bypassed from the app. Run migrations/bootstrap with a separate owner role if needed.
- Terminate TLS in front of the app; session cookies are `Secure` in production.
- Rate limits are per-instance; use a shared limiter (e.g. Redis) when running multiple instances.
- Back up Postgres; the audit chain is only as durable as its database.

## 4. Folder Structure

```text
app/
  api/extract/route.ts           # Server-side AI vision extraction (Azure OpenAI / Gemini) + Zod validation
  academy/                       # Academy Hub, lesson player, glossary
  audit-log/                     # Hash-chained audit log viewer & CSV export
  discrepancies/                 # Deterministic ruleset alerts & LGA/Ward grid
  elections/                     # Election metadata & threshold overview
  evidence-vault/                # Evidence Vault, artifact inspector, AI review workspace
  governance/                    # Methodology, NDPA 2023 notice, right-of-reply
  investigations/                # Case workflow & Independent Auditor sign-off
  overview/                      # KPI dashboard, Recharts analytics, coverage heatmap
  polling-units/                 # Searchable 40-unit registry
  reports/                       # Forensic brief generator, Paper print view & CSV export
  result-history/                # Stage timeline, variance matrix, relationship graph
  settings/                      # Theme, demo role, Practice mode, resets
  verification-queue/            # Double-entry review queue
components/etrace/               # Domain UI components, WorkspaceShell, Academy overlays
lib/auth/permissions.ts          # Central RBAC matrix & NDPA 2023 PII redaction helpers
lib/data/                        # Types, seeded demo dataset, Web Crypto helpers, repo
lib/verification/                # Deterministic verification rules & stage reconstruction
lib/academy/                     # Lessons, missions, glossary, guided tours
```

## 5. Role-Based Access Control (RBAC) & NDPA 2023

| Role | Evidence Vault | Extraction Review | Investigations | Auditor Sign-Off | Audit Log | PII Visibility |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Super Administrator | Read & Upload | Full | Full | Yes | Full | Full |
| Evidence Collector | Read & Upload | Blocked | Blocked | No | Blocked | Full |
| Verification Analyst | Read & Upload | Full | Full | No | Full | Full |
| Independent Auditor | Read-Only | Read-Only | Full | Yes | Full | Full |
| Public User | Public Access Only | Blocked | Blocked | No | Blocked | Redacted (NDPA 2023) |

- **Keyboard Shortcuts**: Press `/` to focus global search; press `g` then `o` (Overview), `v` (Vault), `d` (Discrepancies), `i` (Investigations), `r` (Reports), `a` (Academy), or `g` (Governance).

## 6. Deterministic Verification Rules Summary

1. `R-01` **Cross-Stage Candidate Variance**: Compares confirmed candidate figures across Polling Unit, Electronic Upload, Ward, LGA, State, and Declaration stages.
2. `R-02` **Total Valid Votes Arithmetic**: Checks whether candidate vote sums match confirmed `total_valid_votes` within election tolerance.
3. `R-03` **Ballot Accounting Consistency**: Compares `total_valid_votes + rejected_ballots` against `accredited_voters`.
4. `R-04` **Over-Accreditation Check**: Compares total votes cast against accredited voters and registered voters.
5. `R-05` **Missing Stage Documentation**: Flags polling units whose result history skips expected collation stages.
6. `R-06` **Source Conflict (Official vs Observer)**: Flags material variance between official records and observer copies at the same stage.
7. `R-07` **Chronological Timestamp Consistency**: Flags anomalous stage timestamps where collation precedes polling unit close.
8. `R-08` **Duplicate Hash Quarantine**: Detects identical SHA-256 uploads submitted across distinct slots or repeated registrations.

## 7. Production Roadmap

- Replace `localStorage` and IndexedDB adapters with PostgreSQL (Drizzle ORM) and WORM-compliant object storage (S3 / GCS Object Lock).
- Add OIDC / MFA identity federation and hardware-backed cryptographic signing keys for Independent Auditor sign-offs.
- Integrate scheduled synchronization connectors for official election commission portals and accredited civil society observer feeds.
- Commission an independent third-party security and NDPA 2023 compliance audit prior to general election deployment.


## Offline field capture (PWA)

`/capture` is a mobile-first screen for collectors with poor signal. It is installable (manifest + service worker, production builds only).

- **Capture offline:** the photo is compressed if large (>2.5 MB), SHA-256 fingerprinted on the device, and stored in an IndexedDB queue (`etrace-offline`).
- **Replay, not sync:** when the connection returns (or via *Retry*), each queued capture re-fetches the latest ledger, uploads the blob, skips duplicates (same hash + election + category), registers the evidence and pushes, retrying on version conflicts (409). Local edits are never overwritten by a stale snapshot.
- **Session:** the last signed-in user is remembered so the app can start with no network; the server still checks the session on every upload.
- **Service worker** (`public/sw.js`): caches static assets and visited pages; never caches `/api/*`.
- **Tests:** `npm test` (helpers) and a Playwright offline run (load `/capture`, go offline, capture, reconnect, verify ledger + blob).

## Operations

- **Health:** `GET /api/health` returns 200 when the database answers, 503 otherwise. Point your load balancer and uptime monitor at it.
- **Logs:** one JSON object per line on stdout (`ts`, `level`, `event`, …). Events include `auth.login`, `auth.login_failed`, `auth.rate_limited`, `ledger.write_rejected`, `request.unhandled`. No passwords, emails or file contents are logged. Ship stdout to any log platform; add an error tracker inside `instrumentation.ts`.
- **Rate limits** are stored in Postgres (`rate_limits` table), so they hold across multiple app instances.

## Restricted database role (production)

Run the schema once as the owner (`DATABASE_ADMIN_URL=... npm run db:migrate`), create an app role with only
`SELECT, INSERT, UPDATE` on `users, ledger, rate_limits, evidence_blobs` (UPDATE on `evidence_blobs` is only used by audited redaction, and a database trigger blocks any other change) and `SELECT, INSERT` on `audit_chain`,
point `DATABASE_URL` at it, and set `ETRACE_AUTO_SCHEMA=false`. The app role then cannot alter or delete audit
history even if the app were compromised. Verified with the full smoke suite.

## Microsoft Azure (hackathon deployment)

One line in Azure Cloud Shell hosts everything (see **[docs/AZURE_DEPLOYMENT.md](docs/AZURE_DEPLOYMENT.md)**):

```bash
curl -fsSL https://raw.githubusercontent.com/iyiola06/e-trace/claude/sweet-galileo-k98dz2/scripts/azure/cloudshell.sh | ADMIN_EMAIL="you@example.com" bash
```

Step by step: `scripts/azure/provision.sh` creates App Service + Azure Database for PostgreSQL in your resource group, `scripts/azure/deploy.sh` ships the app, and `npm run db:copy` moves existing data (for example from Supabase) with a verified, resumable copy.

## Supabase

1. Supabase → **SQL Editor** → paste all of `scripts/supabase.sql` → **Run** (creates the tables and locks them away from Supabase's public API).
2. Supabase → **Connect** → copy the **Transaction pooler** connection string (port 6543) as `DATABASE_URL`. Use the **Direct** string only for a server that stays running.
3. Set `PGSSL=true` and `ETRACE_AUTO_SCHEMA=false`, plus `SESSION_SECRET`.

## Reporter safety and privacy (hackathon Tracks 4 and 5)

- **Anonymous capture** (default on in `/capture`): reviewers see a per-election pseudonym (`Observer-XXXXXX`), never the reporter's name. The server still knows which account submitted, for accountability; only a database administrator can see that link.
- **Metadata removal:** photos are re-encoded on the phone so location, device and time metadata never reach the server. The fingerprint is taken on the cleaned file.
- **Citizen receipt:** every capture gets a code (`ETR-XXXX-XXXX`). `/receipt` is public and shows only the date received and a plain status.
- **Redaction:** a Super Administrator can permanently delete a file's bytes (for example a photo that exposes someone). The fingerprint, metadata and audit trail remain, and the redaction itself is logged. Database triggers block any other change to an evidence file.
- **Languages:** the capture and receipt screens are available in English, Hausa, Yoruba, Igbo and Nigerian Pidgin. The non-English text is a first draft and needs native-speaker review before field use.
- **First administrator:** set `ETRACE_ADMIN_EMAIL` so only that address can become the first Super Administrator.
