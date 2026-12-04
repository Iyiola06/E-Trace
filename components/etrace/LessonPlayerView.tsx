'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion, useReducedMotion } from 'motion/react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  Clock,
  Compass,
  FileCheck2,
  Fingerprint,
  GitBranch,
  History,
  Lock,
  Scale,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useETrace } from './Providers';
import { ACADEMY_LESSONS, getLessonById } from '@/lib/academy/lessons';
import { ACADEMY_BADGES } from '@/lib/academy/missions';
import {
  AcademyLessonStep,
  InteractiveKind,
  LessonIllustrationKind,
} from '@/lib/academy/types';

function ConceptIllustration({ kind }: { kind: LessonIllustrationKind }) {
  switch (kind) {
    case 'ethics':
      return (
        <div className="rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className="rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 space-y-1">
            <span className="font-mono-tabular text-[10px] text-[var(--accent-discrepancy)] uppercase">
              Observed Variance
            </span>
            <p className="font-medium text-[var(--text-primary)]">320 vs 420 votes</p>
            <p className="text-[11px] text-[var(--text-muted)]">
              Documented gap between two sheets.
            </p>
          </div>
          <div className="rounded-[6px] border border-[var(--accent-evidence)]/40 bg-[var(--accent-evidence)]/10 p-3 space-y-1">
            <span className="font-mono-tabular text-[10px] text-[var(--accent-evidence)] uppercase">
              Investigative Lead
            </span>
            <p className="font-medium text-[var(--text-primary)]">Ask for Form EC40G</p>
            <p className="text-[11px] text-[var(--text-muted)]">
              Check if an authorised note exists.
            </p>
          </div>
          <div className="rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 space-y-1">
            <span className="font-mono-tabular text-[10px] text-[var(--accent-verified)] uppercase">
              Never Invented
            </span>
            <p className="font-medium text-[var(--text-primary)]">Neutral Verdict</p>
            <p className="text-[11px] text-[var(--text-muted)]">
              States facts without accusing anyone.
            </p>
          </div>
        </div>
      );
    case 'journey':
    case 'timeline':
      return (
        <div className="rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
          <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 text-center text-[11px]">
            {[
              { stage: '1. Polling Unit', val: '320', state: 'ok' },
              { stage: '2. E-Upload', val: '320', state: 'ok' },
              { stage: '3. Ward', val: '420 (+100)', state: 'warn' },
              { stage: '4. LGA', val: '420', state: 'warn' },
              { stage: '5. State', val: 'No record', state: 'empty' },
              { stage: '6. Declared', val: 'No record', state: 'empty' },
            ].map((node) => (
              <div
                key={node.stage}
                className={`rounded-[6px] border p-2.5 space-y-1 ${
                  node.state === 'warn'
                    ? 'border-[var(--accent-discrepancy)]/60 bg-[var(--accent-discrepancy)]/10'
                    : node.state === 'ok'
                    ? 'border-[var(--accent-verified)]/40 bg-[var(--accent-verified)]/10'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-surface)]'
                }`}
              >
                <p className="font-medium text-[var(--text-primary)] truncate">
                  {node.stage}
                </p>
                <p className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
                  {node.val}
                </p>
              </div>
            ))}
          </div>
        </div>
      );
    case 'sha256':
      return (
        <div className="rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 text-xs">
          <div className="rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 flex-1 space-y-1">
            <div className="flex items-center gap-1.5 text-[var(--accent-verified)] font-medium">
              <FileCheck2 className="w-3.5 h-3.5" />
              Version 1 (Original Kept)
            </div>
            <p className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
              sha256: 4a9e8b21...c102
            </p>
          </div>
          <ArrowRight className="w-4 h-4 text-[var(--text-muted)] self-center shrink-0 rotate-90 sm:rotate-0" />
          <div className="rounded-[6px] border border-[var(--accent-evidence)]/40 bg-[var(--accent-evidence)]/10 p-3 flex-1 space-y-1">
            <div className="flex items-center gap-1.5 text-[var(--accent-evidence)] font-medium">
              <GitBranch className="w-3.5 h-3.5" />
              Version 2 (Linked Chain)
            </div>
            <p className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
              sha256: 9f03d71a...84e0
            </p>
          </div>
        </div>
      );
    case 'review':
      return (
        <div className="rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className="rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 space-y-1">
            <span className="font-mono-tabular text-[10px] text-[var(--accent-discrepancy)]">
              Step 1 · AI Proposal
            </span>
            <p className="font-semibold text-[var(--text-primary)]">Confidence: 68%</p>
            <p className="text-[11px] text-[var(--text-muted)]">Flagged Needs review.</p>
          </div>
          <div className="rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 space-y-1">
            <span className="font-mono-tabular text-[10px] text-[var(--accent-evidence)]">
              Step 2 · Reviewer 1 + 2
            </span>
            <p className="font-semibold text-[var(--text-primary)]">Independent Entry</p>
            <p className="text-[11px] text-[var(--text-muted)]">Two analysts verify digit.</p>
          </div>
          <div className="rounded-[6px] border border-[var(--accent-verified)]/40 bg-[var(--accent-verified)]/10 p-3 space-y-1">
            <span className="font-mono-tabular text-[10px] text-[var(--accent-verified)]">
              Step 3 · Confirmed Claim
            </span>
            <p className="font-semibold text-[var(--text-primary)]">Append-Only Ledger</p>
            <p className="text-[11px] text-[var(--text-muted)]">Locked with source box.</p>
          </div>
        </div>
      );
    case 'ndpa':
      return (
        <div className="rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className="rounded-[6px] border border-[var(--accent-verified)]/40 bg-[var(--bg-surface)] p-3 space-y-1">
            <p className="font-semibold text-[var(--accent-verified)]">Public</p>
            <p className="text-[11px] text-[var(--text-muted)]">
              Redacted official result sheets with no personal phone numbers.
            </p>
          </div>
          <div className="rounded-[6px] border border-[var(--accent-discrepancy)]/40 bg-[var(--bg-surface)] p-3 space-y-1">
            <p className="font-semibold text-[var(--accent-discrepancy)]">Restricted</p>
            <p className="text-[11px] text-[var(--text-muted)]">
              Observer records visible to verified analysts and auditors.
            </p>
          </div>
          <div className="rounded-[6px] border border-[var(--accent-critical)]/40 bg-[var(--bg-surface)] p-3 space-y-1">
            <p className="font-semibold text-[var(--accent-critical)]">Confidential</p>
            <p className="text-[11px] text-[var(--text-muted)]">
              Sensitive witness notes shielded under NDPA 2023 controls.
            </p>
          </div>
        </div>
      );
    case 'investigation':
    case 'report':
    case 'audit':
    default:
      return (
        <div className="rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 flex items-center gap-3 text-xs">
          <div className="rounded-[6px] bg-[var(--accent-evidence)]/15 p-2.5 text-[var(--accent-evidence)] shrink-0">
            {kind === 'audit' ? (
              <Lock className="w-5 h-5" />
            ) : kind === 'report' ? (
              <Scale className="w-5 h-5" />
            ) : (
              <ShieldCheck className="w-5 h-5" />
            )}
          </div>
          <div className="space-y-1">
            <p className="font-semibold text-[var(--text-primary)]">
              {kind === 'audit'
                ? 'Hash-Chained Audit Trail'
                : kind === 'report'
                ? 'Evidence-Cited Editorial Brief'
                : 'Deterministic Rule Lead -> Case Dossier'}
            </p>
            <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
              {kind === 'audit'
                ? 'Each new entry hashes the previous entry ID and timestamp, exposing any post-hoc alteration immediately.'
                : kind === 'report'
                ? 'Always cite Document ID, SHA-256 hash, and scope counts while keeping unresolved questions clearly marked.'
                : 'Every alert records ruleSetVersion, compared documents, and the exact additional paperwork needed.'}
            </p>
          </div>
        </div>
      );
  }
}

