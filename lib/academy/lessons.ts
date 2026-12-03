import { AcademyLesson, AcademyPath } from './types';

export const ACADEMY_LESSONS: AcademyLesson[] = [
  {
    id: 'what-etrace-is',
    pathId: 'start-here',
    title: 'What E-TRACE is and is not',
    summary:
      'Learn why E-TRACE exists, why every finding needs verifiable evidence, and why an anomaly is a lead rather than proof.',
    durationMinutes: 4,
    difficulty: 'Beginner',
    roles: [
      'Public User',
      'Evidence Collector',
      'Verification Analyst',
      'Independent Auditor',
      'Super Administrator',
    ],
    steps: [
      {
        id: 'wet-1',
        kind: 'concept',
        title: 'An independent verification desk, never a declaring body',
        body: 'E-TRACE helps observers, analysts, and citizens trace how election figures move from a polling unit sheet to the final declaration. It is NOT an official electoral commission and never declares winners. Think of it like a calm investigative ledger: every number must point back to a stored document, and every change must have a documented reason.',
        keyPoint:
          'Core promise: every election result has a traceable history, every documented alteration needs an explanation, and every finding needs verifiable evidence.',
        illustration: 'ethics',
      },
      {
        id: 'wet-2',
        kind: 'try_it',
        title: 'Try it yourself: Take the 2 minute app tour',
        prompt:
          'Before diving into documents, take a quick guided walk around the workspace so you know where the Evidence Vault, Result History, and Role Switcher live.',
        interactiveKind: 'route_launch',
        actionHref: '/overview',
        actionLabel: 'Open Overview Dashboard',
        tourId: 'tour-app-shell',
      },
      {
        id: 'wet-3',
        kind: 'quiz',
        title: 'Check your understanding',
        question:
          'Suppose E-TRACE flags a 100-vote difference between a Polling Unit sheet and a Ward Collation sheet. What does that finding mean?',
        options: [
          { id: 'a', text: 'It proves intentional election rigging occurred at the ward.' },
          {
            id: 'b',
            text: 'It is an investigative lead showing a documented difference that needs an explanation.',
          },
          { id: 'c', text: 'E-TRACE should automatically overwrite the Ward figure.' },
        ],
        correctOptionId: 'b',
        explanation:
          'Exactly right. A flagged variance could be a clerical transcription slip, a documented recount, or an unexplained alteration. E-TRACE never accuses anyone or overwrites records; it preserves both records and asks for supporting documentation.',
      },
      {
        id: 'wet-4',
        kind: 'quiz',
        title: 'Ethics in practice',
        question:
          'If no Form EC40G correction note is found for a discrepancy, what should an analyst write?',
        options: [
          { id: 'a', text: 'No documentation available, keep status as Unexplained.' },
          { id: 'b', text: 'Guess the most likely explanation based on nearby units.' },
          { id: 'c', text: 'Delete the alert so the report looks cleaner.' },
        ],
        correctOptionId: 'a',
        explanation:
          'Well done. Missing evidence is never invented. When supporting documentation is absent, E-TRACE explicitly shows "No documentation available".',
      },
    ],
  },
  {
    id: 'result-journey',
    pathId: 'start-here',
    title: 'Understanding the result journey',
    summary:
      'Follow how votes travel across six stages: Polling Unit, Electronic Upload, Ward, LGA, State, and Declaration.',
    durationMinutes: 5,
    difficulty: 'Beginner',
    roles: [
      'Public User',
      'Evidence Collector',
      'Verification Analyst',
      'Independent Auditor',
      'Super Administrator',
    ],
    steps: [
      {
        id: 'rj-1',
        kind: 'concept',
        title: 'Six checkpoints from ballot box to declaration',
        body: 'In a typical election, counts start at the Polling Unit (physical Form EC8A) and are uploaded electronically to a public portal. Those polling unit sheets are then grouped together at the Ward Collation centre (Form EC8B), summed again at the Local Government Area or LGA (Form EC8C), compiled at the State level (Form EC8D), and formally announced in the Official Declaration (Form EC8E).',
        keyPoint:
          'Because E-TRACE keeps every stage separate, you can compare any downstream number back to the original polling unit record.',
        illustration: 'journey',
      },
      {
        id: 'rj-2',
        kind: 'try_it',
        title: 'Try it yourself: Explore a live six-stage chain',
        prompt:
          'Step through the six stages below for Sabon Gari Market Square (PU KR/01/02/006) to spot exactly which transition introduces a figure change.',
        interactiveKind: 'timeline_delta',
        actionHref: '/result-history/pu-006',
        actionLabel: 'Inspect PU-006 in Result History',
      },
      {
        id: 'quiz-rj-1',
        kind: 'quiz',
        title: 'Check your understanding',
        question: 'Why does E-TRACE separate "Polling Unit sheet" from "Electronic upload"?',
        options: [
          {
            id: 'a',
            text: 'So analysts can check whether the transmitted portal image matches the physical sheet photographed at the polling unit.',
          },
          { id: 'b', text: 'Because electronic uploads always replace physical paper records.' },
          { id: 'c', text: 'To hide polling unit totals from public observers.' },
        ],
        correctOptionId: 'a',
        explanation:
          'Spot on. Comparing the physical sheet and the electronic upload separately helps pinpoint whether a difference happened during transmission or later during collation.',
      },
      {
        id: 'quiz-rj-2',
        kind: 'quiz',
        title: 'Check your understanding',
        question: 'At which stage are multiple polling unit sheets first combined into one table?',
        options: [
          { id: 'a', text: 'Electronic upload' },
          { id: 'b', text: 'Ward collation' },
          { id: 'c', text: 'Official declaration' },
        ],
        correctOptionId: 'b',
        explanation:
          'Correct. Ward Collation gathers all polling units in a ward onto Form EC8B, making it the first tier where polling unit sums can be checked against ward aggregates.',
      },
    ],
  },
  {
    id: 'staying-safe-ndpa',
    pathId: 'start-here',
    title: 'Staying safe and lawful (NDPA 2023)',
    summary:
      'Protect field collectors, handle personal data lawfully under the Nigeria Data Protection Act 2023, and honour the right of reply.',
    durationMinutes: 5,
    difficulty: 'Beginner',
    roles: [
      'Public User',
      'Evidence Collector',
      'Verification Analyst',
      'Independent Auditor',
      'Super Administrator',
    ],
    steps: [
      {
        id: 'ndpa-1',
        kind: 'concept',
        title: 'Data protection and collector safety',
        body: 'Under the Nigeria Data Protection Act (NDPA) 2023, personal information such as phone numbers, home addresses, and private witness identities must only be collected when necessary, kept accurate, and protected from public exposure. In E-TRACE, files containing sensitive witness details or collector contact notes are marked "Restricted" or "Confidential" so Public User sessions cannot view them.',
        keyPoint:
          'Never upload private ID cards, unredacted phone numbers, or personal witness statements as Public records.',
        illustration: 'ndpa',
      },
      {
        id: 'ndpa-2',
        kind: 'concept',
        title: 'Fairness and the right of reply',
        body: 'Electoral officials, polling staff, and party agents work under intense pressure. Before publishing any discrepancy summary, fair verification practice requires stating only verifiable observations, preserving exonerating context when present, and giving relevant institutions a clear right of reply to supply missing collation memos.',
        keyPoint:
          'Neutral reporting protects both the integrity of your findings and the safety of your verification team.',
        illustration: 'ethics',
      },
      {
        id: 'ndpa-3',
        kind: 'try_it',
        title: 'Try it yourself: Choose the lawful, neutral phrasing',
        prompt:
          'Compare two draft summaries of the same ward variance and select the wording that respects both NDPA privacy and fair evidentiary standards.',
        interactiveKind: 'neutral_wording',
      },
      {
        id: 'ndpa-4',
        kind: 'quiz',
        title: 'Check your understanding',
        question:
          'An observer submits an incident report that includes a witness phone number and home address. Which access level should you choose when registering it?',
        options: [
          { id: 'a', text: 'Public, so everyone can see the full file immediately.' },
          {
            id: 'b',
            text: 'Restricted or Confidential, so personal data is shielded from general public view.',
          },
          { id: 'c', text: 'Skip registration and paste the phone number into the public overview.' },
        ],
        correctOptionId: 'b',
        explanation:
          'Correct. Marking sensitive dossiers Restricted or Confidential enforces role-based access in the Evidence Vault while still preserving the SHA-256 chain of custody.',
      },
      {
        id: 'ndpa-5',
        kind: 'quiz',
        title: 'Check your understanding',
        question: 'Why does fair electoral verification include a right of reply?',
        options: [
          {
            id: 'a',
            text: 'Officials or collation centres may hold a valid correction sheet or explanation that has not yet been uploaded.',
          },
          { id: 'b', text: 'To delay publication indefinitely.' },
          { id: 'c', text: 'To allow officials to delete unfavourable audit logs.' },
        ],
        correctOptionId: 'a',
        explanation:
          'Right. Inviting documentary responses strengthens verification accuracy and ensures an unexplained lead is not misstated as proven misconduct.',
      },
    ],
  },
  {
    id: 'uploading-evidence',
    pathId: 'evidence-collector',
    title: 'Uploading evidence safely',
    summary:
      'Learn how SHA-256 fingerprints lock file integrity in your browser and why new uploads create Version N+1 instead of overwriting originals.',
    durationMinutes: 5,
    difficulty: 'Beginner',
    roles: ['Evidence Collector', 'Super Administrator', 'Verification Analyst'],
    badgeAwarded: 'first_upload',
    steps: [
      {
        id: 'up-1',
        kind: 'concept',
        title: 'Digital fingerprints and immutable versions',
        body: 'Before a file ever leaves your browser, E-TRACE computes its SHA-256 fingerprint using the Web Crypto API. That fingerprint proves the file has not changed since registration (though it does not prove the paper itself was genuine). If someone takes a clearer photo of the same result sheet later, E-TRACE never offers a "Replace" button: it keeps Version 1 untouched and attaches Version 2 in a visible version chain.',
        keyPoint:
          'Originals are never deleted or overwritten. Duplicate files with an identical SHA-256 hash are flagged and linked instead of silently duplicated.',
        illustration: 'sha256',
      },
      {
        id: 'up-2',
        kind: 'try_it',
        title: 'Try it yourself: Compute a live SHA-256 fingerprint',
        prompt:
          'Type any text or figure below and change even one digit to watch how the real SHA-256 fingerprint in your browser transforms completely.',
        interactiveKind: 'live_hash',
        actionHref: '/evidence-vault',
        actionLabel: 'Open Evidence Vault',
        tourId: 'tour-upload-evidence',
      },
      {
        id: 'up-3',
        kind: 'quiz',
        title: 'Check your understanding',
        question: 'What does a matching SHA-256 fingerprint prove?',
        options: [
          { id: 'a', text: 'The electoral commission officially certified the election winner.' },
          {
            id: 'b',
            text: 'The digital file has not changed by a single byte since it was registered.',
          },
          { id: 'c', text: 'The numbers written on the paper are arithmetically error-free.' },
        ],
        correctOptionId: 'b',
        explanation:
          'Spot on. A fingerprint proves digital integrity since registration, not authenticity of the original paper or arithmetic accuracy.',
      },
      {
        id: 'up-4',
        kind: 'quiz',
        title: 'Check your understanding',
        question:
          'You uploaded a slightly blurry Polling Unit sheet (Version 1), and an hour later you receive a sharper photograph. What happens when you register the sharper photo?',
        options: [
          { id: 'a', text: 'Version 1 is permanently deleted and replaced.' },
          {
            id: 'b',
            text: 'E-TRACE registers it as Version 2 linked to Version 1 in a visible version chain.',
          },
          { id: 'c', text: 'The upload is rejected because only one file per polling unit is allowed.' },
        ],
        correctOptionId: 'b',
        explanation:
          'Exactly right. Never replacing originals guarantees nobody can hide earlier evidence.',
      },
    ],
  },
  {
    id: 'reading-and-reviewing-ai',
    pathId: 'verification-analyst',
    title: 'Reading a result sheet and reviewing AI extraction',
    summary:
      'Practice spotting low-confidence fields, reading bounding boxes, and completing double-entry confirmation without trusting AI blindly.',
    durationMinutes: 6,
    difficulty: 'Intermediate',
    roles: ['Verification Analyst', 'Independent Auditor', 'Super Administrator'],
    badgeAwarded: 'careful_reviewer',
    steps: [
      {
        id: 'rev-s1',
        kind: 'concept',
        title: 'AI proposes, humans confirm',
        body: 'Reading hundreds of handwritten EC8A sheets manually takes hours. E-TRACE can ask an AI reader to propose candidate figures along with bounding boxes and confidence scores (0% to 100%). However, AI is never trusted on its own: any field below 85% confidence is automatically flagged "Needs review", and no figure becomes an official claim until two different human reviewers independently agree.',
        keyPoint:
          'Never accept an uncertain figure blindly. If Reviewers 1 and 2 disagree, a third independent reviewer adjudicates with a written reason.',
        illustration: 'review',
      },
      {
        id: 'rev-s2',
        kind: 'try_it',
        title: 'Try it yourself: Triage a low-confidence field',
        prompt:
          'Inspect this simulated extraction row where handwriting blur caused a 68% confidence score, then choose the right analyst action.',
        interactiveKind: 'confidence_triage',
        actionHref: '/evidence-vault/doc-vault-108/review',
        actionLabel: 'Open Review Workspace',
        tourId: 'tour-review-extraction',
      },
      {
        id: 'rev-s3',
        kind: 'quiz',
        title: 'Check your understanding',
        question:
          'An extracted figure has a confidence score of 0.72 (72%). Why is the quick "Confirm" button blocked?',
        options: [
          {
            id: 'a',
            text: 'Fields under 0.85 confidence require a human edit or an explicit "Accept as read" reason so uncertain readings are never rubber-stamped.',
          },
          { id: 'b', text: 'Because only Super Administrators are allowed to review numbers under 0.85.' },
          { id: 'c', text: 'Because the document needs to be deleted and re-uploaded.' },
        ],
        correctOptionId: 'a',
        explanation:
          'Yes! Forcing an edit or written reason under 0.85 prevents tired reviewers from accidentally confirming smudged digits.',
      },
      {
        id: 'rev-s4',
        kind: 'quiz',
        title: 'Check your understanding',
        question: 'When does a reviewed figure become an append-only confirmed claim?',
        options: [
          { id: 'a', text: 'Immediately after the AI reader finishes scanning.' },
          {
            id: 'b',
            text: 'Only when two different reviewers independently confirm the same value (or a third reviewer adjudicates a disagreement).',
          },
          { id: 'c', text: 'After a single reviewer clicks Save once.' },
        ],
        correctOptionId: 'b',
        explanation:
          'Correct. Double-entry verification dramatically cuts human transcription errors before figures enter the verification engine.',
      },
    ],
  },
  {
    id: 'reading-result-history',
    pathId: 'verification-analyst',
    title: 'Reading a Result History timeline',
    summary:
      'Walk through the seeded +100 case on PU KR/01/02/006, locate the earliest discrepant record, and interpret "Unexplained difference" fairly.',
    durationMinutes: 5,
    difficulty: 'Intermediate',
    roles: [
      'Verification Analyst',
      'Independent Auditor',
      'Public User',
      'Super Administrator',
    ],
    badgeAwarded: 'timeline_reader',
    steps: [
      {
        id: 'rh-1',
        kind: 'concept',
        title: 'Tracing the +100 Sabon Gari case stage by stage',
        body: 'In Polling Unit KR/01/02/006 (Sabon Gari Market Square), the verified Polling Unit sheet records Candidate A with 320 votes and Candidate B with 180 votes. The Electronic Upload also records 320 and 180. Yet at Ward Collation, Candidate A suddenly appears as 420 (+100) while Candidate B stays 180, and LGA Collation carries 420 forward.',
        keyPoint:
          'Ward Collation is the "Earliest available record containing the discrepancy" because that is the first stage where 320 changes to 420.',
        illustration: 'timeline',
      },
      {
        id: 'rh-2',
        kind: 'concept',
        title: 'What "Unexplained difference" means and does not mean',
        body: 'Calling this +100 change an "Unexplained difference" means two concrete facts: first, the numbers differ between verified records; second, the Corrections and Explanations panel shows "No documentation available". It does NOT mean proof of criminal intent. Perhaps a supplementary box was mistakenly added or a transcription typo occurred.',
        keyPoint:
          'Always inspect the Corrections and Explanations panel before drawing conclusions.',
        illustration: 'ethics',
      },
      {
        id: 'rh-3',
        kind: 'try_it',
        title: 'Try it yourself: Pinpoint the earliest variance',
        prompt:
          'Inspect the stage comparison below and launch the guided Result History tour to see the interactive timeline, delta table, and relationship graph.',
        interactiveKind: 'timeline_delta',
        actionHref: '/result-history/pu-006',
        actionLabel: 'Open PU-006 Result History',
        tourId: 'tour-result-history',
      },
      {
        id: 'rh-4',
        kind: 'quiz',
        title: 'Check your understanding',
        question:
          'In the +100 Sabon Gari case, why is Ward Collation marked as the "Earliest available record containing the discrepancy" instead of LGA Collation?',
        options: [
          {
            id: 'a',
            text: 'LGA Collation also shows 420, but Ward Collation is the first stage in chronological order where 320 changed to 420.',
          },
          { id: 'b', text: 'Because LGA Collation documents are not hashed.' },
          { id: 'c', text: 'Because Candidate B changed at LGA Collation.' },
        ],
        correctOptionId: 'a',
        explanation:
          'Exactly. Tracing backward to the earliest stage where a change first appears helps investigators ask the right collation centre for records.',
      },
      {
        id: 'rh-5',
        kind: 'quiz',
        title: 'Check your understanding',
        question:
          'If a signed Form EC40G recount memo explaining a +100 change is later uploaded and verified, what happens to the history?',
        options: [
          {
            id: 'a',
            text: 'The correction is appended with a reference to the evidence, and the investigation status can move to Explained.',
          },
          { id: 'b', text: 'All past claims and alerts are erased from the database.' },
          { id: 'c', text: 'The Polling Unit sheet is edited to read 420.' },
        ],
        correctOptionId: 'a',
        explanation:
          'Well done. Past records remain intact while the documented explanation resolves the open question.',
      },
    ],
  },
  {
    id: 'opening-investigation',
    pathId: 'independent-auditor',
    title: 'Opening and running an investigation',
    summary:
      'Use deterministic Verification Engine alerts and configurable Election Rulesets to open and document formal case dossiers.',
    durationMinutes: 5,
    difficulty: 'Intermediate',
    roles: ['Independent Auditor', 'Verification Analyst', 'Super Administrator'],
    steps: [
      {
        id: 'inv-l1',
        kind: 'concept',
        title: 'How deterministic verification rules work',
        body: 'E-TRACE runs 14 transparent rules, each governed by a versioned Election Ruleset (such as v1.0.0). Every alert explains what was detected, lists the exact compared records, states which rule triggered, assigns a severity and confidence level, and names the additional evidence required to resolve the question.',
        keyPoint:
          'Rulesets are transparent and configurable per election, so every analyst knows why an alert appeared.',
        illustration: 'investigation',
      },
      {
        id: 'inv-l2',
        kind: 'try_it',
        title: 'Try it yourself: Tour the Discrepancies workspace',
        prompt:
          'Take the guided tour on Discrepancies to inspect the Ruleset v1.0.0 controls, filter leads, and open an investigation dossier.',
        interactiveKind: 'route_launch',
        actionHref: '/discrepancies',
        actionLabel: 'Open Discrepancies',
        tourId: 'tour-open-investigation',
      },
      {
        id: 'inv-l3',
        kind: 'quiz',
        title: 'Check your understanding',
        question:
          'When opening an investigation on PU KR/02/04/015 (where 548 cast ballots exceed 412 accredited voters), what should your next step be?',
        options: [
          {
            id: 'a',
            text: 'Request the biometric accreditation device export and any manual-register incident form listed under Required Additional Evidence.',
          },
          { id: 'b', text: 'Publish a headline claiming ballot stuffing.' },
          { id: 'c', text: 'Disable the over-accreditation rule globally so the alert disappears.' },
        ],
        correctOptionId: 'a',
        explanation:
          'Right approach. Checking the accreditation device export and incident forms confirms whether there was an accounting error or manual fallback.',
      },
      {
        id: 'inv-l4',
        kind: 'quiz',
        title: 'Check your understanding',
        question: 'Why does every alert record the ruleSetVersion (for example v1.0.0)?',
        options: [
          {
            id: 'a',
            text: 'So auditors can verify the exact tolerances and exceptions in effect when the alert was generated.',
          },
          { id: 'b', text: 'It is a random serial number with no analytical meaning.' },
          { id: 'c', text: 'To prevent observers from reading the alert.' },
        ],
        correctOptionId: 'a',
        explanation:
          'Exactly right. Reproducibility is essential in independent electoral verification.',
      },
    ],
  },
  {
    id: 'writing-fair-report',
    pathId: 'independent-auditor',
    title: 'Writing a fair report',
    summary:
      'Communicate findings clearly using neutral language, SHA-256 document citations, and honest disclosure of unresolved questions.',
    durationMinutes: 4,
    difficulty: 'Intermediate',
    roles: ['Independent Auditor', 'Public User', 'Super Administrator'],
    badgeAwarded: 'fair_reporter',
    steps: [
      {
        id: 'rep-1',
        kind: 'concept',
        title: 'Three pillars of an editorial-grade verification brief',
        body: 'A trustworthy verification report never uses sensational accusations. Instead, it anchors every number with its Document ID and SHA-256 fingerprint, clearly separates verified consistent units from open leads, and openly states which records remain missing or unresolved.',
        keyPoint:
          'Use Paper theme when reviewing or printing final reports so every citation and tabular column reads cleanly on the page.',
        illustration: 'report',
      },
      {
        id: 'rep-2',
        kind: 'try_it',
        title: 'Try it yourself: Pick the fair report sentence',
        prompt:
          'Test your editorial judgment by choosing the statement ready for a public Paper-theme brief.',
        interactiveKind: 'neutral_wording',
        actionHref: '/reports',
        actionLabel: 'Open Reports',
      },
      {
        id: 'rep-3',
        kind: 'quiz',
        title: 'Check your understanding',
        question: 'What makes a report finding verifiable by an outside newsroom or citizen?',
        options: [
          {
            id: 'a',
            text: 'Citing the exact Document ID, SHA-256 fingerprint, stage, and explicit status of any missing records.',
          },
          { id: 'b', text: 'Using dramatic adjectives so readers pay attention.' },
          { id: 'c', text: 'Omitting units that showed consistent results.' },
        ],
        correctOptionId: 'a',
        explanation:
          'Correct. Citing immutable hashes and balanced scope counts lets any reader verify the underlying evidence independently.',
      },
      {
        id: 'rep-4',
        kind: 'quiz',
        title: 'Check your understanding',
        question: 'How should unresolved discrepancies be presented in a public report?',
        options: [
          {
            id: 'a',
            text: 'Clearly marked as open or unexplained leads awaiting listed supplementary records.',
          },
          { id: 'b', text: 'Labeled as confirmed fraud cases.' },
          { id: 'c', text: 'Left out until next election cycle.' },
        ],
        correctOptionId: 'a',
        explanation:
          'Yes. Honest transparency about what is known and what remains unverified builds lasting public trust.',
      },
    ],
  },
  {
    id: 'reading-audit-log',
    pathId: 'super-administrator',
    title: 'Reading the audit log and chain integrity',
    summary:
      'Inspect hash-chained activity entries and verify that no upload, review decision, or status change has been tampered with.',
    durationMinutes: 4,
    difficulty: 'Intermediate',
    roles: ['Super Administrator', 'Independent Auditor', 'Verification Analyst'],
    steps: [
      {
        id: 'aud-1',
        kind: 'concept',
        title: 'How hash chaining protects accountability',
        body: 'Every meaningful action in E-TRACE writes a numbered entry to the Audit Log: who acted, their role, what changed, when it happened, and the cryptographic hash of the previous entry. Because Entry N+1 hashes Entry N inside itself, silently altering or deleting a single old entry breaks the entire chain from that point forward.',
        keyPoint:
          'Look for "Chain integrity: valid" in both the Evidence Vault and the Audit Log.',
        illustration: 'audit',
      },
      {
        id: 'aud-2',
        kind: 'try_it',
        title: 'Try it yourself: Simulate tampering with a log entry',
        prompt:
          'Click to edit a past audit entry in this safe simulation and watch how the browser immediately detects the broken link in the hash chain.',
        interactiveKind: 'chain_tamper',
        actionHref: '/audit-log',
        actionLabel: 'Open Audit Log',
      },
      {
        id: 'aud-3',
        kind: 'quiz',
        title: 'Check your understanding',
        question: 'What causes the Audit Log indicator to display "Chain integrity: invalid"?',
        options: [
          {
            id: 'a',
            text: 'An entry was modified or removed after creation so its stored hash or previousHash link no longer matches recomputation.',
          },
          { id: 'b', text: 'A user switched from Ink dark mode to Paper light mode.' },
          { id: 'c', text: 'A new polling unit document was uploaded as Version 2.' },
        ],
        correctOptionId: 'a',
        explanation:
          'Exactly right. Normal additions extend the chain cleanly; only tampering or corruption breaks the link.',
      },
      {
        id: 'aud-4',
        kind: 'quiz',
        title: 'Check your understanding',
        question:
          'If an analyst updates a polling unit investigation status from Unexplained to Explained, what happens in the Audit Log?',
        options: [
          {
            id: 'a',
            text: 'A new hash-chained entry records who changed the status, when, and any note.',
          },
          { id: 'b', text: 'The earlier Unexplained entry is erased.' },
          { id: 'c', text: 'Nothing is logged for status changes.' },
        ],
        correctOptionId: 'a',
        explanation:
          'Spot on. Accountability applies to E-TRACE users themselves as well as to the documents they review.',
      },
    ],
  },
];

