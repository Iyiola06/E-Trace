'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { animate, useReducedMotion } from 'motion/react';
import {
  Check,
  Copy,
  Eye,
  FileBadge2,
  Fingerprint,
  Lock,
  Paperclip,
  Scale,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import {
  AccessLevel,
  AuditLog,
  SourceClassification,
  VerificationStatus,
} from '@/lib/data/types';
import { verifyAuditLogChain } from '@/lib/data/crypto';
import { formatNumberEn } from '@/lib/data/format';

export function ETraceLogo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 select-none">
      <span
        aria-hidden="true"
        className="flex flex-col justify-center gap-[3px] w-5 h-5"
      >
        <span className="block h-[2.5px] w-3 bg-[var(--accent-verified)] rounded-[1px]" />
        <span className="block h-[2.5px] w-4 bg-[var(--text-primary)] rounded-[1px]" />
        <span className="block h-[2.5px] w-5 bg-[var(--text-muted)] rounded-[1px]" />
      </span>
      {!compact && (
        <span className="font-serif-display text-xl tracking-tight text-[var(--text-primary)] leading-none">
          E-TRACE
        </span>
      )}
    </span>
  );
}

export function SlimDisclaimerBanner() {
  return (
    <div
      role="note"
      aria-label="Independence Notice"
      className="print:hidden w-full border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-1.5 text-center"
    >
      <p className="mx-auto max-w-[1280px] flex items-center justify-center gap-2 text-xs text-[var(--text-muted)]">
        <Scale className="w-3.5 h-3.5 shrink-0 text-[var(--accent-evidence)]" aria-hidden="true" />
        <span>
          Independent verification platform. Findings are investigative leads, not official declarations.
        </span>
      </p>
    </div>
  );
}

export function FingerprintDisclaimerBanner() {
  return (
    <div
      role="note"
      aria-label="Fingerprint Authenticity Notice"
      className="rounded-[8px] border border-[var(--accent-evidence-border)] bg-[var(--accent-evidence-bg)] px-4 py-3 flex items-start sm:items-center gap-3"
    >
      <Fingerprint
        className="w-4 h-4 shrink-0 text-[var(--accent-evidence)] mt-0.5 sm:mt-0"
        aria-hidden="true"
      />
      <p className="text-xs text-[var(--text-primary)] leading-relaxed">
        A fingerprint proves a file has not changed since registration. It does not prove the original document is authentic.
      </p>
    </div>
  );
}

