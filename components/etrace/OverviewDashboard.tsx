'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Archive,
  ArrowUpRight,
  CheckCircle2,
  Cpu,
  FileWarning,
  FlaskConical,
  GraduationCap,
  MapPin,
  RotateCcw,
  SearchCheck,
  Vote,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useETrace } from './Providers';
import { formatNumberEn } from '@/lib/data/format';
import { CountUpNumber, DemoDataLabel, HashChip, StatusBadge } from './ui';
import { etraceRepo } from '@/lib/data/repository';
import { PollingUnit, VerificationStatus } from '@/lib/data/types';
import { ACADEMY_LESSONS } from '@/lib/academy/lessons';
import { ACADEMY_BADGES } from '@/lib/academy/missions';

interface CustomTooltipPayloadItem {
  name?: string;
  value?: number;
  color?: string;
}

function ForensicChartTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: CustomTooltipPayloadItem[];
  label?: string;
}) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 shadow-lg text-xs space-y-1">
      <p className="font-semibold text-[var(--text-primary)]">{label}</p>
      <div className="space-y-0.5">
        {payload.map((entry, idx) => (
          <div key={idx} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-[var(--text-muted)]">
              <span
                className="w-2 h-2 rounded-full inline-block"
                style={{ backgroundColor: entry.color || 'var(--accent-evidence)' }}
              />
              <span>{entry.name}</span>
            </span>
            <span className="font-mono-tabular font-semibold text-[var(--text-primary)]">
              {entry.value ?? 0}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function heatmapTileStyle(status: VerificationStatus): {
  bg: string;
  border: string;
  text: string;
  label: string;
} {
  switch (status) {
    case 'verified':
      return {
        bg: 'var(--accent-verified-bg)',
        border: 'var(--accent-verified-border)',
        text: 'var(--accent-verified)',
        label: 'Verified',
      };
    case 'critical':
      return {
        bg: 'var(--accent-critical-bg)',
        border: 'var(--accent-critical-border)',
        text: 'var(--accent-critical)',
        label: 'Critical',
      };
    case 'discrepancy':
      return {
        bg: 'var(--accent-discrepancy-bg)',
        border: 'var(--accent-discrepancy-border)',
        text: 'var(--accent-discrepancy)',
        label: 'Discrepancy',
      };
    case 'missing':
      return {
        bg: 'transparent',
        border: 'var(--accent-discrepancy-border)',
        text: 'var(--accent-discrepancy)',
        label: 'Missing Doc',
      };
    case 'duplicate':
      return {
        bg: 'var(--accent-evidence-bg)',
        border: 'var(--accent-evidence-border)',
        text: 'var(--accent-evidence)',
        label: 'Duplicate',
      };
    default:
      return {
        bg: 'var(--accent-pending-bg)',
        border: 'var(--accent-pending-border)',
        text: 'var(--accent-pending)',
        label: 'Pending',
      };
  }
}

export function OverviewDashboard() {
  const {
    snapshot,
    isHydrated,
    setInspectedUnitId,
    resetDemoData,
    learnerProgress,
    practiceMode,
    togglePracticeMode,
    activeRole,
  } = useETrace();

  const [statusFilter, setStatusFilter] = useState<'all' | 'scenarios' | VerificationStatus>(
    'scenarios'
  );
  const [hoveredUnit, setHoveredUnit] = useState<PollingUnit | null>(null);

  const metrics = useMemo(() => {
    void snapshot;
    return etraceRepo.getOverviewMetrics();
  }, [snapshot]);

  const chartsData = useMemo(() => {
    void snapshot;
    return etraceRepo.getDashboardChartsData();
  }, [snapshot]);

  const candidateComparison = useMemo(() => {
    void snapshot;
    return etraceRepo.getCandidateTalliesComparison();
  }, [snapshot]);

  const filteredUnits = useMemo(() => {
    if (statusFilter === 'scenarios') {
      return snapshot.pollingUnits.filter((u) => Boolean(u.scenarioTag));
    }
    if (statusFilter === 'all') {
      return snapshot.pollingUnits;
    }
    return snapshot.pollingUnits.filter((u) => u.verificationStatus === statusFilter);
  }, [snapshot.pollingUnits, statusFilter]);

  const getLgaName = (lgaId: string) =>
    snapshot.lgas.find((l) => l.id === lgaId)?.name ?? lgaId;

  const getWardName = (wardId: string) =>
    snapshot.wards.find((w) => w.id === wardId)?.name ?? wardId;

  const getPrimaryDocForUnit = (puId: string) =>
    snapshot.documents.find((d) => d.pollingUnitId === puId && d.stage === 'polling_unit');

  if (!isHydrated) {
    return (
      <div className="space-y-6 animate-pulse" aria-label="Loading dashboard metrics">
        <div className="h-12 rounded-[8px] bg-[var(--bg-surface)] border border-[var(--border-hairline)]" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, idx) => (
            <div
              key={idx}
              className="h-28 rounded-[8px] bg-[var(--bg-surface)] border border-[var(--border-hairline)]"
            />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="h-72 rounded-[8px] bg-[var(--bg-surface)] border border-[var(--border-hairline)]" />
          <div className="h-72 rounded-[8px] bg-[var(--bg-surface)] border border-[var(--border-hairline)]" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Demo Disclosure + Reset Toolbar */}
      <div className="surface-card rounded-[8px] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--text-muted)]">
          <DemoDataLabel />
          <span aria-hidden="true">·</span>
          <span>
            Showing <strong className="text-[var(--text-primary)]">Kora State Governorship Election 2026</strong>{' '}
            (3 LGAs, 9 Wards, 40 Polling Units, 4 Fictional Parties)
          </span>
        </div>

        <button
          type="button"
          onClick={resetDemoData}
          className="inline-flex items-center gap-1.5 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--border-hairline)]/40 transition-colors"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Reset Demo Ledger</span>
        </button>
      </div>

      {/* 8-Tile KPI Ledger Strip (Distinguishing Received vs Processed vs Verified) */}
      <section aria-label="Verification Summary Metrics" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="surface-card rounded-[8px] p-4 sm:p-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>Elections Monitored</span>
            <Vote className="w-4 h-4 text-[var(--accent-evidence)]" aria-hidden="true" />
          </div>
          <div className="font-serif-display text-4xl text-[var(--text-primary)]">
            <CountUpNumber value={metrics.electionsCount} />
          </div>
          <p className="text-[11px] text-[var(--text-muted)] font-mono-tabular">
            Active cycle: 2026 Demo
          </p>
        </div>

        <div className="surface-card rounded-[8px] p-4 sm:p-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>Polling Units</span>
            <MapPin className="w-4 h-4 text-[var(--text-muted)]" aria-hidden="true" />
          </div>
          <div className="font-serif-display text-4xl text-[var(--text-primary)]">
            <CountUpNumber value={metrics.totalPollingUnits} />
          </div>
          <p className="text-[11px] text-[var(--text-muted)] font-mono-tabular">
            3 LGAs · 9 Wards sampled
          </p>
        </div>

        <div className="surface-card rounded-[8px] p-4 sm:p-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>Documents Received</span>
            <Archive className="w-4 h-4 text-[var(--accent-evidence)]" aria-hidden="true" />
          </div>
          <div className="font-serif-display text-4xl text-[var(--accent-evidence)]">
            <CountUpNumber value={metrics.documentsReceived} />
          </div>
          <p className="text-[11px] text-[var(--text-muted)] font-mono-tabular">
            SHA-256 registered in Vault (not yet verified)
          </p>
        </div>

        <div className="surface-card rounded-[8px] p-4 sm:p-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>Documents Processed</span>
            <Cpu className="w-4 h-4 text-[var(--accent-pending)]" aria-hidden="true" />
          </div>
          <div className="font-serif-display text-4xl text-[var(--text-primary)]">
            <CountUpNumber value={metrics.documentsProcessed} />
          </div>
          <p className="text-[11px] text-[var(--text-muted)] font-mono-tabular">
            AI field extraction run · {metrics.confirmedClaims} confirmed claims
          </p>
        </div>

        <div
          className="rounded-[8px] p-4 sm:p-5 space-y-1.5 border"
          style={{
            backgroundColor: 'var(--accent-verified-bg)',
            borderColor: 'var(--accent-verified-border)',
          }}
        >
          <div className="flex items-center justify-between text-xs font-medium text-[var(--accent-verified)]">
            <span>Records Verified</span>
            <CheckCircle2 className="w-4 h-4 text-[var(--accent-verified)]" aria-hidden="true" />
          </div>
          <div className="font-serif-display text-4xl text-[var(--accent-verified)]">
            <CountUpNumber value={metrics.recordsVerified} />
          </div>
          <p className="text-[11px] text-[var(--text-primary)] font-mono-tabular">
            Double-entry confirmed ({Math.round((metrics.recordsVerified / Math.max(1, metrics.totalPollingUnits)) * 100)}% of units)
          </p>
        </div>

        <div className="surface-card rounded-[8px] p-4 sm:p-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>Unresolved Discrepancies</span>
            <AlertTriangle className="w-4 h-4 text-[var(--accent-discrepancy)]" aria-hidden="true" />
          </div>
          <div className="font-serif-display text-4xl text-[var(--accent-discrepancy)]">
            <CountUpNumber value={metrics.unresolvedDiscrepancies} />
          </div>
          <p className="text-[11px] text-[var(--text-muted)] font-mono-tabular">
            {metrics.criticalUnits} critical · {metrics.discrepancyUnits} amber leads
          </p>
        </div>

        <div className="surface-card rounded-[8px] p-4 sm:p-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>Missing Documents</span>
            <FileWarning className="w-4 h-4 text-[var(--accent-critical)]" aria-hidden="true" />
          </div>
          <div className="font-serif-display text-4xl text-[var(--accent-critical)]">
            <CountUpNumber value={metrics.missingDocuments} />
          </div>
          <p className="text-[11px] text-[var(--text-muted)] font-mono-tabular">
            Unlocated Ward collation chain records
          </p>
        </div>

        <div className="surface-card rounded-[8px] p-4 sm:p-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>Investigations</span>
            <SearchCheck className="w-4 h-4 text-[var(--accent-evidence)]" aria-hidden="true" />
          </div>
          <div className="flex items-baseline gap-2.5">
            <span className="font-serif-display text-4xl text-[var(--text-primary)]">
              <CountUpNumber value={metrics.investigationsOpen} />
            </span>
            <span className="text-xs text-[var(--text-muted)]">open</span>
            <span className="text-[var(--border-hairline)]">/</span>
            <span className="font-serif-display text-2xl text-[var(--accent-verified)]">
              <CountUpNumber value={metrics.investigationsCompleted} />
            </span>
            <span className="text-xs text-[var(--text-muted)]">completed</span>
          </div>
          <p className="text-[11px] text-[var(--text-muted)] font-mono-tabular">
            Total tracked case dossiers: {snapshot.investigations.length}
          </p>
        </div>
      </section>

      {/* Academy Progress Summary Card */}
      <section
        aria-label="E-TRACE Academy Progress"
        className="surface-card rounded-[8px] px-5 py-4 flex flex-wrap items-center justify-between gap-4"
      >
        <div className="flex items-start sm:items-center gap-3.5 min-w-0">
          <div className="rounded-[8px] border border-[var(--accent-verified)]/40 bg-[var(--accent-verified)]/10 p-2.5 text-[var(--accent-verified)] shrink-0">
            <GraduationCap className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="space-y-0.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                E-TRACE Academy ({activeRole})
              </h2>
              <span className="font-mono-tabular text-[11px] text-[var(--accent-verified)]">
                {learnerProgress.completedLessonIds.length}/{ACADEMY_LESSONS.length} lessons ·{' '}
                {learnerProgress.earnedBadges.length}/{ACADEMY_BADGES.length} badges
              </span>
            </div>
            <p className="text-xs text-[var(--text-muted)]">
              Build verification confidence with step-by-step lessons, guided screen tours, and isolated Practice missions.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void togglePracticeMode()}
            className={`inline-flex items-center gap-1.5 rounded-[6px] border px-3 py-1.5 text-xs font-medium transition-colors ${
              practiceMode
                ? 'border-[var(--accent-discrepancy)]/50 bg-[var(--accent-discrepancy)]/15 text-[var(--accent-discrepancy)]'
                : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:bg-[var(--bg-raised)]'
            }`}
          >
            <FlaskConical className="w-3.5 h-3.5" aria-hidden="true" />
            {practiceMode ? 'Practice Mode On' : 'Try Practice Sandbox'}
          </button>
          <Link
            href="/academy"
            className="inline-flex items-center gap-1.5 rounded-[6px] bg-[var(--accent-verified)] text-[#0A0E13] px-3.5 py-1.5 text-xs font-semibold hover:opacity-90"
          >
            <span>Open Academy</span>
            <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        </div>
      </section>

      {/* 4 Recharts Analytics Visualizations */}
      <section aria-label="Forensic Verification Analytics" className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Chart 1: Verification Progress by Stage */}
        <div className="surface-card rounded-[8px] p-5 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="font-serif-display text-2xl text-[var(--text-primary)]">
                Verification Progress by Stage
              </h2>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Record status distribution across all six result collation tiers
              </p>
            </div>
            <DemoDataLabel />
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={chartsData.verificationByStage}
                margin={{ top: 8, right: 12, left: -18, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-hairline)" vertical={false} />
                <XAxis
                  dataKey="stage"
                  tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                  axisLine={{ stroke: 'var(--border-hairline)' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={<ForensicChartTooltip />} />
                <Bar dataKey="verified" name="Verified" stackId="a" fill="var(--accent-verified)" radius={[0, 0, 0, 0]} />
                <Bar dataKey="discrepancy" name="Discrepancy" stackId="a" fill="var(--accent-discrepancy)" />
                <Bar dataKey="pending" name="Pending" stackId="a" fill="var(--accent-pending)" />
                <Bar dataKey="missing" name="Missing" stackId="a" fill="var(--accent-critical)" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 2: Discrepancy Distribution by Type and Severity */}
        <div className="surface-card rounded-[8px] p-5 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="font-serif-display text-2xl text-[var(--text-primary)]">
                Discrepancy Distribution by Type & Severity
              </h2>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Deterministic verification leads grouped by anomaly category and severity
              </p>
            </div>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={chartsData.discrepancyDistribution}
                margin={{ top: 8, right: 12, left: -18, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-hairline)" vertical={false} />
                <XAxis
                  dataKey="category"
                  tick={{ fill: 'var(--text-muted)', fontSize: 10 }}
                  axisLine={{ stroke: 'var(--border-hairline)' }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={<ForensicChartTooltip />} />
                <Bar dataKey="high" name="High severity" stackId="sev" fill="var(--accent-critical)" />
                <Bar dataKey="medium" name="Medium severity" stackId="sev" fill="var(--accent-discrepancy)" />
                <Bar dataKey="low" name="Low severity" stackId="sev" fill="var(--accent-evidence)" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 3: Evidence Submission Timeline */}
        <div className="surface-card rounded-[8px] p-5 space-y-4">
          <div>
            <h2 className="font-serif-display text-2xl text-[var(--text-primary)]">
              Evidence Submission Timeline
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Chronological Vault registrations by source classification
            </p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={chartsData.submissionTimeline}
                margin={{ top: 8, right: 12, left: -18, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-hairline)" vertical={false} />
                <XAxis
                  dataKey="slot"
                  tick={{ fill: 'var(--text-muted)', fontSize: 10 }}
                  axisLine={{ stroke: 'var(--border-hairline)' }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={<ForensicChartTooltip />} />
                <Area
                  type="monotone"
                  dataKey="official"
                  name="Official record"
                  stackId="1"
                  stroke="var(--accent-evidence)"
                  fill="var(--accent-evidence-bg)"
                  strokeWidth={2}
                />
                <Area
                  type="monotone"
                  dataKey="observer"
                  name="Observer submission"
                  stackId="1"
                  stroke="var(--accent-verified)"
                  fill="var(--accent-verified-bg)"
                  strokeWidth={2}
                />
                <Area
                  type="monotone"
                  dataKey="supporting"
                  name="Supporting evidence"
                  stackId="1"
                  stroke="var(--accent-discrepancy)"
                  fill="var(--accent-discrepancy-bg)"
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 4: Reconstruction Progress by LGA */}
        <div className="surface-card rounded-[8px] p-5 space-y-4">
          <div>
            <h2 className="font-serif-display text-2xl text-[var(--text-primary)]">
              Reconstruction Progress by LGA
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Polling unit verification completion across Kora North, Central, and South
            </p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={chartsData.reconstructionByLga}
                margin={{ top: 8, right: 12, left: -18, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-hairline)" vertical={false} />
                <XAxis
                  dataKey="lga"
                  tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                  axisLine={{ stroke: 'var(--border-hairline)' }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={<ForensicChartTooltip />} />
                <Bar dataKey="verified" name="Verified" stackId="lga" fill="var(--accent-verified)" />
                <Bar dataKey="discrepancy" name="Discrepancy / Critical" stackId="lga" fill="var(--accent-discrepancy)" />
                <Bar dataKey="pending" name="Pending / Duplicate" stackId="lga" fill="var(--accent-pending)" />
                <Bar dataKey="missing" name="Missing Doc" stackId="lga" fill="var(--accent-critical)" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Polling Unit Coverage Heatmap Grid */}
      <section aria-label="Polling Unit Coverage Heatmap" className="surface-card rounded-[8px] p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="font-serif-display text-2xl text-[var(--text-primary)]">
              Polling Unit Coverage Heatmap (40 Units)
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Click any polling unit tile to inspect SHA-256 chain of custody, or open its Result History timeline
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-[11px] text-[var(--text-muted)]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-[2px] bg-[var(--accent-verified)]" />
              Verified ({metrics.verifiedUnits})
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-[2px] bg-[var(--accent-pending)]" />
              Pending ({metrics.pendingUnits})
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-[2px] bg-[var(--accent-discrepancy)]" />
              Discrepancy ({metrics.discrepancyUnits})
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-[2px] bg-[var(--accent-critical)]" />
              Critical ({metrics.criticalUnits})
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-[2px] border border-dashed border-[var(--accent-discrepancy)]" />
              Missing ({metrics.missingUnits})
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-[2px] bg-[var(--accent-evidence)]" />
              Duplicate ({metrics.duplicateUnits})
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {snapshot.lgas.map((lga) => {
            const units = snapshot.pollingUnits.filter((u) => u.lgaId === lga.id);
            return (
              <div
                key={lga.id}
                className="rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5 space-y-2.5"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[var(--text-primary)]">{lga.name}</span>
                  <span className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
                    {units.filter((u) => u.verificationStatus === 'verified').length}/{units.length} verified
                  </span>
                </div>
                <div className="grid grid-cols-5 sm:grid-cols-7 gap-1.5">
                  {units.map((pu) => {
                    const st = heatmapTileStyle(pu.verificationStatus);
                    const unitNum = pu.code.split('/').pop() ?? pu.id;
                    return (
                      <button
                        key={pu.id}
                        type="button"
                        onMouseEnter={() => setHoveredUnit(pu)}
                        onFocus={() => setHoveredUnit(pu)}
                        onClick={() => setInspectedUnitId(pu.id)}
                        title={`${pu.code} · ${pu.name} (${st.label})`}
                        aria-label={`${pu.code} ${pu.name}, status ${st.label}`}
                        className={`rounded-[4px] py-1.5 px-1 text-center font-mono-tabular text-[10px] font-semibold transition-transform hover:scale-105 ${
                          pu.verificationStatus === 'missing' ? 'border-dashed' : ''
                        }`}
                        style={{
                          backgroundColor: st.bg,
                          border: `1px ${pu.verificationStatus === 'missing' ? 'dashed' : 'solid'} ${st.border}`,
                          color: st.text,
                        }}
                      >
                        {unitNum}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        {hoveredUnit && (
          <div className="rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="font-mono-tabular font-semibold text-[var(--accent-evidence)]">
                {hoveredUnit.code}
              </span>
              <span className="font-medium text-[var(--text-primary)]">{hoveredUnit.name}</span>
              <span className="text-[var(--text-muted)]">
                {getLgaName(hoveredUnit.lgaId)} · {getWardName(hoveredUnit.wardId)}
              </span>
              <StatusBadge status={hoveredUnit.verificationStatus} />
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setInspectedUnitId(hoveredUnit.id)}
                className="text-xs font-medium text-[var(--accent-evidence)] hover:underline"
              >
                Inspect Custody
              </button>
              <Link
                href={`/result-history/${hoveredUnit.id}`}
                className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-verified)] hover:underline"
              >
                <span>Result History</span>
                <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
              </Link>
            </div>
          </div>
        )}
      </section>

      {/* Claim-Reconstructed Candidate Tallies */}
      <section className="surface-card rounded-[8px] p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="font-serif-display text-2xl text-[var(--text-primary)]">
              Reconstructed Tallies vs. Ward Collation
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Independent sum of active polling unit claims compared against ward collation records
            </p>
          </div>
          <DemoDataLabel />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[var(--border-hairline)] text-[var(--text-muted)]">
                <th className="py-2 pr-3 font-medium">Candidate</th>
                <th className="py-2 px-3 font-medium">Party</th>
                <th className="py-2 px-3 font-medium text-right">PU Verified Claims</th>
                <th className="py-2 px-3 font-medium text-right">Ward Collation</th>
                <th className="py-2 pl-3 font-medium text-right">Net Variance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)]">
              {candidateComparison.map((row) => (
                <tr key={row.candidate.id} className="hover:bg-[var(--bg-raised)]/40">
                  <td className="py-2.5 pr-3 font-medium text-[var(--text-primary)] whitespace-nowrap">
                    {row.candidate.fullName}
                  </td>
                  <td className="py-2.5 px-3 font-mono-tabular text-[var(--text-muted)]">
                    {row.candidate.partyCode}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono-tabular text-[var(--text-primary)]">
                    {formatNumberEn(row.pollingUnitTotal)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono-tabular text-[var(--text-primary)]">
                    {formatNumberEn(row.wardCollationTotal)}
                  </td>
                  <td
                    className={`py-2.5 pl-3 text-right font-mono-tabular font-semibold ${
                      row.variance !== 0
                        ? 'text-[var(--accent-discrepancy)]'
                        : 'text-[var(--text-muted)]'
                    }`}
                  >
                    {row.variance > 0 ? `+${row.variance}` : row.variance}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-[11px] text-[var(--text-muted)] pt-1 border-t border-[var(--border-hairline)]">
          Note: Ward Collation excludes PU KR/03/07/030 (missing Form EC8B) and includes +100
          flagged variance on Candidate A at PU KR/01/02/006.
        </p>
      </section>

      {/* Seeded Forensic Scenarios & Polling Unit Ledger */}
      <section className="surface-card rounded-[8px] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-serif-display text-2xl text-[var(--text-primary)]">
              Forensic Trace Ledger
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Select any polling unit row to inspect SHA-256 document chains and append-only claims
            </p>
          </div>

          <div
            role="group"
            aria-label="Filter polling units"
            className="flex flex-wrap items-center gap-1 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-raised)] p-1"
          >
            {[
              { key: 'scenarios', label: '6 Key Scenarios' },
              { key: 'all', label: `All Units (${metrics.totalPollingUnits})` },
              { key: 'verified', label: `Verified (${metrics.verifiedUnits})` },
              { key: 'discrepancy', label: `Discrepancy (${metrics.discrepancyUnits})` },
              { key: 'critical', label: `Critical (${metrics.criticalUnits})` },
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() =>
                  setStatusFilter(tab.key as 'all' | 'scenarios' | VerificationStatus)
                }
                className={`px-3 py-1.5 text-xs font-medium rounded-[4px] transition-colors whitespace-nowrap ${
                  statusFilter === tab.key
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-hairline)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[var(--border-hairline)] text-[var(--text-muted)]">
                <th className="py-2.5 pr-3 font-medium">Unit Code</th>
                <th className="py-2.5 px-3 font-medium">Polling Unit & Jurisdiction</th>
                <th className="py-2.5 px-3 font-medium">Primary EC8A Hash</th>
                <th className="py-2.5 px-3 font-medium text-right">Accredited</th>
                <th className="py-2.5 px-3 font-medium">Status</th>
                <th className="py-2.5 pl-3 font-medium text-right">Inspect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)]">
              {filteredUnits.map((pu) => {
                const doc = getPrimaryDocForUnit(pu.id);
                return (
                  <tr
                    key={pu.id}
                    onClick={() => setInspectedUnitId(pu.id)}
                    className="cursor-pointer hover:bg-[var(--bg-raised)]/60 transition-colors"
                  >
                    <td className="py-3 pr-3 font-mono-tabular text-[var(--text-primary)] whitespace-nowrap">
                      {pu.code}
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-medium text-[var(--text-primary)]">{pu.name}</div>
                      <div className="text-[11px] text-[var(--text-muted)]">
                        {getLgaName(pu.lgaId)} · {getWardName(pu.wardId)}
                        {pu.scenarioLabel ? ` · ${pu.scenarioLabel}` : ''}
                      </div>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      {doc ? (
                        <HashChip hash={doc.sha256Hash} />
                      ) : (
                        <span className="text-[var(--text-muted)]">Not uploaded</span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-tabular text-[var(--text-primary)]">
                      {formatNumberEn(pu.accreditedVoters)}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <StatusBadge status={pu.verificationStatus} />
                    </td>
                    <td className="py-3 pl-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setInspectedUnitId(pu.id);
                        }}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-evidence)] hover:underline"
                      >
                        <span>Trace</span>
                        <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