function InteractiveLab({
  kind,
  actionHref,
  actionLabel,
  tourId,
  onStartTour,
}: {
  kind: InteractiveKind;
  actionHref?: string;
  actionLabel?: string;
  tourId?: string;
  onStartTour: (id: string) => void;
}) {
  // live_hash state
  const [hashInput, setHashInput] = useState('PU 19/01/02/006 | Candidate A = 320 votes');
  const [liveHash, setLiveHash] = useState('computing...');

  // confidence_triage state
  const [triageChoice, setTriageChoice] = useState<string | null>(null);
  const [triageReason, setTriageReason] = useState('');

  // timeline_delta state
  const [activeStageIdx, setActiveStageIdx] = useState(0);

  // neutral_wording state
  const [wordingChoice, setWordingChoice] = useState<string | null>(null);

  // chain_tamper state
  const [tampered, setTampered] = useState(false);

  useEffect(() => {
    if (kind !== 'live_hash') return;
    let cancelled = false;
    async function compute() {
      if (typeof window === 'undefined' || !window.crypto?.subtle) return;
      const bytes = new TextEncoder().encode(hashInput);
      const digest = await window.crypto.subtle.digest('SHA-256', bytes);
      const hex = Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
      if (!cancelled) setLiveHash(hex);
    }
    void compute();
    return () => {
      cancelled = true;
    };
  }, [kind, hashInput]);

  return (
    <div className="rounded-[8px] border border-[var(--accent-evidence)]/35 bg-[var(--accent-evidence)]/5 p-4 space-y-3">
      {kind === 'live_hash' && (
        <div className="space-y-3">
          <label className="block text-xs font-medium text-[var(--text-primary)]">
            Edit any character below (for example change 320 to 321):
            <input
              type="text"
              value={hashInput}
              onChange={(e) => setHashInput(e.target.value)}
              className="mt-1.5 w-full rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 font-mono-tabular text-xs text-[var(--text-primary)]"
            />
          </label>
          <div className="rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 space-y-1">
            <div className="flex items-center gap-1.5 text-[11px] text-[var(--accent-verified)] font-medium">
              <Fingerprint className="w-3.5 h-3.5" aria-hidden="true" />
              Live Web Crypto SHA-256 Fingerprint
            </div>
            <p className="font-mono-tabular text-[11px] break-all text-[var(--text-primary)]">
              {liveHash}
            </p>
          </div>
        </div>
      )}

      {kind === 'confidence_triage' && (
        <div className="space-y-3 text-xs">
          <div className="rounded-[6px] border border-[var(--accent-discrepancy)]/50 bg-[var(--bg-surface)] p-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-semibold text-[var(--text-primary)]">
                Proposed Field: Rejected Ballots = 14
              </p>
              <p className="text-[11px] text-[var(--text-muted)]">
                Status: Needs review · Handwriting smudge detected over tens digit
              </p>
            </div>
            <span className="rounded-[4px] bg-[var(--accent-discrepancy)]/15 px-2 py-0.5 font-mono-tabular text-[11px] text-[var(--accent-discrepancy)] font-semibold">
              Confidence 68%
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => setTriageChoice('blocked')}
              className="rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2.5 text-left hover:bg-[var(--bg-raised)]"
            >
              <p className="font-semibold text-[var(--text-primary)]">One-click Confirm</p>
              <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                Try confirming without checking.
              </p>
            </button>
            <button
              type="button"
              onClick={() => setTriageChoice('edit')}
              className="rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2.5 text-left hover:bg-[var(--bg-raised)]"
            >
              <p className="font-semibold text-[var(--accent-verified)]">Inspect & Edit</p>
              <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                Zoom image and correct digit.
              </p>
            </button>
            <button
              type="button"
              onClick={() => setTriageChoice('accept')}
              className="rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2.5 text-left hover:bg-[var(--bg-raised)]"
            >
              <p className="font-semibold text-[var(--accent-evidence)]">Accept with reason</p>
              <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                Record why 14 is legible.
              </p>
            </button>
          </div>

          {triageChoice === 'blocked' && (
            <p className="text-[11px] text-[var(--accent-critical)] font-medium">
              Blocked by safeguard: fields below 85% confidence cannot be one-click confirmed. Choose Inspect & Edit or Accept with a written reason.
            </p>
          )}
          {triageChoice === 'edit' && (
            <p className="text-[11px] text-[var(--accent-verified)] font-medium">
              Good practice! Inspecting the bounding box first catches smudges before Reviewer 2 checks your entry.
            </p>
          )}
          {triageChoice === 'accept' && (
            <div className="space-y-1.5">
              <input
                type="text"
                value={triageReason}
                onChange={(e) => setTriageReason(e.target.value)}
                placeholder="Type reason (e.g., Digit 4 is clear on zoomed scan)..."
                className="w-full rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs text-[var(--text-primary)]"
              />
              {triageReason.trim().length > 5 && (
                <p className="text-[11px] text-[var(--accent-verified)] font-medium">
                  Reason recorded. Reviewer 2 will still independently verify this value.
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {kind === 'timeline_delta' && (
        <div className="space-y-3 text-xs">
          <div className="flex flex-wrap gap-1.5">
            {[
              { label: 'Polling Unit', candA: '320', candB: '180', note: 'Verified EC8A sheet (ETR-2026-000104).' },
              { label: 'Electronic Upload', candA: '320', candB: '180', note: 'Matches Polling Unit sheet exactly.' },
              { label: 'Ward Collation', candA: '420 (+100)', candB: '180', note: 'Earliest available record containing the discrepancy.' },
              { label: 'LGA Collation', candA: '420', candB: '180', note: 'Carries forward Ward Collation value of 420.' },
            ].map((st, idx) => (
              <button
                key={st.label}
                type="button"
                onClick={() => setActiveStageIdx(idx)}
                className={`rounded-[6px] border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  activeStageIdx === idx
                    ? 'border-[var(--accent-verified)] bg-[var(--accent-verified)]/15 text-[var(--text-primary)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-muted)]'
                }`}
              >
                {idx + 1}. {st.label}
              </button>
            ))}
          </div>
          <div className="rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 flex flex-wrap items-center justify-between gap-2">
            <div className="space-y-0.5">
              <p className="font-semibold text-[var(--text-primary)]">
                {['Polling Unit', 'Electronic Upload', 'Ward Collation', 'LGA Collation'][activeStageIdx]}
              </p>
              <p className="text-[11px] text-[var(--text-muted)]">
                {[
                  'Verified EC8A sheet (ETR-2026-000104).',
                  'Matches Polling Unit sheet exactly.',
                  'Earliest available record containing the discrepancy (+100).',
                  'Carries forward Ward Collation value of 420.',
                ][activeStageIdx]}
              </p>
            </div>
            <div className="font-mono-tabular text-xs flex gap-3">
              <span>Cand A: <strong>{['320', '320', '420 (+100)', '420'][activeStageIdx]}</strong></span>
              <span>Cand B: <strong>180</strong></span>
            </div>
          </div>
        </div>
      )}

      {kind === 'neutral_wording' && (
        <div className="space-y-2.5 text-xs">
          {[
            {
              id: 'bad',
              text: 'Ward Officer Musa rigged Ward 02 by adding 100 fake votes for Candidate A (call witness phone 0803-555-0199 to confirm).',
              ok: false,
              feedback:
                'This wording violates both ethics and NDPA 2023: it makes an unproven criminal accusation, names an individual without proof, and exposes a private witness phone number.',
            },
            {
              id: 'good',
              text: 'At Ward Collation (ETR-2026-000106, sha256: 7d41...9a02), Candidate A appears as 420 compared with 320 on the Polling Unit sheet (ETR-2026-000104). No correction memo is currently attached; status remains Unexplained pending Ward collation feedback.',
              ok: true,
              feedback:
                'Strong editorial standard: states verified figures, cites exact Document IDs and hashes, protects personal contact details, and preserves a fair right of reply.',
            },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setWordingChoice(opt.id)}
              className={`w-full text-left rounded-[6px] border p-3 transition-colors space-y-1 ${
                wordingChoice === opt.id
                  ? opt.ok
                    ? 'border-[var(--accent-verified)] bg-[var(--accent-verified)]/10'
                    : 'border-[var(--accent-critical)] bg-[var(--accent-critical)]/10'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-raised)]'
              }`}
            >
              <p className="text-[var(--text-primary)] leading-relaxed">{opt.text}</p>
              {wordingChoice === opt.id && (
                <p
                  className={`text-[11px] font-medium pt-1 ${
                    opt.ok ? 'text-[var(--accent-verified)]' : 'text-[var(--accent-critical)]'
                  }`}
                >
                  {opt.feedback}
                </p>
              )}
            </button>
          ))}
        </div>
      )}

      {kind === 'chain_tamper' && (
        <div className="space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <div className="rounded-[6px] border border-[var(--accent-verified)]/50 bg-[var(--bg-surface)] p-2.5 space-y-1">
              <p className="font-mono-tabular text-[11px] text-[var(--accent-verified)]">Entry #1 · Valid</p>
              <p className="text-[var(--text-primary)]">Recorded Candidate A = 320</p>
              <p className="font-mono-tabular text-[10px] text-[var(--text-muted)]">hash: 8a12f0...</p>
            </div>
            <div
              className={`rounded-[6px] border p-2.5 space-y-1 ${
                tampered
                  ? 'border-[var(--accent-critical)] bg-[var(--accent-critical)]/10'
                  : 'border-[var(--accent-verified)]/50 bg-[var(--bg-surface)]'
              }`}
            >
              <p
                className={`font-mono-tabular text-[11px] ${
                  tampered ? 'text-[var(--accent-critical)]' : 'text-[var(--accent-verified)]'
                }`}
              >
                Entry #2 · {tampered ? 'HASH MISMATCH' : 'Valid'}
              </p>
              <p className="text-[var(--text-primary)]">
                Confirmed value = {tampered ? '999 (edited)' : '320'}
              </p>
              <p className="font-mono-tabular text-[10px] text-[var(--text-muted)]">
                prev: 8a12f0...
              </p>
            </div>
            <div
              className={`rounded-[6px] border p-2.5 space-y-1 ${
                tampered
                  ? 'border-[var(--accent-critical)] bg-[var(--accent-critical)]/10'
                  : 'border-[var(--accent-verified)]/50 bg-[var(--bg-surface)]'
              }`}
            >
              <p
                className={`font-mono-tabular text-[11px] ${
                  tampered ? 'text-[var(--accent-critical)]' : 'text-[var(--accent-verified)]'
                }`}
              >
                Entry #3 · {tampered ? 'CHAIN BROKEN' : 'Valid'}
              </p>
              <p className="text-[var(--text-primary)]">Opened Case 19-01</p>
              <p className="font-mono-tabular text-[10px] text-[var(--text-muted)]">
                prev link mismatch
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <span
              className={`inline-flex items-center gap-1.5 font-medium ${
                tampered ? 'text-[var(--accent-critical)]' : 'text-[var(--accent-verified)]'
              }`}
            >
              {tampered ? (
                <>
                  <AlertTriangle className="w-3.5 h-3.5" />
                  Chain integrity: invalid (tampering detected at Entry #2)
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Chain integrity: valid (all 3 entries match)
                </>
              )}
            </span>
            <button
              type="button"
              onClick={() => setTampered((t) => !t)}
              className="rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-raised)]"
            >
              {tampered ? 'Restore original entry' : 'Simulate editing Entry #2'}
            </button>
          </div>
        </div>
      )}

      {(actionHref || tourId) && (
        <div className="pt-2 border-t border-[var(--border-hairline)] flex flex-wrap items-center gap-2">
          {tourId && (
            <button
              type="button"
              onClick={() => onStartTour(tourId)}
              className="inline-flex items-center gap-1.5 rounded-[6px] bg-[var(--accent-verified)] text-[#0A0E13] px-3 py-1.5 text-xs font-semibold hover:opacity-90"
            >
              <Compass className="w-3.5 h-3.5" aria-hidden="true" />
              Launch guided screen tour
            </button>
          )}
          {actionHref && actionLabel && (
            <Link
              href={actionHref}
              className="inline-flex items-center gap-1.5 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-raised)]"
            >
              <History className="w-3.5 h-3.5 text-[var(--accent-evidence)]" aria-hidden="true" />
              {actionLabel}
            </Link>
          )}
        </div>
      )}
    </div>
  );
}

export function LessonPlayerView({ lessonId }: { lessonId: string }) {
  const router = useRouter();
  const shouldReduceMotion = useReducedMotion();
  const { learnerProgress, completeLessonStep, startTour, isHydrated } = useETrace();
  const reduceMotion = isHydrated && Boolean(shouldReduceMotion);

  const lesson = getLessonById(lessonId);
  const [stepIndex, setStepIndex] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, string>>({});

  if (!lesson) {
    return (
      <div className="surface-card rounded-[10px] p-8 text-center space-y-3">
        <p className="text-sm font-semibold text-[var(--text-primary)]">
          Lesson not found
        </p>
        <Link
          href="/academy"
          className="inline-flex items-center gap-1.5 rounded-[6px] border border-[var(--border-hairline)] px-3 py-1.5 text-xs font-medium text-[var(--accent-evidence)]"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Academy Hub
        </Link>
      </div>
    );
  }

  const currentStep: AcademyLessonStep = lesson.steps[stepIndex];
  const completedIds = learnerProgress.completedStepIds[lesson.id] ?? [];
  const isLessonComplete = learnerProgress.completedLessonIds.includes(lesson.id);
  const lessonBadge = lesson.badgeAwarded
    ? ACADEMY_BADGES.find((b) => b.id === lesson.badgeAwarded)
    : undefined;

  const currentQuizAnswer =
    currentStep.kind === 'quiz' ? selectedAnswers[currentStep.id] : undefined;
  const quizAnsweredCorrectly =
    currentStep.kind === 'quiz' &&
    currentQuizAnswer === currentStep.correctOptionId;

  const canAdvance =
    currentStep.kind !== 'quiz' ||
    quizAnsweredCorrectly ||
    completedIds.includes(currentStep.id);

  const handleContinue = () => {
    completeLessonStep(
      lesson.id,
      currentStep.id,
      lesson.steps.length,
      lesson.badgeAwarded
    );
    if (stepIndex < lesson.steps.length - 1) {
      setStepIndex((i) => i + 1);
    }
  };

  const lessonIdxInCatalog = ACADEMY_LESSONS.findIndex((l) => l.id === lesson.id);
  const nextLesson =
    lessonIdxInCatalog >= 0 && lessonIdxInCatalog < ACADEMY_LESSONS.length - 1
      ? ACADEMY_LESSONS[lessonIdxInCatalog + 1]
      : undefined;

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      {/* Top Breadcrumb & Meta */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/academy"
          className="inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          Save & exit to Academy
        </Link>

        <div className="flex items-center gap-3 text-xs text-[var(--text-muted)]">
          <span className="inline-flex items-center gap-1">
            <Clock className="w-3.5 h-3.5" aria-hidden="true" />
            {lesson.durationMinutes} min
          </span>
          <span className="rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-0.5 text-[11px]">
            {lesson.difficulty}
          </span>
        </div>
      </div>

      {/* Step Progress Bar */}
      <div className="surface-card rounded-[10px] p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="font-mono-tabular text-[var(--text-muted)]">
            Step {stepIndex + 1} of {lesson.steps.length}
          </span>
          <span className="font-mono-tabular text-[var(--accent-verified)]">
            {completedIds.length}/{lesson.steps.length} steps completed
          </span>
        </div>
        <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${lesson.steps.length}, minmax(0, 1fr))` }}>
          {lesson.steps.map((s, idx) => {
            const done = completedIds.includes(s.id);
            const active = idx === stepIndex;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setStepIndex(idx)}
                aria-label={`Jump to step ${idx + 1}: ${s.title}`}
                className={`h-2 rounded-full transition-colors ${
                  active
                    ? 'bg-[var(--accent-evidence)]'
                    : done
                    ? 'bg-[var(--accent-verified)]'
                    : 'bg-[var(--border-hairline)]'
                }`}
              />
            );
          })}
        </div>
      </div>

      {/* Active Step Card */}
      <motion.div
        key={currentStep.id}
        initial={reduceMotion ? false : { opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.18 }}
        className="surface-card rounded-[10px] p-5 sm:p-7 space-y-5"
      >
        <div className="space-y-1.5">
          <span className="inline-flex items-center gap-1.5 font-mono-tabular text-[11px] uppercase tracking-wider text-[var(--accent-evidence)]">
            {currentStep.kind === 'concept' && 'Concept Brief'}
            {currentStep.kind === 'try_it' && (
              <>
                <Sparkles className="w-3.5 h-3.5 text-[var(--accent-discrepancy)]" />
                Try It Yourself
              </>
            )}
            {currentStep.kind === 'quiz' && 'Knowledge Check'}
          </span>
          <h2 className="font-serif-display text-2xl sm:text-3xl text-[var(--text-primary)] tracking-tight">
            {currentStep.title}
          </h2>
        </div>

        {currentStep.kind === 'concept' && (
          <div className="space-y-4">
            <p className="text-sm text-[var(--text-primary)] leading-relaxed">
              {currentStep.body}
            </p>
            <ConceptIllustration kind={currentStep.illustration} />
            <div className="rounded-[6px] border border-[var(--accent-verified)]/35 bg-[var(--accent-verified)]/10 p-3.5 text-xs text-[var(--text-primary)] leading-relaxed">
              <strong className="text-[var(--accent-verified)]">Key takeaway: </strong>
              {currentStep.keyPoint}
            </div>
          </div>
        )}

        {currentStep.kind === 'try_it' && (
          <div className="space-y-4">
            <p className="text-sm text-[var(--text-muted)] leading-relaxed">
              {currentStep.prompt}
            </p>
            <InteractiveLab
              kind={currentStep.interactiveKind}
              actionHref={currentStep.actionHref}
              actionLabel={currentStep.actionLabel}
              tourId={currentStep.tourId}
              onStartTour={startTour}
            />
          </div>
        )}

        {currentStep.kind === 'quiz' && (
          <div className="space-y-4">
            <p className="text-sm font-medium text-[var(--text-primary)] leading-relaxed">
              {currentStep.question}
            </p>
            <div className="space-y-2">
              {currentStep.options.map((opt) => {
                const picked = currentQuizAnswer === opt.id;
                const isRight = opt.id === currentStep.correctOptionId;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() =>
                      setSelectedAnswers((prev) => ({
                        ...prev,
                        [currentStep.id]: opt.id,
                      }))
                    }
                    className={`w-full text-left rounded-[8px] border p-3.5 text-xs transition-colors flex items-start gap-2.5 ${
                      picked
                        ? isRight
                          ? 'border-[var(--accent-verified)] bg-[var(--accent-verified)]/10 text-[var(--text-primary)]'
                          : 'border-[var(--accent-critical)] bg-[var(--accent-critical)]/10 text-[var(--text-primary)]'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-raised)] text-[var(--text-primary)]'
                    }`}
                  >
                    <span className="font-mono-tabular uppercase font-semibold text-[var(--text-muted)] shrink-0">
                      {opt.id}.
                    </span>
                    <span className="leading-relaxed">{opt.text}</span>
                  </button>
                );
              })}
            </div>

            <div aria-live="polite">
              {currentQuizAnswer && (
                <div
                  className={`rounded-[6px] border p-3.5 text-xs leading-relaxed ${
                    quizAnsweredCorrectly
                      ? 'border-[var(--accent-verified)]/50 bg-[var(--accent-verified)]/10 text-[var(--text-primary)]'
                      : 'border-[var(--accent-discrepancy)]/50 bg-[var(--accent-discrepancy)]/10 text-[var(--text-primary)]'
                  }`}
                >
                  {quizAnsweredCorrectly ? (
                    <>
                      <strong className="text-[var(--accent-verified)]">
                        Correct.{' '}
                      </strong>
                      {currentStep.explanation}
                    </>
                  ) : (
                    <span>
                      Not quite. Remember E-TRACE never accuses anyone without documentary proof or overwrites original evidence. Try another answer above.
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Navigation Footer */}
        <div className="pt-4 border-t border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
            disabled={stepIndex === 0}
            className="inline-flex items-center gap-1.5 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] disabled:opacity-40 hover:bg-[var(--bg-raised)]"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            Previous
          </button>

          {stepIndex < lesson.steps.length - 1 ? (
            <button
              type="button"
              onClick={handleContinue}
              disabled={!canAdvance}
              className="inline-flex items-center gap-1.5 rounded-[6px] bg-[var(--accent-verified)] text-[#0A0E13] px-4 py-2 text-xs font-semibold disabled:opacity-40 hover:opacity-90"
            >
              Save & Continue
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleContinue}
              disabled={!canAdvance}
              className="inline-flex items-center gap-1.5 rounded-[6px] bg-[var(--accent-verified)] text-[#0A0E13] px-4 py-2 text-xs font-semibold disabled:opacity-40 hover:opacity-90"
            >
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              {isLessonComplete ? 'Lesson Completed' : 'Complete Lesson'}
            </button>
          )}
        </div>
      </motion.div>

      {/* Completion Banner when lesson done */}
      {isLessonComplete && (
        <div className="surface-card rounded-[10px] border-[var(--accent-verified)]/45 bg-[var(--accent-verified)]/10 p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-sm font-semibold text-[var(--accent-verified)]">
              <Award className="w-4 h-4" aria-hidden="true" />
              Lesson Completed: {lesson.title}
            </div>
            {lessonBadge && (
              <p className="text-xs text-[var(--text-primary)]">
                Badge earned: <strong>{lessonBadge.title}</strong> ({lessonBadge.description})
              </p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => router.push('/academy')}
              className="rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-raised)]"
            >
              Academy Hub
            </button>
            {nextLesson && (
              <Link
                href={`/academy/${nextLesson.id}`}
                className="inline-flex items-center gap-1.5 rounded-[6px] bg-[var(--accent-verified)] text-[#0A0E13] px-3.5 py-1.5 text-xs font-semibold hover:opacity-90"
              >
                Next: {nextLesson.title}
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
