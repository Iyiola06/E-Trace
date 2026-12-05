# Problem Statement: E-TRACE

**Brief:** Track 5 (primary): 5A offline-first capture, 5C evidence hygiene, 5E feedback loop. Track 4 (security layer): 4D tamper-evident audit trail, 4E threat model with reference controls, 4B privacy-preserving reporting.

**User:** the election observer or party agent at a polling unit with weak or no mobile signal; behind them the analyst and auditor who must trust what arrives; and the citizen who wants to know their report was received.

**Pain:** photos of result sheets are sent over chat apps, losing metadata and proof of when they were taken, and nobody can show later that a file was not altered. Observers who report can be identified through names, accounts or photo metadata. Reporters never learn whether anything happened. Verifiers re-key figures alone and mistakes pass unnoticed.

**What E-TRACE does:**
1. Captures a photo **offline**, fingerprints it on the phone (SHA-256), queues it, and uploads when signal returns.
2. Protects the reporter: anonymous mode by default, location and device metadata stripped, public receipt code that reveals nothing.
3. Keeps a tamper-evident record: hash-chained audit log, write-once files, server-verified.
4. Flags inconsistencies between stages and within a record as **leads**, never as findings.
5. Requires two independent human confirmations for every figure and auditor sign-off for cases.

**What it does not do:** declare results, accuse individuals, decide eligibility, or touch any live system.
