'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion, useReducedMotion } from 'motion/react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  FileSearch,
  FileText,
  Fingerprint,
  GitCommitHorizontal,
  Layers,
  Lock,
  Mail,
  Menu,
  Moon,
  Send,
  ShieldCheck,
  Sun,
  X,
} from 'lucide-react';
import { useETrace } from './Providers';
import {
  CountUpNumber,
  DemoDataLabel,
  ETraceLogo,
  HashChip,
  SlimDisclaimerBanner,
  StatusBadge,
} from './ui';
import { Role, VerificationReport } from '@/lib/data/types';
import { formatUtcDate } from '@/lib/data/format';

interface TimelineStageDemo {
  id: 'polling_unit' | 'ward' | 'lga' | 'state';
  stageLabel: string;
  formLabel: string;
  timestamp: string;
  candA: number;
  candB: number;
  status: 'verified' | 'discrepancy' | 'pending';
  hash: string;
  note: string;
}

const SCENARIO_TIMELINES: Record<'discrepancy' | 'consistent', TimelineStageDemo[]> = {
  discrepancy: [
    {
      id: 'polling_unit',
      stageLabel: 'Polling Unit',
      formLabel: 'Form EC8A · PU KR/01/02/006',
      timestamp: '14 Nov · 16:42 WAT',
      candA: 320,
      candB: 180,
      status: 'verified',
      hash: '7f9c2a41e8b031d9a4c56f128d0e4b7791a2c3d4e5f60718293a4b5c6d7e8f01',
      note: 'Original polling unit sheet photographed at close of polls and confirmed by two analysts.',
    },
    {
      id: 'ward',
      stageLabel: 'Ward Collation',
      formLabel: 'Form EC8B · Ward 02 Sabon Gari',
      timestamp: '14 Nov · 21:15 WAT',
      candA: 420,
      candB: 180,
      status: 'discrepancy',
      hash: '4d19b7c0f22a84e19c3012ab4456cd78ef90123456789abcdef0123456789ab2',
      note: 'Recorded figure for Candidate A shifts from 320 to 420 (+100 variance). Flagged as investigative lead.',
    },
    {
      id: 'lga',
      stageLabel: 'LGA Collation',
      formLabel: 'Form EC8C · Kora North LGA',
      timestamp: '15 Nov · 01:55 WAT',
      candA: 420,
      candB: 180,
      status: 'discrepancy',
      hash: '9e81c3a5d4b2f01982736455abcdef1234567890fedcba09876543211234567c',
      note: 'Ward figure of 420 propagated to LGA tally without an attached alteration remark sheet.',
    },
    {
      id: 'state',
      stageLabel: 'State Summary',
      formLabel: 'Form EC8D · Kora State',
      timestamp: '15 Nov · 09:10 WAT',
      candA: 420,
      candB: 180,
      status: 'pending',
      hash: '1b34e5f6a7c8d9e0f1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b1c2d3e4',
      note: 'Awaiting independent documentary reconciliation before inclusion in verified ledger.',
    },
  ],
  consistent: [
    {
      id: 'polling_unit',
      stageLabel: 'Polling Unit',
      formLabel: 'Form EC8A · PU KR/01/01/001',
      timestamp: '14 Nov · 16:18 WAT',
      candA: 264,
      candB: 198,
      status: 'verified',
      hash: 'a814e921c7b3091f22e4d5c6b7a890123456789abcdef0011223344556677889',
      note: 'Double-entry review corrected initial digit transposition via superseding claim; matches sheet.',
    },
    {
      id: 'ward',
      stageLabel: 'Ward Collation',
      formLabel: 'Form EC8B · Ward 01 Central',
      timestamp: '14 Nov · 21:05 WAT',
      candA: 264,
      candB: 198,
      status: 'verified',
      hash: 'b229f418d3a1094e55f6c7d8e9a0123456789abcdef11223344556677889900a',
      note: 'Exact numerical match across all 6 candidates and valid/rejected totals.',
    },
    {
      id: 'lga',
      stageLabel: 'LGA Collation',
      formLabel: 'Form EC8C · Kora North LGA',
      timestamp: '15 Nov · 01:45 WAT',
      candA: 264,
      candB: 198,
      status: 'verified',
      hash: 'c773d102e9f8476a11b2c3d4e5f67890abcdef1234567890fedcba0987654321',
      note: 'Ward-to-LGA transmission verified with zero variance.',
    },
    {
      id: 'state',
      stageLabel: 'State Summary',
      formLabel: 'Form EC8D · Kora State',
      timestamp: '15 Nov · 08:50 WAT',
      candA: 264,
      candB: 198,
      status: 'verified',
      hash: 'd901a447f3c2185b99c0d1e2f3a4b5c6d7e8f9a0b1c2d3e4f5a6b7c8d9e0f1a2',
      note: 'Complete unbroken chain of custody from polling unit to state ledger.',
    },
  ],
};

