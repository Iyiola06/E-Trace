# E-TRACE: Electoral Traceability, Reconstruction and Accountability for Complete Elections

E-TRACE is an independent electoral verification and digital forensics platform built with Next.js (App Router), TypeScript, and Tailwind CSS.

> Core promise: Every election result has a traceable history, every documented alteration requires an explanation, and every finding requires verifiable evidence. E-TRACE is **not** an official election-result declaration authority and never presents anomalies as proof of fraud.

## 1. Key Modules

- **Forensic Overview (`/overview`)**: Distinguishes uploaded/processed records from independently verified tallies, charts verification progress and discrepancy types with Recharts, maps 40 polling units across LGAs in an interactive coverage heatmap, and tracks E-TRACE Academy completion.
- **Evidence Vault (`/evidence-vault`)**: Computes client-side SHA-256 digests via Web Crypto API before registration, detects duplicates by hash, preserves immutable version chains (originals are never overwritten), stores binary blobs in IndexedDB, and provides deep inspection with zoom/pan/rotate and live fingerprint re-verification.
- **AI-Assisted Document Recognition (`/evidence-vault/[id]/review`, `/verification-queue`)**: Server-side Gemini Vision extraction (`/api/extract-figures`) validated with Zod (plus clearly labelled simulated extraction fallback when no API key is configured), interactive confidence-colored bounding boxes, mandatory double-entry human confirmation, and append-only superseding corrections.
- **Result History Reconstruction Engine (`/result-history`, `/result-history/[pollingUnitId]`)**: Chronological stage-by-stage timeline (Polling Unit sheet, Electronic upload, Ward collation, LGA collation, State collation, Declaration), variance comparison matrix highlighting earliest discrepancy stages, interactive evidence relationship graph, and documentary custody notes.
- **Discrepancies & Ruleset Engine (`/discrepancies`)**: Deterministic cross-stage and arithmetic verification rules (`R-01` through `R-08`), configurable thresholds per election, and LGA/Ward status grid.
- **Investigations (`/investigations`)**: Case lifecycle (`Open`, `In review`, `Awaiting evidence`, `Explained`, `Unexplained`, `Closed`), analyst assignment, neutral-language notes, vault attachments, unresolved questions checklist, activity log, and Independent Auditor sign-off.
- **Verification Reports (`/reports`, `/reports/[reportId]`)**: Reproducible Paper-theme forensic briefs for polling units or investigations, including SHA-256 evidence fingerprints, stage comparisons, verification metadata footers (`reportHash`, `generatedAt`, `ruleSetVersion`, `claimIds`), PDF print export, and CSV export.
- **Notifications Centre**: Top-bar alert centre triggered automatically on evidence registration, extraction review completion, discrepancy detection, investigation assignment, and report generation.
- **E-TRACE Academy (`/academy`, `/academy/glossary`)**: Role-based learning paths, interactive try-it steps, quizzes, Practice Sandbox mode, guided tours, and plain-English glossary.
- **Governance & Ethics (`/governance`)**: Methodology statement, formal definitions of Verified / Disputed / Unexplained, Nigeria Data Protection Act 2023 (NDPA 2023) safeguards, independence notice, and right-of-reply process.

## 2. Architecture & Data Integrity

- **Append-Only Claims Model**: Confirmed figures create immutable `FigureClaim` entries linked to `documentId` and optional bounding boxes. Subsequent edits create a new claim with `supersedesClaimId` rather than mutating history.
- **Hash-Chained Audit Log (`/audit-log`)**: Every upload, status update, extraction review, ruleset change, investigation action, and report export appends a SHA-256 chained `AuditLog` entry linking `previousHash` to `entryHash`.
- **Repository Abstraction**: `IETraceRepository` in `lib/data/repository.ts` runs against browser `localStorage` and IndexedDB (`lib/data/blobStore.ts`) in the MVP demo, structured for direct migration to PostgreSQL / Drizzle and immutable object storage.

## 3. Setup & Commands

```bash
npm install
npm run dev       # Starts Next.js development server on port 3000
npm run build     # Production build
npm run lint      # ESLint validation
```

### Environment Variables

See `.env.example`:

- `GEMINI_API_KEY`: Optional server-side key for Gemini Vision figure extraction in `app/api/extract-figures/route.ts`. Never prefixed with `NEXT_PUBLIC_`. When absent, extraction cleanly falls back to simulated extraction mode.
- `APP_URL`: Runtime deployment URL.

## 4. Folder Structure

```text
app/
  api/extract-figures/route.ts   # Server-side Gemini Vision extraction + Zod validation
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
