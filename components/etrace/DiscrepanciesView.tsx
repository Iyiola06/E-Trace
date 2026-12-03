'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Filter,
  LayoutGrid,
  LayoutList,
  Scale,
  SearchCheck,
  SlidersHorizontal,
} from 'lucide-react';
import { useETrace } from './Providers';
import { CountUpNumber, DemoDataLabel } from './ui';
import { TermTooltip } from './TermTooltip';
import { ORDERED_STAGES, STAGE_LABELS } from '@/lib/verification/engine';
import { canPerformAction } from '@/lib/auth/permissions';
import {
  createDefaultRuleSet,
  VERIFICATION_RULES_CATALOG,
} from '@/lib/verification/rules';
import {
  DiscrepancyCategoryLabel,
  ElectionRuleSet,
  VerificationAlert,
  VerificationRuleId,
  VerificationSeverity,
} from '@/lib/verification/types';
import {
  ElectionStage,
  InvestigationStatusLabel,
  PollingUnit,
} from '@/lib/data/types';

const CATEGORIES: DiscrepancyCategoryLabel[] = [
  'Unexplained difference',
  'Aggregation mismatch',
  'Arithmetic mismatch',
  'Over-accreditation',
  'Missing record',
  'Duplicate document',
  'Timestamp inconsistency',
  'Conflicting sources',
];

const SEVERITIES: VerificationSeverity[] = ['High', 'Medium', 'Low'];

const STATUSES: InvestigationStatusLabel[] = [
  'Flagged',
  'Unexplained',
  'Under investigation',
  'Explained',
  'Closed',
];

function severityStyle(severity: VerificationSeverity) {
  if (severity === 'High') {
    return {
      color: 'var(--accent-critical)',
      bg: 'var(--accent-critical-bg)',
      border: 'var(--accent-critical-border)',
    };
  }
  if (severity === 'Medium') {
    return {
      color: 'var(--accent-discrepancy)',
      bg: 'var(--accent-discrepancy-bg)',
      border: 'var(--accent-discrepancy-border)',
    };
  }
  return {
    color: 'var(--accent-evidence)',
    bg: 'var(--accent-evidence-bg)',
    border: 'var(--accent-evidence-border)',
  };
}

function unitGridColor(
  pu: PollingUnit,
  alertsForUnit: VerificationAlert[]
): {
  bg: string;
  border: string;
  dot: string;
  label: string;
} {
  if (alertsForUnit.some((a) => a.severity === 'High' && a.status !== 'Explained' && a.status !== 'Closed')) {
    return {
      bg: 'var(--accent-critical-bg)',
      border: 'var(--accent-critical-border)',
      dot: 'var(--accent-critical)',
      label: 'High severity lead',
    };
  }
  if (alertsForUnit.length > 0 && alertsForUnit.some((a) => a.status !== 'Explained' && a.status !== 'Closed')) {
    return {
      bg: 'var(--accent-discrepancy-bg)',
      border: 'var(--accent-discrepancy-border)',
      dot: 'var(--accent-discrepancy)',
      label: 'Flagged variance',
    };
  }
  if (pu.verificationStatus === 'pending') {
    return {
      bg: 'var(--accent-pending-bg)',
      border: 'var(--accent-pending-border)',
      dot: 'var(--accent-pending)',
      label: 'Pending review',
    };
  }
  if (pu.verificationStatus === 'missing') {
    return {
      bg: 'var(--accent-discrepancy-bg)',
      border: 'var(--accent-discrepancy-border)',
      dot: 'var(--accent-discrepancy)',
      label: 'Missing document',
    };
  }
  if (pu.verificationStatus === 'duplicate') {
    return {
      bg: 'var(--accent-evidence-bg)',
      border: 'var(--accent-evidence-border)',
      dot: 'var(--accent-evidence)',
      label: 'Duplicate isolated',
    };
  }
  return {
    bg: 'var(--accent-verified-bg)',
    border: 'var(--accent-verified-border)',
    dot: 'var(--accent-verified)',
    label: 'Consistent',
  };
}