const RESEARCH_PUBLICATIONS = [
  {
    id: 'pub-01',
    code: 'WP-2026-01',
    title: 'Append-Only Claim Ledgers in Post-Election Forensic Audits',
    category: 'Forensic Architecture',
    date: 'October 2026',
    readTime: '9 min read',
    abstract:
      'Why mutable result spreadsheets destroy evidentiary provenance, and how immutable claim chains with explicit supersession pointers preserve every analyst correction.',
    keyPoints: [
      'Traditional databases overwrite transcription mistakes, making later audits indistinguishable from silent tampering.',
      'Each extracted figure is stored as a discrete claim bound to a SHA-256 document digest and analyst identity.',
      'Corrections create a new claim referencing `supersedesClaimId`, preserving full historical lineage.',
    ],
  },
  {
    id: 'pub-02',
    code: 'WP-2026-02',
    title: 'Distinguishing Investigative Leads from Allegations of Fraud',
    category: 'Evidentiary Standards',
    date: 'November 2026',
    readTime: '7 min read',
    abstract:
      'Methodological framework for civic observers and newsrooms: reporting arithmetic mismatches and stage alterations neutrally without drawing legal conclusions.',
    keyPoints: [
      'A +100 figure shift between polling unit and ward collation is an empirical observation requiring documentation.',
      'Anomalies may stem from transcription errors, supplemental tally sheets, or unauthorized alteration: only primary evidence resolves the cause.',
      'Public reporting should anchor every finding to verifiable form scans and cryptographic hashes.',
    ],
  },
  {
    id: 'pub-03',
    code: 'WP-2026-03',
    title: 'Cryptographic Chain-of-Custody for Mobile Field Submissions',
    category: 'Digital Forensics',
    date: 'November 2026',
    readTime: '6 min read',
    abstract:
      'Client-side SHA-256 hashing, deduplication protocols, and EXIF/timestamp preservation when field collectors upload polling unit sheets from low-bandwidth areas.',
    keyPoints: [
      'SHA-256 digests are computed immediately upon capture to establish existence and byte integrity.',
      'Duplicate uploads carrying identical digests are quarantined cleanly while preserving the earliest custody timestamp.',
      'Offline-tolerant queuing ensures rural polling units maintain equal evidentiary rigor.',
    ],
  },
];

const ROLES: Role[] = [
  'Super Administrator',
  'Evidence Collector',
  'Verification Analyst',
  'Independent Auditor',
  'Public User',
];

