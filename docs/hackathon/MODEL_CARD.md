# System Card: E-TRACE (evidence integrity and observer safety)

## Summary
E-TRACE is a web application that lets observers capture election evidence (offline-capable), fingerprints each file with SHA-256, keeps a hash-chained audit log, compares results across collation stages with deterministic rules, and routes every figure through two independent human reviewers. Version: prototype, December 2026. Tracks: 5 (primary) and 4 (security layer). Authors: <team>.

**Models used:** (1) deterministic rule engine (no machine learning); (2) optional Azure OpenAI vision model (default deployment `gpt-4.1-mini`, Microsoft Foundry; Google Gemini supported as an alternate) for *proposing* figures from document images, always confirmed by humans. Output is constrained by a strict JSON schema at the API level and re-validated with Zod. No model was trained.

## Intended use
Observers, analysts and auditors documenting a **simulated or authorised** election; citizens checking that a report arrived. **Out of scope:** declaring or certifying results, deciding eligibility, sanctioning people, profiling individuals, any partisan or persuasion use, operation on a live electoral system.

## Training and data
No training. Evaluation data: the #AI4Elections synthetic results (900 units) and labels, used for scoring only. Demo data: fictional candidates and results (see DATASHEET.md).

## Evaluation (deterministic checks on synthetic results)
Run: `npx tsx scripts/eval_synthetic.ts <path>/data/synthetic`

| Slice (injected anomaly) | n | Detected | Correct type | Notes |
|---|---|---|---|---|
| accredited_exceeds_registered | 16 | 16 | 16 | |
| sum_mismatch | 8 | 8 | 6 | 2 labelled as digit transposition (difference happened to be a multiple of 9) |
| duplicated_from_previous_unit | 5 | 5 | 5 | |
| suspicious_round_numbers | 12 | 12 | 12 | |
| digit_transposition | 1 | 1 | 1 | n=1: no statistical meaning |
| **All anomalies** | **42** | **42** | **40 (95.2%)** | |
| Clean units | 858 | 0 flagged | | Precision 1.00, recall 1.00 on detection |

Construction and leakage: rules were written from the dataset's published anomaly list and standard result arithmetic; labels were used only to score. Thresholds (≥4 round tallies, divisibility by 9) were fixed before scoring and not tuned afterwards. **Caveat:** in this dataset every anomaly breaks "ballots cast = accredited" and no clean row does, so perfect detection is a property of the simplistic data, not evidence of real-world performance. Type attribution is the more informative number. No confidence intervals: the sample is small and the data is synthetic.

## Error analysis
Both type errors are sum mismatches whose difference is a multiple of 9 (about 1 in 9 by chance). Real tampering that keeps all arithmetic consistent (for example, shifting votes between candidates while preserving the total) is **invisible** to these single-record rules; cross-stage comparison (polling unit vs ward collation) is the control for that and works only when both records exist. A false positive sends an honest unit to extra review; a false negative lets an inconsistency pass. The cost of the first falls on polling staff, of the second on voters.

## Fairness and bias
The rules are language-neutral. The capture interface is available in English, Hausa, Yoruba, Igbo and Pidgin; translations are unreviewed drafts; no audio or icon-only mode for low literacy yet. Disparity testing across languages and devices has not been done.

## Uncertainty and abstention
Rules are exact, not probabilistic. The AI extractor returns a confidence per field; below 0.5 it must return null; low-confidence fields are forced to human review.

## Human oversight
Two independent reviewers confirm every figure; investigations are signed off by an Independent Auditor; the audit log shows who did what; Super Administrator can redact files with a logged reason.

## Ethical and legal considerations
Nonpartisan by design; findings are "leads, not proof". NDPA 2023 compliance is **not** established. Misuse risk (publishing leads as accusations) is reduced by wording and access levels, not eliminated.

## Maintenance
Dependency scan in CI; smoke tests for security controls; contact: <team>.
