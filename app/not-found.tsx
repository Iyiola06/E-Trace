import Link from 'next/link';
import { ArrowLeft, Compass, Search } from 'lucide-react';
import { ETraceLogo } from '@/components/etrace/ui';

export default function NotFound() {
  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] flex items-center justify-center p-6">
      <div className="surface-card rounded-[10px] p-6 sm:p-10 max-w-lg w-full space-y-6">
        <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-4">
          <ETraceLogo />
          <span className="font-mono-tabular text-xs text-[var(--text-muted)]">
            HTTP 404
          </span>
        </div>

        <div className="space-y-2">
          <h1 className="font-serif-display text-3xl text-[var(--text-primary)]">
            Record or route not found
          </h1>
          <p className="text-xs sm:text-sm text-[var(--text-muted)] leading-relaxed">
            The requested E-TRACE page, document ID, or polling unit route does not exist in this workspace. E-TRACE never invents missing records.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/overview"
            className="inline-flex items-center gap-1.5 rounded-[6px] bg-[var(--accent-verified)] text-[#0A0E13] px-4 py-2 text-xs font-semibold hover:opacity-90"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Open Overview</span>
          </Link>
          <Link
            href="/evidence-vault"
            className="inline-flex items-center gap-1.5 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-4 py-2 text-xs font-medium text-[var(--text-primary)]"
          >
            <Search className="w-3.5 h-3.5 text-[var(--accent-evidence)]" aria-hidden="true" />
            <span>Evidence Vault</span>
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            <Compass className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Landing Page</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