export function DemoDataLabel({ className = '' }: { className?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent-discrepancy)] ${className}`}
    >
      <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>Demo data, not real results</span>
    </span>
  );
}

export function HashChip({
  hash,
  label,
}: {
  hash: string;
  label?: string;
}) {
  const [copied, setCopied] = useState(false);
  const truncated =
    hash.length > 18 ? `${hash.slice(0, 8)}...${hash.slice(-8)}` : hash;

  const handleCopy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(hash);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  return (
    <span className="inline-flex items-center gap-1.5 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-2 py-0.5 font-mono-tabular text-[11px] text-[var(--text-muted)] whitespace-nowrap">
      {label && <span className="text-[var(--text-muted)] opacity-75">{label}</span>}
      <span title={hash} className="text-[var(--text-primary)]">
        {truncated}
      </span>
      <button
        type="button"
        onClick={handleCopy}
        aria-label={copied ? 'Hash copied to clipboard' : `Copy SHA-256 hash ${truncated}`}
        className="inline-flex items-center justify-center rounded-[2px] p-0.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
      >
        {copied ? (
          <Check className="w-3 h-3 text-[var(--accent-verified)]" aria-hidden="true" />
        ) : (
          <Copy className="w-3 h-3" aria-hidden="true" />
        )}
      </button>
    </span>
  );
}

const STATUS_META: Record<
  VerificationStatus,
  { label: string; colorVar: string; bgVar: string; borderVar: string }
> = {
  verified: {
    label: 'Verified',
    colorVar: 'var(--accent-verified)',
    bgVar: 'var(--accent-verified-bg)',
    borderVar: 'var(--accent-verified-border)',
  },
  pending: {
    label: 'Pending',
    colorVar: 'var(--accent-pending)',
    bgVar: 'var(--accent-pending-bg)',
    borderVar: 'var(--accent-pending-border)',
  },
  discrepancy: {
    label: 'Discrepancy',
    colorVar: 'var(--accent-discrepancy)',
    bgVar: 'var(--accent-discrepancy-bg)',
    borderVar: 'var(--accent-discrepancy-border)',
  },
  critical: {
    label: 'Critical',
    colorVar: 'var(--accent-critical)',
    bgVar: 'var(--accent-critical-bg)',
    borderVar: 'var(--accent-critical-border)',
  },
  missing: {
    label: 'Missing Doc',
    colorVar: 'var(--accent-discrepancy)',
    bgVar: 'var(--accent-discrepancy-bg)',
    borderVar: 'var(--accent-discrepancy-border)',
  },
  duplicate: {
    label: 'Duplicate',
    colorVar: 'var(--accent-evidence)',
    bgVar: 'var(--accent-evidence-bg)',
    borderVar: 'var(--accent-evidence-border)',
  },
};

export function StatusBadge({ status }: { status: VerificationStatus }) {
  const meta = STATUS_META[status] || STATUS_META.pending;
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap shrink-0"
      style={{
        color: meta.colorVar,
        backgroundColor: meta.bgVar,
        border: `1px solid ${meta.borderVar}`,
      }}
    >
      <span
        aria-hidden="true"
        className="w-1.5 h-1.5 rounded-full shrink-0"
        style={{ backgroundColor: meta.colorVar }}
      />
      <span>{meta.label}</span>
    </span>
  );
}

export function SourceClassificationBadge({
  classification,
}: {
  classification: SourceClassification;
}) {
  if (classification === 'Official record') {
    return (
      <span
        className="inline-flex items-center gap-1.5 rounded-[4px] px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap shrink-0"
        style={{
          color: 'var(--accent-evidence)',
          backgroundColor: 'var(--accent-evidence-bg)',
          border: '1px solid var(--accent-evidence-border)',
        }}
      >
        <FileBadge2 className="w-3 h-3 shrink-0" aria-hidden="true" />
        <span>Official record</span>
      </span>
    );
  }
  if (classification === 'Observer submission') {
    return (
      <span
        className="inline-flex items-center gap-1.5 rounded-[4px] px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap shrink-0"
        style={{
          color: 'var(--accent-verified)',
          backgroundColor: 'var(--accent-verified-bg)',
          border: '1px solid var(--accent-verified-border)',
        }}
      >
        <Eye className="w-3 h-3 shrink-0" aria-hidden="true" />
        <span>Observer submission</span>
      </span>
    );
  }
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-[4px] px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap shrink-0"
      style={{
        color: 'var(--accent-discrepancy)',
        backgroundColor: 'var(--accent-discrepancy-bg)',
        border: '1px solid var(--accent-discrepancy-border)',
      }}
    >
      <Paperclip className="w-3 h-3 shrink-0" aria-hidden="true" />
      <span>Supporting evidence</span>
    </span>
  );
}

export function AccessLevelBadge({ level }: { level: AccessLevel }) {
  if (level === 'Public') {
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--text-muted)] whitespace-nowrap">
        <span>Public</span>
      </span>
    );
  }
  return (
    <span
      className="inline-flex items-center gap-1 rounded-[4px] px-1.5 py-0.5 text-[11px] font-medium whitespace-nowrap"
      style={{
        color:
          level === 'Confidential'
            ? 'var(--accent-critical)'
            : 'var(--accent-discrepancy)',
        backgroundColor:
          level === 'Confidential'
            ? 'var(--accent-critical-bg)'
            : 'var(--accent-discrepancy-bg)',
        border: `1px solid ${
          level === 'Confidential'
            ? 'var(--accent-critical-border)'
            : 'var(--accent-discrepancy-border)'
        }`,
      }}
    >
      <Lock className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
      <span>{level}</span>
    </span>
  );
}

export function ChainIntegrityIndicator({ logs }: { logs: AuditLog[] }) {
  const result = useMemo(() => verifyAuditLogChain(logs), [logs]);

  return (
    <div
      className="inline-flex items-center gap-2 rounded-[6px] px-3 py-1.5 text-xs font-medium whitespace-nowrap"
      style={{
        color: result.valid ? 'var(--accent-verified)' : 'var(--accent-critical)',
        backgroundColor: result.valid
          ? 'var(--accent-verified-bg)'
          : 'var(--accent-critical-bg)',
        border: `1px solid ${
          result.valid
            ? 'var(--accent-verified-border)'
            : 'var(--accent-critical-border)'
        }`,
      }}
    >
      {result.valid ? (
        <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      ) : (
        <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      )}
      <span>
        {result.valid
          ? `Chain integrity: valid (${result.checkedCount} entries)`
          : `Chain integrity: invalid (${result.brokenEntryId})`}
      </span>
    </div>
  );
}

export function CountUpNumber({
  value,
  className = '',
  suffix = '',
}: {
  value: number;
  className?: string;
  suffix?: string;
}) {
  const shouldReduceMotion = useReducedMotion();
  const [displayValue, setDisplayValue] = useState(value);

  useEffect(() => {
    if (shouldReduceMotion) {
      return;
    }
    const controls = animate(0, value, {
      duration: 0.65,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (latest) => setDisplayValue(Math.round(latest)),
    });
    return () => controls.stop();
  }, [value, shouldReduceMotion]);

  const renderedValue = shouldReduceMotion ? value : displayValue;

  return (
    <span className={`tabular-nums ${className}`}>
      {formatNumberEn(renderedValue)}
      {suffix}
    </span>
  );
}
