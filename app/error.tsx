'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { AlertTriangle, ArrowLeft, RotateCw } from 'lucide-react';
import { ETraceLogo } from '@/components/etrace/ui';

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('E-TRACE route boundary caught error:', error);
  }, [error]);

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] flex items-center justify-center p-6">
      <div className="surface-card rounded-[10px] p-6 sm:p-8 max-w-lg w-full space-y-5">
        <div className="flex items-center justify-between gap-3 border-b border-[var(--border-hairline)] pb-4">
          <ETraceLogo />
          <span className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
            Recovery Boundary
          </span>
        </div>

        <div className="flex items-start gap-3">
          <AlertTriangle
            className="w-5 h-5 text-[var(--accent-discrepancy)] shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <div className="space-y-1.5">
            <h1 className="font-serif-display text-2xl text-[var(--text-primary)]">
              Workspace display interrupted
            </h1>
            <p className="text-xs text-[var(--text-muted)] leading-relaxed">
              An unexpected error occurred while rendering this view. Your underlying evidence records and audit ledger remain intact in local storage.
            </p>
            {error.digest && (
              <p className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
                Reference: {error.digest}
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            onClick={() => reset()}
            className="inline-flex items-center gap-1.5 rounded-[6px] bg-[var(--accent-verified)] text-[#0A0E13] px-4 py-2 text-xs font-semibold hover:opacity-90"
          >
            <RotateCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Try again</span>
          </button>
          <Link
            href="/overview"
            className="inline-flex items-center gap-1.5 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-4 py-2 text-xs font-medium text-[var(--text-primary)]"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Return to Overview</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