export function DiscrepanciesView() {
  const {
    snapshot,
    activeElectionId,
    activeRole,
    verificationAlerts,
    openInvestigationForAlert,
    updateElectionRuleSet,
  } = useETrace();

  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  const [rulesOpen, setRulesOpen] = useState(false);

  const [categoryFilter, setCategoryFilter] = useState<'all' | DiscrepancyCategoryLabel>('all');
  const [severityFilter, setSeverityFilter] = useState<'all' | VerificationSeverity>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | InvestigationStatusLabel>('all');
  const [stageFilter, setStageFilter] = useState<'all' | ElectionStage>('all');
  const [openedCases, setOpenedCases] = useState<Record<string, string>>({});

  const activeRuleSet: ElectionRuleSet = useMemo(
    () =>
      snapshot.ruleSets?.[activeElectionId] ??
      createDefaultRuleSet(activeElectionId),
    [snapshot.ruleSets, activeElectionId]
  );

  const canConfigureRules = canPerformAction(activeRole, 'configure_ruleset');
  const canOpenInvestigation = canPerformAction(activeRole, 'manage_investigation');

  const filteredAlerts = useMemo(() => {
    return verificationAlerts.filter((a) => {
      if (categoryFilter !== 'all' && a.category !== categoryFilter) return false;
      if (severityFilter !== 'all' && a.severity !== severityFilter) return false;
      if (statusFilter !== 'all' && a.status !== statusFilter) return false;
      if (stageFilter !== 'all' && a.affectedStage !== stageFilter) return false;
      return true;
    });
  }, [
    verificationAlerts,
    categoryFilter,
    severityFilter,
    statusFilter,
    stageFilter,
  ]);

  const highCount = verificationAlerts.filter((a) => a.severity === 'High').length;
  const unexplainedCount = verificationAlerts.filter(
    (a) => a.status === 'Unexplained' || a.status === 'Flagged'
  ).length;
  const underInvestigationCount = verificationAlerts.filter(
    (a) => a.status === 'Under investigation'
  ).length;

  const findExistingCaseForAlert = (alert: VerificationAlert): string | undefined => {
    if (openedCases[alert.id]) return openedCases[alert.id];
    const disc = snapshot.discrepancies.find(
      (d) =>
        d.pollingUnitId === alert.pollingUnitId &&
        d.affectedStage === alert.affectedStage
    );
    if (!disc) return undefined;
    return snapshot.investigations.find((i) => i.discrepancyId === disc.id)?.caseCode;
  };

  const handleOpenInvestigation = (alert: VerificationAlert) => {
    const inv = openInvestigationForAlert(alert);
    setOpenedCases((prev) => ({ ...prev, [alert.id]: inv.caseCode }));
  };

  const handleToggleRule = (ruleId: VerificationRuleId) => {
    const isDisabled = activeRuleSet.disabledRules.includes(ruleId);
    const nextDisabled = isDisabled
      ? activeRuleSet.disabledRules.filter((r) => r !== ruleId)
      : [...activeRuleSet.disabledRules, ruleId];
    updateElectionRuleSet({
      ...activeRuleSet,
      disabledRules: nextDisabled,
    });
  };

  return (
    <div className="space-y-6">
      {/* Persistent Neutrality Notice */}
      <div
        data-tour="disc-neutrality"
        role="note"
        aria-label="Investigative Neutrality Notice"
        className="rounded-[8px] border border-[var(--accent-evidence-border)] bg-[var(--accent-evidence-bg)] px-4 py-3 flex flex-wrap items-center justify-between gap-3"
      >
        <div className="flex items-start sm:items-center gap-2.5 text-xs text-[var(--text-primary)]">
          <Scale className="w-4 h-4 shrink-0 text-[var(--accent-evidence)] mt-0.5 sm:mt-0" aria-hidden="true" />
          <span className="font-medium">
            An anomaly is an investigative lead, not proof of wrongdoing.
          </span>
          <span className="text-[var(--text-muted)] hidden md:inline">
            · Deterministic ruleset v{activeRuleSet.ruleSetVersion} ({VERIFICATION_RULES_CATALOG.length - activeRuleSet.disabledRules.length} of {VERIFICATION_RULES_CATALOG.length} rules active)
          </span>
        </div>
        <DemoDataLabel />
      </div>

      {/* KPI Strip */}
      <section aria-label="Discrepancy Metrics" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="surface-card rounded-[8px] p-4 space-y-1">
          <p className="text-xs text-[var(--text-muted)]">Detected Verification Leads</p>
          <div className="font-serif-display text-3xl text-[var(--text-primary)]">
            <CountUpNumber value={verificationAlerts.length} />
          </div>
          <p className="text-[11px] font-mono-tabular text-[var(--text-muted)]">
            Ruleset v{activeRuleSet.ruleSetVersion}
          </p>
        </div>

        <div className="surface-card rounded-[8px] p-4 space-y-1">
          <p className="text-xs text-[var(--text-muted)] inline-flex items-center">
            <span>High Severity Leads</span>
            <TermTooltip termId="severity" />
          </p>
          <div className="font-serif-display text-3xl text-[var(--accent-critical)]">
            <CountUpNumber value={highCount} />
          </div>
          <p className="text-[11px] text-[var(--text-muted)]">
            Requires priority documentary review
          </p>
        </div>

        <div className="surface-card rounded-[8px] p-4 space-y-1">
          <p className="text-xs text-[var(--text-muted)]">Awaiting Documentation</p>
          <div className="font-serif-display text-3xl text-[var(--accent-discrepancy)]">
            <CountUpNumber value={unexplainedCount} />
          </div>
          <p className="text-[11px] text-[var(--text-muted)]">
            Flagged or Unexplained status
          </p>
        </div>

        <div className="surface-card rounded-[8px] p-4 space-y-1">
          <p className="text-xs text-[var(--text-muted)]">Under Investigation</p>
          <div className="font-serif-display text-3xl text-[var(--accent-evidence)]">
            <CountUpNumber value={underInvestigationCount} />
          </div>
          <p className="text-[11px] text-[var(--text-muted)]">
            Assigned to active case review
          </p>
        </div>
      </section>

      {/* Toolbar: Filters, View Mode Switch & Ruleset Config Toggle */}
      <section data-tour="disc-filters" className="surface-card rounded-[8px] p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
            <Filter className="w-3.5 h-3.5 text-[var(--accent-evidence)]" aria-hidden="true" />
            <span>Filter Verification Alerts</span>
            <span className="font-mono-tabular text-[var(--text-muted)] font-normal">
              ({filteredAlerts.length} shown)
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center">
              <button
                type="button"
                data-tour="disc-ruleset-btn"
                onClick={() => setRulesOpen((o) => !o)}
                className={`inline-flex items-center gap-1.5 rounded-[6px] border px-3 py-1.5 text-xs font-medium transition-colors ${
                  rulesOpen
                    ? 'border-[var(--accent-evidence)] bg-[var(--accent-evidence-bg)] text-[var(--accent-evidence)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-raised)] text-[var(--text-primary)] hover:bg-[var(--border-hairline)]/40'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Ruleset v{activeRuleSet.ruleSetVersion}</span>
              </button>
              <TermTooltip termId="ruleSetVersion" />
            </div>

            <div
              role="group"
              aria-label="Discrepancies view mode"
              className="inline-flex rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-0.5"
            >
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`inline-flex items-center gap-1.5 rounded-[4px] px-2.5 py-1 text-xs font-medium transition-colors ${
                  viewMode === 'list'
                    ? 'bg-[var(--bg-raised)] text-[var(--text-primary)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                <LayoutList className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Alert List</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`inline-flex items-center gap-1.5 rounded-[4px] px-2.5 py-1 text-xs font-medium transition-colors ${
                  viewMode === 'grid'
                    ? 'bg-[var(--bg-raised)] text-[var(--text-primary)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
                <span>LGA &amp; Ward Grid</span>
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <label className="space-y-1 text-xs">
            <span className="text-[var(--text-muted)]">Category / Type</span>
            <select
              aria-label="Filter by category"
              value={categoryFilter}
              onChange={(e) =>
                setCategoryFilter(e.target.value as 'all' | DiscrepancyCategoryLabel)
              }
              className="w-full rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
            >
              <option value="all">All categories</option>
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1 text-xs">
            <span className="text-[var(--text-muted)]">Severity</span>
            <select
              aria-label="Filter by severity"
              value={severityFilter}
              onChange={(e) =>
                setSeverityFilter(e.target.value as 'all' | VerificationSeverity)
              }
              className="w-full rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
            >
              <option value="all">All severities</option>
              {SEVERITIES.map((sev) => (
                <option key={sev} value={sev}>
                  {sev}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1 text-xs">
            <span className="text-[var(--text-muted)]">Investigation Status</span>
            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as 'all' | InvestigationStatusLabel)
              }
              className="w-full rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
            >
              <option value="all">All statuses</option>
              {STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1 text-xs">
            <span className="text-[var(--text-muted)]">Affected Stage</span>
            <select
              aria-label="Filter by stage"
              value={stageFilter}
              onChange={(e) =>
                setStageFilter(e.target.value as 'all' | ElectionStage)
              }
              className="w-full rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
            >
              <option value="all">All stages</option>
              {ORDERED_STAGES.map((st) => (
                <option key={st} value={st}>
                  {STAGE_LABELS[st]}
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* Configurable Election Ruleset Panel */}
        {rulesOpen && (
          <div className="pt-4 border-t border-[var(--border-hairline)] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                  {activeRuleSet.name} (v{activeRuleSet.ruleSetVersion})
                </h3>
                <p className="text-xs text-[var(--text-muted)]">
                  Configurable thresholds and rule activation for {activeElectionId}. Changes immediately re-evaluate the deterministic engine and log to the audit chain.
                </p>
              </div>
              {canConfigureRules && (
                <button
                  type="button"
                  onClick={() => updateElectionRuleSet(createDefaultRuleSet(activeElectionId))}
                  className="rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-2.5 py-1 text-xs text-[var(--text-primary)] hover:bg-[var(--border-hairline)]/40"
                >
                  Restore Defaults
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="surface-raised rounded-[6px] p-3 space-y-1 text-xs">
                <span className="block text-[var(--text-muted)]">
                  Arithmetic Tolerance (votes)
                </span>
                <input
                  type="number"
                  min={0}
                  max={500}
                  disabled={!canConfigureRules}
                  value={activeRuleSet.maxArithmeticTolerance}
                  onChange={(e) =>
                    updateElectionRuleSet({
                      ...activeRuleSet,
                      maxArithmeticTolerance: Math.max(0, Number(e.target.value) || 0),
                    })
                  }
                  className="w-full rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 py-1 font-mono-tabular text-xs text-[var(--text-primary)]"
                />
              </label>

              <label className="surface-raised rounded-[6px] p-3 space-y-1 text-xs">
                <span className="block text-[var(--text-muted)]">
                  Manual Accreditation Margin
                </span>
                <input
                  type="number"
                  min={0}
                  max={500}
                  disabled={!canConfigureRules}
                  value={activeRuleSet.allowManualAccreditationMargin}
                  onChange={(e) =>
                    updateElectionRuleSet({
                      ...activeRuleSet,
                      allowManualAccreditationMargin: Math.max(
                        0,
                        Number(e.target.value) || 0
                      ),
                    })
                  }
                  className="w-full rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 py-1 font-mono-tabular text-xs text-[var(--text-primary)]"
                />
              </label>

              <label className="surface-raised rounded-[6px] p-3 flex items-center justify-between gap-2 text-xs">
                <span className="text-[var(--text-muted)]">
                  Require Electronic Upload Mirror
                </span>
                <input
                  type="checkbox"
                  disabled={!canConfigureRules}
                  checked={activeRuleSet.requireElectronicUploadMirror}
                  onChange={(e) =>
                    updateElectionRuleSet({
                      ...activeRuleSet,
                      requireElectronicUploadMirror: e.target.checked,
                    })
                  }
                />
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {VERIFICATION_RULES_CATALOG.map((rule) => {
                const enabled = !activeRuleSet.disabledRules.includes(rule.ruleId);
                return (
                  <div
                    key={rule.ruleId}
                    className="surface-raised rounded-[6px] p-3 flex items-start justify-between gap-3"
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-mono-tabular font-semibold text-[var(--text-primary)]">
                          {rule.ruleId}
                        </span>
                        <span className="text-[11px] text-[var(--text-muted)]">
                          · {rule.category}
                        </span>
                      </div>
                      <p className="text-[11px] text-[var(--text-muted)] leading-snug">
                        {rule.description}
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      aria-label={`Toggle rule ${rule.ruleId}`}
                      disabled={!canConfigureRules}
                      checked={enabled}
                      onChange={() => handleToggleRule(rule.ruleId)}
                      className="mt-1 shrink-0"
                    />
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* VIEW 1: Detailed Alert List */}
      {viewMode === 'list' ? (
        <section aria-label="Verification Alerts List" className="space-y-4">
          {filteredAlerts.length === 0 ? (
            <div className="surface-card rounded-[8px] p-8 text-center space-y-2">
              <CheckCircle2
                className="w-6 h-6 text-[var(--accent-verified)] mx-auto"
                aria-hidden="true"
              />
              <p className="text-sm font-medium text-[var(--text-primary)]">
                No discrepancies match the selected filters
              </p>
              <p className="text-xs text-[var(--text-muted)]">
                Adjust filter criteria or inspect the LGA &amp; Ward grid for unit-level verification status.
              </p>
            </div>
          ) : (
            filteredAlerts.map((alert, alertIndex) => {
              const sev = severityStyle(alert.severity);
              const existingCaseCode = findExistingCaseForAlert(alert);

              return (
                <article
                  key={alert.id}
                  className="surface-card rounded-[8px] p-5 space-y-4"
                >
                  {/* Header Row */}
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1 flex-1 min-w-[240px]">
                      <div className="flex flex-wrap items-center gap-2 text-[11px]">
                        <span
                          className="inline-flex items-center gap-1 rounded-[4px] px-2 py-0.5 font-semibold"
                          style={{
                            color: sev.color,
                            backgroundColor: sev.bg,
                            border: `1px solid ${sev.border}`,
                          }}
                        >
                          <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                          <span>{alert.severity} Severity</span>
                        </span>
                        <span className="font-mono-tabular text-[var(--accent-evidence)] font-semibold">
                          {alert.ruleId}
                        </span>
                        <span className="text-[var(--text-muted)]">·</span>
                        <span className="text-[var(--text-primary)] font-medium">
                          {alert.category}
                        </span>
                        <span className="text-[var(--text-muted)]">·</span>
                        <span className="text-[var(--text-muted)]">
                          Stage: {STAGE_LABELS[alert.affectedStage]}
                        </span>
                      </div>

                      <h2 className="font-serif-display text-xl sm:text-2xl text-[var(--text-primary)]">
                        {alert.title}
                      </h2>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <span className="rounded-full border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--text-primary)]">
                        Status: {alert.status}
                      </span>
                      <span className="rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 py-0.5 font-mono-tabular text-[11px] text-[var(--text-muted)]">
                        Confidence: {alert.confidenceLevel} ({Math.round(alert.confidenceScore * 100)}%)
                      </span>
                    </div>
                  </div>

                  {/* Structured Explanation Columns */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                    <div className="surface-raised rounded-[6px] p-3.5 space-y-1">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                        What Was Detected
                      </p>
                      <p className="text-[var(--text-primary)] leading-relaxed">
                        {alert.whatDetected}
                      </p>
                    </div>

                    <div className="surface-raised rounded-[6px] p-3.5 space-y-1">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                        Why Flagged (Rule v{alert.ruleSetVersion})
                      </p>
                      <p className="text-[var(--text-primary)] leading-relaxed">
                        {alert.whyFlagged}
                      </p>
                    </div>

                    <div className="surface-raised rounded-[6px] p-3.5 space-y-1">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                        Required Additional Evidence
                      </p>
                      <p className="text-[var(--text-primary)] leading-relaxed">
                        {alert.requiredEvidence}
                      </p>
                    </div>
                  </div>

                  {/* Compared Records & Action Footer */}
                  <div className="pt-3 border-t border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] text-[var(--text-muted)]">
                        Compared records:
                      </span>
                      {alert.comparedRecords.length === 0 ? (
                        <span className="text-xs text-[var(--text-muted)]">
                          No documentation available
                        </span>
                      ) : (
                        alert.comparedRecords.map((rec, idx) =>
                          rec.documentId ? (
                            <Link
                              key={`${alert.id}-rec-${idx}`}
                              href={`/evidence-vault/${rec.documentId}`}
                              className="inline-flex items-center gap-1 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-2 py-1 text-[11px] text-[var(--accent-evidence)] hover:bg-[var(--border-hairline)]/40"
                            >
                              <span>{rec.label}</span>
                              {rec.value !== undefined && (
                                <span className="font-mono-tabular font-semibold text-[var(--text-primary)]">
                                  ({rec.value})
                                </span>
                              )}
                              <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                            </Link>
                          ) : (
                            <span
                              key={`${alert.id}-rec-${idx}`}
                              className="inline-flex items-center gap-1 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-2 py-1 text-[11px] text-[var(--text-primary)]"
                            >
                              <span>{rec.label}</span>
                              {rec.value !== undefined && (
                                <span className="font-mono-tabular font-semibold">
                                  ({rec.value})
                                </span>
                              )}
                            </span>
                          )
                        )
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      {alert.pollingUnitId && (
                        <Link
                          href={`/result-history/${alert.pollingUnitId}`}
                          className="inline-flex items-center gap-1 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--border-hairline)]/40"
                        >
                          <span>Trace Result History</span>
                          <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                        </Link>
                      )}

                      {existingCaseCode ? (
                        <Link
                          href="/investigations"
                          data-tour={alertIndex === 0 ? 'disc-open-investigation' : undefined}
                          className="inline-flex items-center gap-1.5 rounded-[6px] border border-[var(--accent-verified-border)] bg-[var(--accent-verified-bg)] px-3 py-1.5 text-xs font-medium text-[var(--accent-verified)]"
                        >
                          <SearchCheck className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Case Open: {existingCaseCode}</span>
                        </Link>
                      ) : canOpenInvestigation ? (
                        <button
                          type="button"
                          data-tour={alertIndex === 0 ? 'disc-open-investigation' : undefined}
                          onClick={() => handleOpenInvestigation(alert)}
                          className="inline-flex items-center gap-1.5 rounded-[6px] border border-[var(--accent-discrepancy-border)] bg-[var(--accent-discrepancy-bg)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-discrepancy)] hover:opacity-90 transition-opacity"
                        >
                          <SearchCheck className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Open investigation</span>
                        </button>
                      ) : (
                        <span className="rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-3 py-1.5 text-[11px] text-[var(--text-muted)]">
                          Analyst role required to open case
                        </span>
                      )}
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </section>
      ) : (
        /* VIEW 2: Grid View by LGA and Ward Coloured by Status */
        <section aria-label="LGA and Ward Discrepancy Status Grid" className="space-y-6">
          {/* Legend */}
          <div className="surface-card rounded-[8px] px-4 py-3 flex flex-wrap items-center gap-4 text-xs text-[var(--text-muted)]">
            <span className="font-medium text-[var(--text-primary)]">Grid Status Key:</span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-[2px] bg-[var(--accent-verified)]" />
              <span>Consistent</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-[2px] bg-[var(--accent-discrepancy)]" />
              <span>Flagged / Missing Doc</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-[2px] bg-[var(--accent-critical)]" />
              <span>High Severity Lead</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-[2px] bg-[var(--accent-pending)]" />
              <span>Pending Review</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-[2px] bg-[var(--accent-evidence)]" />
              <span>Duplicate Isolated</span>
            </span>
          </div>

          {snapshot.lgas.map((lga) => {
            const wards = snapshot.wards.filter((w) => w.lgaId === lga.id);
            return (
              <div key={lga.id} className="surface-card rounded-[8px] p-5 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-3">
                  <div>
                    <h2 className="font-serif-display text-2xl text-[var(--text-primary)]">
                      {lga.name} LGA
                    </h2>
                    <p className="text-xs text-[var(--text-muted)] font-mono-tabular">
                      Code {lga.code} · {wards.length} Wards
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                  {wards.map((ward) => {
                    const units = snapshot.pollingUnits.filter((u) => u.wardId === ward.id);
                    const wardAlerts = verificationAlerts.filter((a) => a.wardId === ward.id);
                    return (
                      <div
                        key={ward.id}
                        className="surface-raised rounded-[6px] p-4 space-y-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h3 className="text-xs font-semibold text-[var(--text-primary)]">
                              {ward.name}
                            </h3>
                            <p className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
                              {ward.code} · {units.length} units
                            </p>
                          </div>
                          {wardAlerts.length > 0 && (
                            <span className="rounded-[4px] bg-[var(--accent-discrepancy-bg)] border border-[var(--accent-discrepancy-border)] px-1.5 py-0.5 font-mono-tabular text-[10px] font-semibold text-[var(--accent-discrepancy)]">
                              {wardAlerts.length} lead{wardAlerts.length === 1 ? '' : 's'}
                            </span>
                          )}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {units.map((pu) => {
                            const alertsForUnit = verificationAlerts.filter(
                              (a) => a.pollingUnitId === pu.id
                            );
                            const style = unitGridColor(pu, alertsForUnit);
                            return (
                              <Link
                                key={pu.id}
                                href={`/result-history/${pu.id}`}
                                className="rounded-[4px] p-2.5 transition-opacity hover:opacity-90 space-y-1"
                                style={{
                                  backgroundColor: style.bg,
                                  border: `1px solid ${style.border}`,
                                }}
                                title={`${pu.name} (${style.label})`}
                              >
                                <div className="flex items-center justify-between gap-1">
                                  <span className="font-mono-tabular text-[10px] font-semibold text-[var(--text-primary)]">
                                    {pu.code}
                                  </span>
                                  <span
                                    className="w-2 h-2 rounded-full shrink-0"
                                    style={{ backgroundColor: style.dot }}
                                    aria-hidden="true"
                                  />
                                </div>
                                <p className="text-[11px] font-medium text-[var(--text-primary)] truncate">
                                  {pu.name}
                                </p>
                                <p className="text-[10px] text-[var(--text-muted)] truncate">
                                  {alertsForUnit.length > 0
                                    ? `${alertsForUnit.length} alert${alertsForUnit.length === 1 ? '' : 's'} · ${alertsForUnit[0].status}`
                                    : style.label}
                                </p>
                              </Link>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </section>
      )}
    </div>
  );
}