export const ACADEMY_PATHS: AcademyPath[] = [
  {
    id: 'start-here',
    title: 'Start Here: Foundations',
    subtitle:
      'Recommended first for everyone. Covers what E-TRACE is and is not, how results travel, and lawful data stewardship.',
    roleTag: 'Start Here',
    recommendedFor: 'All new learners regardless of role',
    lessonIds: ['what-etrace-is', 'result-journey', 'staying-safe-ndpa'],
  },
  {
    id: 'evidence-collector',
    title: 'Evidence Collector Path',
    subtitle:
      'Master field uploads, live SHA-256 fingerprinting, duplicate isolation, and protecting collector privacy.',
    roleTag: 'Evidence Collector',
    recommendedFor: 'Field observers, party agents, and document uploaders',
    lessonIds: ['what-etrace-is', 'uploading-evidence', 'staying-safe-ndpa'],
  },
  {
    id: 'verification-analyst',
    title: 'Verification Analyst Path',
    subtitle:
      'Learn split-view AI review, double-entry verification, and tracing stage-by-stage Result History timelines.',
    roleTag: 'Verification Analyst',
    recommendedFor: 'Analysts checking forms, bounding boxes, and collation variances',
    lessonIds: [
      'result-journey',
      'reading-and-reviewing-ai',
      'reading-result-history',
      'opening-investigation',
    ],
  },
  {
    id: 'independent-auditor',
    title: 'Independent Auditor Path',
    subtitle:
      'Run formal discrepancy investigations, configure transparent rulesets, and publish fair, verifiable briefs.',
    roleTag: 'Independent Auditor',
    recommendedFor: 'Lead reviewers, legal/editorial auditors, and oversight teams',
    lessonIds: [
      'reading-result-history',
      'opening-investigation',
      'writing-fair-report',
      'reading-audit-log',
    ],
  },
  {
    id: 'super-administrator',
    title: 'Super Administrator Path',
    subtitle:
      'End-to-end stewardship covering vault custody, double-entry governance, NDPA compliance, and audit chain integrity.',
    roleTag: 'Super Administrator',
    recommendedFor: 'Platform stewards and election workspace coordinators',
    lessonIds: [
      'uploading-evidence',
      'reading-and-reviewing-ai',
      'opening-investigation',
      'reading-audit-log',
      'staying-safe-ndpa',
    ],
  },
  {
    id: 'public-user',
    title: 'Public User Path',
    subtitle:
      'Read verified result chains with confidence, understand neutral discrepancy leads, and evaluate public reports.',
    roleTag: 'Public User',
    recommendedFor: 'Journalists, researchers, and citizens inspecting public findings',
    lessonIds: [
      'what-etrace-is',
      'result-journey',
      'reading-result-history',
      'writing-fair-report',
    ],
  },
];

export function getLessonById(id: string): AcademyLesson | undefined {
  return ACADEMY_LESSONS.find((l) => l.id === id);
}
