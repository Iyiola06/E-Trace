# Methodology and Evidence

## Approach
Secure-by-default web application (Next.js, Postgres). Integrity comes from SHA-256 fingerprints, a hash-chained audit log re-verified by the server on every write, write-once evidence storage enforced by database triggers, and roles enforced server-side. Offline capture uses a durable command queue replayed against the latest server state (not a snapshot sync), so evidence is never lost to conflicts.

## Data
Fictional demo data (DATASHEET.md) and the organisers' synthetic results for scoring.

## Evaluation methods and results
| Item | Method | Result |
|---|---|---|
| Anomaly checks | `scripts/eval_synthetic.ts` on 900 synthetic units | 42/42 detected, 0/858 false positives, 40/42 correct type (see MODEL_CARD.md for caveats) |
| Unit tests | `npm test` | 30 tests: rules, ledger guard, privacy helpers, receipts, translations, password policy |
| Security smoke tests | `npm run smoke` against a fresh database | 45 checks including auth, role limits, forged cookie, cross-site write, blob access levels, public receipts, redaction |
| Database tamper tests | Direct SQL against the audit and evidence tables | UPDATE/DELETE refused; unflagged redaction refused |
| Browser tests (Chromium, scripted) | Offline capture with the network disabled; anonymous capture of a JPEG carrying fake GPS metadata | Photo queued offline and uploaded on reconnect; stored file had no GPS/Exif bytes; ledger contained only the pseudonym; public receipt check worked in Pidgin |
| Dependency scan | `bun audit --prod` in CI | No critical; PostCSS advisories (build-time) listed in THREAT_MODEL.md |

## Not yet measured (honest gaps)
Time-to-file and completeness with real users; AI extraction accuracy; performance on low-end phones; translation quality; behaviour under heavy load.

## Failure cases
See MODEL_CARD.md (error analysis) and SAFETY_AND_LIMITATIONS.md (limitations).

## Reproduce
1. `npm install`; create a Postgres database; set `DATABASE_URL` and `SESSION_SECRET` (see README).
2. `npm run dev`, register (first account becomes administrator).
3. `npm test`; `npm run build && npx next start` then `npm run smoke` on an empty database.
4. `npx tsx scripts/eval_synthetic.ts <hackathon-repo>/data/synthetic`