export function LandingPage() {
  const router = useRouter();
  const shouldReduceMotion = useReducedMotion();
  const { theme, toggleTheme, snapshot, isHydrated, activeRole, setActiveRole } = useETrace();
  const reduceMotion = isHydrated && Boolean(shouldReduceMotion);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [timelineMode, setTimelineMode] = useState<'discrepancy' | 'consistent'>('discrepancy');
  const [selectedStageIndex, setSelectedStageIndex] = useState<number>(1);
  const [activeReport, setActiveReport] = useState<VerificationReport | null>(null);
  const [activePublication, setActivePublication] = useState<(typeof RESEARCH_PUBLICATIONS)[0] | null>(null);

  // Contact form state
  const [contactName, setContactName] = useState('');
  const [contactOrg, setContactOrg] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactMessage, setContactMessage] = useState('');
  const [contactError, setContactError] = useState('');
  const [contactSubmitted, setContactSubmitted] = useState(false);

  // Access portal state
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [portalEmail, setPortalEmail] = useState('analyst@etrace.example');
  const [portalName, setPortalName] = useState('Independent Observer');
  const [portalRole, setPortalRole] = useState<Role>(activeRole);

  const stages = SCENARIO_TIMELINES[timelineMode];
  const selectedStage = stages[selectedStageIndex] ?? stages[0];

  const handleModeSwitch = (mode: 'discrepancy' | 'consistent') => {
    setTimelineMode(mode);
    setSelectedStageIndex(mode === 'discrepancy' ? 1 : 0);
  };

  const handleContactSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactName.trim() || !contactEmail.includes('@') || contactMessage.trim().length < 10) {
      setContactError('Please enter your name, a valid email address, and a brief inquiry (10+ characters).');
      return;
    }
    setContactError('');
    setContactSubmitted(true);
  };

  const handlePortalEnter = (e: React.FormEvent) => {
    e.preventDefault();
    setActiveRole(portalRole);
    router.push('/overview');
  };

  const puCount = snapshot.pollingUnits.length;
  const docCount = snapshot.documents.length;
  const claimCount = snapshot.claims.length;
  const discrepancyCount = snapshot.discrepancies.length;

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Top Navigation Bar - Strict 3-zone single-row contract */}
      <header className="sticky top-0 z-30 border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]/95 backdrop-blur-sm">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <Link href="/" className="whitespace-nowrap shrink-0">
            <ETraceLogo />
          </Link>

          <nav
            aria-label="Primary Navigation"
            className="hidden lg:flex items-center gap-6 text-sm text-[var(--text-muted)]"
          >
            <a
              href="#how-it-works"
              className="hover:text-[var(--text-primary)] transition-colors whitespace-nowrap shrink-0"
            >
              How It Works
            </a>
            <a
              href="#verification"
              className="hover:text-[var(--text-primary)] transition-colors whitespace-nowrap shrink-0"
            >
              Methodology
            </a>
            <a
              href="#monitoring"
              className="hover:text-[var(--text-primary)] transition-colors whitespace-nowrap shrink-0"
            >
              Monitoring
            </a>
            <a
              href="#reports"
              className="hover:text-[var(--text-primary)] transition-colors whitespace-nowrap shrink-0"
            >
              Reports
            </a>
            <a
              href="#contact"
              className="hover:text-[var(--text-primary)] transition-colors whitespace-nowrap shrink-0"
            >
              Contact
            </a>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === 'ink' ? 'Paper light' : 'Ink dark'} theme`}
              className="inline-flex items-center gap-1.5 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-raised)] transition-colors whitespace-nowrap shrink-0"
            >
              {theme === 'ink' ? (
                <>
                  <Sun className="w-3.5 h-3.5 text-[var(--accent-discrepancy)]" aria-hidden="true" />
                  <span className="hidden sm:inline">Paper</span>
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5 text-[var(--accent-evidence)]" aria-hidden="true" />
                  <span className="hidden sm:inline">Ink</span>
                </>
              )}
            </button>

            <Link
              href="/overview"
              className="inline-flex items-center gap-2 rounded-[6px] bg-[var(--accent-verified)] px-4 py-2 text-xs font-semibold text-[#0A0E13] hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
            >
              <span>Open Desk</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="lg:hidden inline-flex items-center justify-center rounded-[6px] border border-[var(--border-hairline)] p-2 text-[var(--text-primary)]"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <nav
            aria-label="Mobile Navigation"
            className="lg:hidden border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-3 flex flex-col gap-2 text-sm"
          >
            <a href="#how-it-works" onClick={() => setMobileMenuOpen(false)} className="py-1.5 text-[var(--text-primary)]">
              How It Works
            </a>
            <a href="#verification" onClick={() => setMobileMenuOpen(false)} className="py-1.5 text-[var(--text-primary)]">
              Methodology
            </a>
            <a href="#monitoring" onClick={() => setMobileMenuOpen(false)} className="py-1.5 text-[var(--text-primary)]">
              Monitoring
            </a>
            <a href="#reports" onClick={() => setMobileMenuOpen(false)} className="py-1.5 text-[var(--text-primary)]">
              Reports
            </a>
            <a href="#contact" onClick={() => setMobileMenuOpen(false)} className="py-1.5 text-[var(--text-primary)]">
              Contact & Portal
            </a>
          </nav>
        )}
      </header>

      <SlimDisclaimerBanner />

      <main className="flex-1">
        {/* HERO SECTION */}
        <section className="mx-auto max-w-[1280px] px-4 sm:px-6 pt-12 pb-16 lg:pt-20 lg:pb-24 border-b border-[var(--border-hairline)]">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
            {/* Left Editorial Proposition */}
            <motion.div
              initial={reduceMotion ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-6 space-y-6"
            >
              <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
                <span>Electoral Traceability & Digital Forensics</span>
                <span aria-hidden="true">·</span>
                <DemoDataLabel />
              </div>

              <h1
                className="font-serif-display text-[var(--text-primary)] leading-[1.06] tracking-tight"
                style={{ fontSize: 'clamp(2.35rem, 4.4vw, 3.85rem)', textWrap: 'balance' }}
              >
                Every result has a history. Every history deserves verification.
              </h1>

              <p className="text-base sm:text-lg text-[var(--text-muted)] leading-relaxed max-w-[58ch]">
                E-TRACE reconstructs the documentary chain of custody from polling unit result sheets
                through ward, local government, and state collation. Documented figures are preserved
                as immutable claims, never overwritten, so every variance surfaces with verifiable proof.
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <Link
                  href="/overview"
                  className="inline-flex items-center gap-2 rounded-[6px] bg-[var(--accent-verified)] px-5 py-3 text-sm font-semibold text-[#0A0E13] hover:opacity-90 transition-opacity whitespace-nowrap"
                >
                  <span>Enter Forensic Overview</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
                <a
                  href="#how-it-works"
                  className="inline-flex items-center gap-2 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-5 py-3 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-raised)] transition-colors whitespace-nowrap"
                >
                  <span>Examine Methodology</span>
                </a>
              </div>

              <p className="text-xs text-[var(--text-muted)] pt-2 border-t border-[var(--border-hairline)]">
                Non-partisan evidentiary ledger · Documented anomalies indicate investigative leads,
                not proof of fraud or official election declarations.
              </p>
            </motion.div>

            {/* Right Interactive Live Animated Mini Timeline Demo */}
            <div className="lg:col-span-6">
              <div className="surface-card rounded-[10px] p-5 sm:p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] pb-4">
                  <div>
                    <p className="text-xs font-medium text-[var(--text-muted)]">
                      Live Chain Reconstruction Trace
                    </p>
                    <h2 className="font-serif-display text-2xl text-[var(--text-primary)] mt-0.5">
                      Stage-by-Stage Claim Lineage
                    </h2>
                  </div>

                  {/* Interactive Scenario Selector */}
                  <div
                    role="group"
                    aria-label="Timeline demo scenario"
                    className="inline-flex items-center rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-raised)] p-1"
                  >
                    <button
                      type="button"
                      onClick={() => handleModeSwitch('discrepancy')}
                      className={`px-3 py-1.5 text-xs font-medium rounded-[4px] transition-colors whitespace-nowrap ${
                        timelineMode === 'discrepancy'
                          ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-hairline)]'
                          : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      +100 Variance Trace
                    </button>
                    <button
                      type="button"
                      onClick={() => handleModeSwitch('consistent')}
                      className={`px-3 py-1.5 text-xs font-medium rounded-[4px] transition-colors whitespace-nowrap ${
                        timelineMode === 'consistent'
                          ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-hairline)]'
                          : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      Consistent Unit
                    </button>
                  </div>
                </div>

                {/* Sequential Animated Timeline Nodes */}
                <div className="relative space-y-3" aria-label="Result transmission stages">
                  {stages.map((stage, idx) => {
                    const isSelected = idx === selectedStageIndex;
                    const isAmber = stage.status === 'discrepancy';
                    const isVerified = stage.status === 'verified';

                    const nodeColor = isAmber
                      ? 'var(--accent-discrepancy)'
                      : isVerified
                      ? 'var(--accent-verified)'
                      : 'var(--accent-pending)';

                    return (
                      <motion.button
                        key={`${timelineMode}-${stage.id}`}
                        type="button"
                        onClick={() => setSelectedStageIndex(idx)}
                        initial={reduceMotion ? false : { opacity: 0, x: -6 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{
                          duration: 0.24,
                          delay: reduceMotion ? 0 : idx * 0.11,
                          ease: [0.16, 1, 0.3, 1],
                        }}
                        className={`w-full text-left rounded-[8px] border p-3.5 transition-colors flex items-start justify-between gap-3 ${
                          isSelected
                            ? 'bg-[var(--bg-raised)] border-[var(--text-muted)]/50'
                            : 'bg-[var(--bg-surface)] border-[var(--border-hairline)] hover:bg-[var(--bg-raised)]/60'
                        }`}
                      >
                        <span className="flex items-start gap-3 min-w-0">
                          <span className="flex flex-col items-center pt-1 shrink-0">
                            <span
                              className="w-2.5 h-2.5 rounded-full"
                              style={{ backgroundColor: nodeColor }}
                              aria-hidden="true"
                            />
                            {idx < stages.length - 1 && (
                              <span
                                className="w-[1px] h-6 mt-1.5 bg-[var(--border-hairline)]"
                                aria-hidden="true"
                              />
                            )}
                          </span>
                          <span className="block min-w-0">
                            <span className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-semibold text-[var(--text-primary)]">
                                {stage.stageLabel}
                              </span>
                              <span className="font-mono-tabular text-[11px] text-[var(--text-muted)] truncate">
                                {stage.formLabel}
                              </span>
                            </span>
                            <span className="block text-xs text-[var(--text-muted)] mt-1">
                              {stage.timestamp} · Cand. A:{' '}
                              <span className="font-mono-tabular text-[var(--text-primary)] font-medium">
                                {stage.candA}
                              </span>{' '}
                              · Cand. B:{' '}
                              <span className="font-mono-tabular text-[var(--text-primary)] font-medium">
                                {stage.candB}
                              </span>
                            </span>
                          </span>
                        </span>

                        <StatusBadge status={stage.status} />
                      </motion.button>
                    );
                  })}
                </div>

                {/* Selected Stage Evidence Readout */}
                <div className="surface-raised rounded-[8px] p-4 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[var(--text-primary)]">
                      Inspecting: {selectedStage.stageLabel} ({selectedStage.formLabel})
                    </span>
                    <HashChip hash={selectedStage.hash} label="SHA-256" />
                  </div>
                  <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                    {selectedStage.note}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* HOW IT WORKS (4 Steps) */}
        <section
          id="how-it-works"
          className="mx-auto max-w-[1280px] px-4 sm:px-6 py-16 lg:py-20 border-b border-[var(--border-hairline)]"
        >
          <div className="max-w-2xl mb-10">
            <p className="text-xs font-medium text-[var(--accent-verified)] mb-2">
              Forensic Pipeline
            </p>
            <h2 className="font-serif-display text-3xl sm:text-4xl text-[var(--text-primary)]">
              How every figure is traced from booth to summary
            </h2>
            <p className="text-sm sm:text-base text-[var(--text-muted)] mt-3 leading-relaxed">
              Four deterministic stages bind every numeric claim to a primary source document and
              retain a complete history of human review.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              {
                num: '01.',
                title: 'Register evidence',
                icon: Fingerprint,
                desc: 'Field observers and accredited agents upload result sheet photographs or PDFs. Each artifact receives a SHA-256 fingerprint and custody record.',
              },
              {
                num: '02.',
                title: 'Extract and verify figures',
                icon: ShieldCheck,
                desc: 'Two independent analysts transcribe candidate and accreditation figures into append-only claims. Mismatches trigger secondary adjudication.',
              },
              {
                num: '03.',
                title: 'Reconstruct the history',
                icon: GitCommitHorizontal,
                desc: 'Claims are aligned across Polling Unit, Ward, LGA, and State stages to detect arithmetic gaps, missing sheets, or unexplained shifts.',
              },
              {
                num: '04.',
                title: 'Report with proof',
                icon: FileText,
                desc: 'Verified chains and unresolved discrepancies are compiled into signed investigative reports anchored directly to hashed primary evidence.',
              },
            ].map((step) => {
              const Icon = step.icon;
              return (
                <div
                  key={step.num}
                  className="surface-card rounded-[8px] p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-mono-tabular text-xs text-[var(--text-muted)]">
                        {step.num}
                      </span>
                      <Icon className="w-4 h-4 text-[var(--accent-evidence)]" aria-hidden="true" />
                    </div>
                    <h3 className="text-lg font-semibold text-[var(--text-primary)]">
                      {step.title}
                    </h3>
                    <p className="text-sm text-[var(--text-muted)] leading-relaxed">
                      {step.desc}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* VERIFICATION PROCESS (Double-entry, SHA-256, Append-only) */}
        <section
          id="verification"
          className="mx-auto max-w-[1280px] px-4 sm:px-6 py-16 lg:py-20 border-b border-[var(--border-hairline)]"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-5 space-y-4">
              <p className="text-xs font-medium text-[var(--accent-evidence)]">
                Verification Process
              </p>
              <h2 className="font-serif-display text-3xl sm:text-4xl text-[var(--text-primary)]">
                Zero silent edits. Every correction leaves a visible trail.
              </h2>
              <p className="text-sm sm:text-base text-[var(--text-muted)] leading-relaxed">
                Conventional collation tables store mutable numbers: when a figure changes, the prior
                value disappears. E-TRACE models every number as an immutable claim linked to a
                cryptographic document hash and a human reviewer pair.
              </p>
            </div>

            <div className="lg:col-span-7 space-y-4">
              <div className="surface-card rounded-[8px] p-5 space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
                      <CheckCircle2 className="w-4 h-4 text-[var(--accent-verified)]" aria-hidden="true" />
                      <span>Double-Entry Human Review</span>
                    </div>
                    <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                      Every claim records both <code className="font-mono-tabular">enteredBy</code>{' '}
                      and <code className="font-mono-tabular">confirmedBy</code> analyst IDs with a
                      calibrated confidence score.
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
                      <Lock className="w-4 h-4 text-[var(--accent-evidence)]" aria-hidden="true" />
                      <span>SHA-256 Fingerprinting</span>
                    </div>
                    <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                      Every Form EC8A/EC8B/EC8C scan is hashed on ingestion, enabling instant
                      tamper checks and duplicate upload isolation.
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
                      <Layers className="w-4 h-4 text-[var(--accent-discrepancy)]" aria-hidden="true" />
                      <span>Append-Only Audit Trail</span>
                    </div>
                    <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                      Corrections never overwrite rows. A new claim is appended referencing{' '}
                      <code className="font-mono-tabular">supersedesClaimId</code> and rationale.
                    </p>
                  </div>
                </div>

                {/* Example Append-Only Claim Chain Card */}
                <div className="surface-raised rounded-[6px] p-4 border-t border-[var(--border-hairline)] space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[var(--text-primary)]">
                      Example Append-Only Supersession Record (PU KR/01/01/001)
                    </span>
                    <span className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
                      Immutable Ledger Excerpt
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 font-mono-tabular text-xs">
                    <div className="rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 space-y-1 opacity-75">
                      <div className="flex items-center justify-between text-[var(--text-muted)]">
                        <span>clm-0001 (Superseded)</span>
                        <span>conf: 0.78</span>
                      </div>
                      <div className="text-[var(--text-primary)]">
                        cand-a: <span className="line-through">246</span> · enteredBy: usr-ana-01
                      </div>
                    </div>
                    <div className="rounded-[4px] border border-[var(--accent-verified-border)] bg-[var(--bg-surface)] p-3 space-y-1">
                      <div className="flex items-center justify-between text-[var(--accent-verified)]">
                        <span>clm-0002 (Active Claim)</span>
                        <span>conf: 0.99</span>
                      </div>
                      <div className="text-[var(--text-primary)]">
                        cand-a: <strong>264</strong> · supersedes: clm-0001
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ELECTION MONITORING (Stat tiles from live seed repo) */}
        <section
          id="monitoring"
          className="mx-auto max-w-[1280px] px-4 sm:px-6 py-16 lg:py-20 border-b border-[var(--border-hairline)]"
        >
          <div className="flex flex-wrap items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-xs font-medium text-[var(--accent-verified)] mb-2">
                Election Monitoring
              </p>
              <h2 className="font-serif-display text-3xl sm:text-4xl text-[var(--text-primary)]">
                Kora State Governorship Election (Demo Cycle)
              </h2>
            </div>
            <DemoDataLabel />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <div className="surface-card rounded-[8px] p-5 space-y-2">
              <p className="text-xs text-[var(--text-muted)]">Polling Units Monitored</p>
              <div className="font-serif-display text-4xl text-[var(--text-primary)]">
                <CountUpNumber value={puCount} />
              </div>
              <p className="text-xs text-[var(--text-muted)]">
                Across 3 LGAs · 9 Wards
              </p>
            </div>

            <div className="surface-card rounded-[8px] p-5 space-y-2">
              <p className="text-xs text-[var(--text-muted)]">Hashed Stage Documents</p>
              <div className="font-serif-display text-4xl text-[var(--text-primary)]">
                <CountUpNumber value={docCount} />
              </div>
              <p className="text-xs text-[var(--text-muted)]">
                Form EC8A, EC8B & EC8C scans
              </p>
            </div>

            <div className="surface-card rounded-[8px] p-5 space-y-2">
              <p className="text-xs text-[var(--text-muted)]">Append-Only Claims</p>
              <div className="font-serif-display text-4xl text-[var(--accent-verified)]">
                <CountUpNumber value={claimCount} />
              </div>
              <p className="text-xs text-[var(--text-muted)]">
                Double-entry human verified
              </p>
            </div>

            <div className="surface-card rounded-[8px] p-5 space-y-2">
              <p className="text-xs text-[var(--text-muted)]">Documented Leads</p>
              <div className="font-serif-display text-4xl text-[var(--accent-discrepancy)]">
                <CountUpNumber value={discrepancyCount} />
              </div>
              <p className="text-xs text-[var(--text-muted)]">
                Open variances under audit
              </p>
            </div>
          </div>
        </section>

        {/* PUBLIC REPORTS & RESEARCH */}
        <section
          id="reports"
          className="mx-auto max-w-[1280px] px-4 sm:px-6 py-16 lg:py-20 border-b border-[var(--border-hairline)]"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
            {/* Public Reports */}
            <div className="lg:col-span-6 space-y-6">
              <div>
                <p className="text-xs font-medium text-[var(--accent-evidence)] mb-2">
                  Public Reports
                </p>
                <h2 className="font-serif-display text-3xl text-[var(--text-primary)]">
                  Published Verification Ledgers
                </h2>
              </div>

              <div className="space-y-4">
                {snapshot.reports.map((report) => (
                  <article
                    key={report.id}
                    className="surface-card rounded-[8px] p-5 space-y-3"
                  >
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
                      <span className="font-mono-tabular text-[var(--text-primary)]">
                        {report.reportCode}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{formatUtcDate(report.publishedAt)}</span>
                      <span aria-hidden="true">·</span>
                      <span>{report.pollingUnitsReviewed} Units Reviewed</span>
                    </div>

                    <h3 className="text-lg font-semibold text-[var(--text-primary)] leading-snug">
                      {report.title}
                    </h3>
                    <p className="text-sm text-[var(--text-muted)] leading-relaxed">
                      {report.subtitle}
                    </p>

                    <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-hairline)]">
                      <HashChip hash={report.sha256Digest} label="Digest" />
                      <button
                        type="button"
                        onClick={() => setActiveReport(report)}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent-evidence)] hover:underline whitespace-nowrap"
                      >
                        <FileSearch className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Read Report</span>
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            </div>

            {/* Research & Publications */}
            <div id="research" className="lg:col-span-6 space-y-6">
              <div>
                <p className="text-xs font-medium text-[var(--text-muted)] mb-2">
                  Research and Publications
                </p>
                <h2 className="font-serif-display text-3xl text-[var(--text-primary)]">
                  Working Papers & Standards
                </h2>
              </div>

              <div className="divide-y divide-[var(--border-hairline)] surface-card rounded-[8px]">
                {RESEARCH_PUBLICATIONS.map((pub) => (
                  <article key={pub.id} className="p-5 space-y-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
                      <span className="font-mono-tabular">{pub.code}</span>
                      <span aria-hidden="true">·</span>
                      <span>{pub.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{pub.date}</span>
                      <span aria-hidden="true">·</span>
                      <span>{pub.readTime}</span>
                    </div>
                    <h3 className="text-base font-semibold text-[var(--text-primary)]">
                      {pub.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-[var(--text-muted)] leading-relaxed">
                      {pub.abstract}
                    </p>
                    <div className="pt-1">
                      <button
                        type="button"
                        onClick={() => setActivePublication(pub)}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-primary)] hover:text-[var(--accent-verified)] transition-colors"
                      >
                        <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Read Brief</span>
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* CONTACT + LOGIN / REGISTER PORTAL */}
        <section
          id="contact"
          className="mx-auto max-w-[1280px] px-4 sm:px-6 py-16 lg:py-20"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
            {/* Contact Desk */}
            <div className="lg:col-span-6 surface-card rounded-[8px] p-6 space-y-5">
              <div>
                <p className="text-xs font-medium text-[var(--accent-evidence)] mb-1">
                  Contact & Evidence Desk
                </p>
                <h2 className="font-serif-display text-3xl text-[var(--text-primary)]">
                  Submit an Inquiry or Observer Request
                </h2>
                <p className="text-sm text-[var(--text-muted)] mt-1.5">
                  Newsrooms, civic observer coalitions, and independent auditors can request API
                  documentation or verification access.
                </p>
              </div>

              {contactSubmitted ? (
                <div className="surface-raised rounded-[6px] p-5 space-y-2 border border-[var(--accent-verified-border)]">
                  <div className="flex items-center gap-2 text-sm font-semibold text-[var(--accent-verified)]">
                    <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                    <span>Inquiry logged for editorial review</span>
                  </div>
                  <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                    Thank you, {contactName}. In this local demo environment, inquiries are
                    acknowledged immediately without external network transmission.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setContactSubmitted(false);
                      setContactName('');
                      setContactOrg('');
                      setContactEmail('');
                      setContactMessage('');
                    }}
                    className="text-xs font-medium text-[var(--text-primary)] underline pt-1"
                  >
                    Send another message
                  </button>
                </div>
              ) : (
                <form onSubmit={handleContactSubmit} className="space-y-4" noValidate>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <label className="block space-y-1.5">
                      <span className="text-xs font-medium text-[var(--text-primary)]">
                        Full Name
                      </span>
                      <input
                        type="text"
                        value={contactName}
                        onChange={(e) => setContactName(e.target.value)}
                        placeholder="Adaeze Nwosu"
                        className="w-full rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]/60"
                      />
                    </label>
                    <label className="block space-y-1.5">
                      <span className="text-xs font-medium text-[var(--text-primary)]">
                        Organization / Newsroom
                      </span>
                      <input
                        type="text"
                        value={contactOrg}
                        onChange={(e) => setContactOrg(e.target.value)}
                        placeholder="Civic Verification Desk"
                        className="w-full rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]/60"
                      />
                    </label>
                  </div>

                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-[var(--text-primary)]">
                      Email Address
                    </span>
                    <input
                      type="email"
                      value={contactEmail}
                      onChange={(e) => setContactEmail(e.target.value)}
                      placeholder="observer@example.org"
                      className="w-full rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]/60"
                    />
                  </label>

                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-[var(--text-primary)]">
                      Message
                    </span>
                    <textarea
                      rows={3}
                      value={contactMessage}
                      onChange={(e) => setContactMessage(e.target.value)}
                      placeholder="Describe your verification inquiry or dataset question..."
                      className="w-full rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]/60"
                    />
                  </label>

                  {contactError && (
                    <p role="alert" className="text-xs text-[var(--accent-critical)]">
                      {contactError}
                    </p>
                  )}

                  <button
                    type="submit"
                    className="inline-flex items-center gap-2 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--border-hairline)]/40 transition-colors"
                  >
                    <Send className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Submit Inquiry</span>
                  </button>
                </form>
              )}
            </div>

            {/* Login / Register Demo Portal */}
            <div id="access" className="lg:col-span-6 surface-card rounded-[8px] p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-[var(--accent-verified)] mb-1">
                    Workspace Access (Demo)
                  </p>
                  <h2 className="font-serif-display text-3xl text-[var(--text-primary)]">
                    Login or Register Observer Role
                  </h2>
                </div>

                <div
                  role="group"
                  aria-label="Portal mode"
                  className="inline-flex rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-raised)] p-1"
                >
                  <button
                    type="button"
                    onClick={() => setAuthMode('login')}
                    className={`px-3 py-1.5 text-xs font-medium rounded-[4px] transition-colors ${
                      authMode === 'login'
                        ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-hairline)]'
                        : 'text-[var(--text-muted)]'
                    }`}
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => setAuthMode('register')}
                    className={`px-3 py-1.5 text-xs font-medium rounded-[4px] transition-colors ${
                      authMode === 'register'
                        ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-hairline)]'
                        : 'text-[var(--text-muted)]'
                    }`}
                  >
                    Register
                  </button>
                </div>
              </div>

              <form onSubmit={handlePortalEnter} className="space-y-4">
                {authMode === 'register' && (
                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-[var(--text-primary)]">
                      Display Name
                    </span>
                    <input
                      type="text"
                      value={portalName}
                      onChange={(e) => setPortalName(e.target.value)}
                      className="w-full rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
                    />
                  </label>
                )}

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[var(--text-primary)]">
                    Demo Account Email
                  </span>
                  <input
                    type="email"
                    value={portalEmail}
                    onChange={(e) => setPortalEmail(e.target.value)}
                    className="w-full rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[var(--text-primary)]">
                    Select Active Workspace Role (Demo Only)
                  </span>
                  <select
                    value={portalRole}
                    onChange={(e) => setPortalRole(e.target.value as Role)}
                    className="w-full rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
                  >
                    {ROLES.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </label>

                <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                  Role selection scopes workspace views and audit attributions in local demo
                  storage. You can switch roles at any time from the workspace header.
                </p>

                <button
                  type="submit"
                  className="inline-flex items-center gap-2 rounded-[6px] bg-[var(--accent-verified)] px-5 py-2.5 text-xs font-semibold text-[#0A0E13] hover:opacity-90 transition-opacity"
                >
                  <span>
                    {authMode === 'login' ? 'Enter Overview as Role' : 'Create Demo Session'}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </form>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Institutional Footer */}
      <footer className="border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] py-8 px-4 sm:px-6">
        <div className="mx-auto max-w-[1280px] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[var(--text-muted)]">
          <div className="flex flex-wrap items-center gap-3">
            <ETraceLogo />
            <span aria-hidden="true">·</span>
            <span>Electoral Traceability, Reconstruction & Accountability</span>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <DemoDataLabel />
            <span aria-hidden="true">·</span>
            <Link href="/overview" className="hover:text-[var(--text-primary)] transition-colors">
              Forensic Overview
            </Link>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1">
              <Mail className="w-3 h-3" aria-hidden="true" />
              desk@etrace.example
            </span>
          </div>
        </div>
      </footer>

      {/* Public Report Reader Modal */}
      {activeReport && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="report-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4"
          onClick={() => setActiveReport(null)}
        >
          <div
            className="surface-card rounded-[10px] max-w-2xl w-full max-h-[85vh] overflow-y-auto p-6 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-[var(--border-hairline)] pb-4">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
                  <span className="font-mono-tabular">{activeReport.reportCode}</span>
                  <span aria-hidden="true">·</span>
                  <span>{activeReport.authorTeam}</span>
                  <span aria-hidden="true">·</span>
                  <DemoDataLabel />
                </div>
                <h3
                  id="report-modal-title"
                  className="font-serif-display text-2xl sm:text-3xl text-[var(--text-primary)]"
                >
                  {activeReport.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveReport(null)}
                aria-label="Close report dialog"
                className="rounded-[6px] border border-[var(--border-hairline)] p-1.5 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-sm text-[var(--text-muted)] leading-relaxed">
              {activeReport.scopeSummary}
            </p>

            <div className="grid grid-cols-3 gap-3 surface-raised rounded-[8px] p-4">
              <div>
                <p className="text-[11px] text-[var(--text-muted)]">Units Reviewed</p>
                <p className="font-mono-tabular text-lg font-semibold text-[var(--text-primary)]">
                  {activeReport.pollingUnitsReviewed}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-[var(--text-muted)]">Consistent Chains</p>
                <p className="font-mono-tabular text-lg font-semibold text-[var(--accent-verified)]">
                  {activeReport.verifiedCount}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-[var(--text-muted)]">Documented Leads</p>
                <p className="font-mono-tabular text-lg font-semibold text-[var(--accent-discrepancy)]">
                  {activeReport.discrepancyCount}
                </p>
              </div>
            </div>

            <div className="space-y-2.5">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Documented Findings Summary
              </h4>
              <ul className="space-y-2 text-sm text-[var(--text-primary)] leading-relaxed list-disc pl-5">
                {activeReport.findingsSummary.map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ul>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[var(--border-hairline)]">
              <HashChip hash={activeReport.sha256Digest} label="Report SHA-256" />
              <Link
                href="/overview"
                onClick={() => setActiveReport(null)}
                className="inline-flex items-center gap-1.5 rounded-[6px] bg-[var(--accent-verified)] px-4 py-2 text-xs font-semibold text-[#0A0E13]"
              >
                <span>Inspect Underlying Units</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Research Brief Reader Modal */}
      {activePublication && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pub-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4"
          onClick={() => setActivePublication(null)}
        >
          <div
            className="surface-card rounded-[10px] max-w-xl w-full max-h-[85vh] overflow-y-auto p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-[var(--border-hairline)] pb-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
                  <span className="font-mono-tabular">{activePublication.code}</span>
                  <span aria-hidden="true">·</span>
                  <span>{activePublication.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>{activePublication.readTime}</span>
                </div>
                <h3
                  id="pub-modal-title"
                  className="font-serif-display text-2xl text-[var(--text-primary)]"
                >
                  {activePublication.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActivePublication(null)}
                aria-label="Close publication dialog"
                className="rounded-[6px] border border-[var(--border-hairline)] p-1.5 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-sm text-[var(--text-muted)] leading-relaxed">
              {activePublication.abstract}
            </p>

            <div className="space-y-2 pt-2">
              <h4 className="text-xs font-semibold text-[var(--text-primary)]">
                Key Methodological Principles
              </h4>
              <ul className="space-y-2 text-sm text-[var(--text-primary)] leading-relaxed list-disc pl-5">
                {activePublication.keyPoints.map((pt, i) => (
                  <li key={i}>{pt}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
