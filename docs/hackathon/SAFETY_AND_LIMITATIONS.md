# Safety, Privacy and Limitations Statement: E-TRACE

## 1. Compliance with hackathon rules
- [x] No live/institutional system accessed or tested (all testing on local copies and the team's own deployment)
- [x] Only synthetic, public or authorised data (see DATASHEET.md)
- [x] Nonpartisan; no persuasion or microtargeting
- [x] Human oversight for consequential decisions: the tool flags leads and never declares results; every figure needs two independent human confirmations; findings are labelled "leads, not proof"

## 2. Risk register
| Risk | Who could be harmed | Likelihood | Impact | Mitigation | Residual |
|---|---|---|---|---|---|
| False positive (honest error flagged) | Polling staff, candidates | Medium | Reputational | Flags are leads; documented-correction workflow; neutral wording; auditor sign-off | Public misreading of a lead as an accusation |
| False negative (tampering missed) | Voters | Medium | High | Several independent rules; human review; hash chain | Rules only catch inconsistencies visible in the records |
| Bias against language/group | Non-English speakers, low-literacy users | High today | Medium | Capture and receipt in 5 languages | Translations are first drafts; no low-literacy audio; English elsewhere |
| Reporter re-identification | Observers, citizens | Medium | **Severe** | Anonymous default, metadata stripping, pseudonyms, coarse receipts, admin redaction | Server-side account link; faces in photos; PDFs not stripped |
| Misuse by bad actors | Everyone | Medium | High | Role-based access, access levels on files, audit trail | An administrator account compromise |
| Adversarial manipulation (forged sheets, injected text) | Process integrity | Medium | High | Fingerprints prove *what was submitted*, not that it is true; two-person confirmation | A forged sheet photographed honestly is still forged |
| Over-reliance on automation | Reviewers | Medium | High | AI output is a proposal, low confidence forces review, abstention on illegible fields | Reviewer fatigue |

## 3. Privacy and data protection
- **Personal data collected:** account email and display name (for sign-in); optionally the collector's name on evidence (default is a pseudonym). No national ID, no phone number, no precise GPS.
- **Minimisation:** photo metadata removed on the device; public pages show only date and status; polling-unit level location only.
- **Retention and deletion:** evidence is write-once by design for integrity. A Super Administrator can permanently delete a file's bytes (redaction); the fingerprint and a log entry remain.
- **Access:** role-based; files carry Public/Restricted/Confidential levels enforced by the server.
- **Legal basis and Nigerian law (NDPA 2023):** **not yet reviewed by a lawyer.** Consent flows, a privacy notice, a data protection impact assessment and registration obligations must be handled before any real data is collected.

## 4. Known limitations
- Prototype evaluated only on **synthetic** results and fictional demo data; no real election data was used.
- AI figure extraction (Azure OpenAI, or Gemini as an alternate) has **not** yet been measured for accuracy on real result sheets. The Azure integration is tested against the documented API contract (strict schema rules, request shape, every error path), not yet on a live sample set. It is optional and always human-confirmed.
- With the default `GlobalStandard` deployment, Azure may process document images in any Azure region. Use a `DataZoneStandard` or `Standard` deployment where data-residency rules require it. Azure OpenAI does not use customer data to train models.
- Synthetic-data detection scores are high because the dataset is simplistic (see METHODOLOGY_AND_EVIDENCE.md); they do not predict real-world performance.
- Hausa, Yoruba, Igbo and Pidgin strings are machine-assisted drafts, **not reviewed by native speakers**. The capture and receipt pages are fully translated; the rest of the app translates navigation, headings, labels, buttons and statuses (about 220 phrases). Long explanatory paragraphs, lesson content and reports remain in English.
- Tested in desktop Chromium; not yet tested on real low-end Android phones or poor networks.
- Photos can still identify people by their content; the app cannot blur faces.
- The offline queue lives in browser storage: clearing site data loses unsent photos; it is not encrypted at rest.
- Hosting limits: on serverless platforms a request body is capped at about 4.5 MB.
- Rate limits and security headers assume a correctly configured proxy.

## 5. Conditions for further testing
Independent security review and penetration test (authorised); lawyer review under NDPA 2023 and electoral law; native-speaker review of all translations; usability test with real observers on low-end phones (time-to-file, completeness, low-literacy); data protection impact assessment; partner sign-off; load test on the team's own infrastructure.

## 6. Statement
"This prototype is not approved for operational electoral deployment."
Signed: <team representative>, <date>
