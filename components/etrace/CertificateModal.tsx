'use client';

import React from 'react';
import { Award, Printer, ShieldCheck, X } from 'lucide-react';
import { AcademyCertificate } from '@/lib/academy/types';

export function CertificateModal({
  certificate,
  onClose,
}: {
  certificate: AcademyCertificate | null;
  onClose: () => void;
}) {
  if (!certificate) return null;

  const formattedDate = new Date(certificate.issuedAt).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Certificate of Completion"
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4 overflow-y-auto print:static print:bg-white print:p-0"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl space-y-3 print:max-w-none print:w-full"
      >
        {/* Top Action Strip (hidden on print) */}
        <div className="flex items-center justify-between gap-3 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-2.5 print:hidden">
          <div className="flex items-center gap-2 text-xs text-[var(--text-primary)]">
            <Award className="w-4 h-4 text-[var(--accent-verified)]" aria-hidden="true" />
            <span className="font-medium">Paper-Theme Completion Certificate</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-[6px] bg-[var(--accent-verified)] text-[#0A0E13] px-3 py-1.5 text-xs font-semibold hover:opacity-90"
            >
              <Printer className="w-3.5 h-3.5" aria-hidden="true" />
              Print or Save PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close certificate"
              className="rounded-[6px] border border-[var(--border-hairline)] p-1.5 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable Paper-Theme Certificate Sheet */}
        <div className="rounded-[10px] border-2 border-[#D9D4C7] bg-[#F5F2EA] p-4 sm:p-6 text-[#14181D] shadow-2xl print:shadow-none print:border print:rounded-none">
          <div className="rounded-[6px] border border-[#D9D4C7] bg-[#FFFFFF] p-6 sm:p-10 space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#D9D4C7] pb-5">
              <div className="space-y-1">
                <p className="font-mono-tabular text-[11px] uppercase tracking-[0.18em] text-[#0E8A68] font-semibold">
                  E-TRACE Academy
                </p>
                <h2 className="font-serif-display text-3xl sm:text-4xl text-[#14181D] tracking-tight">
                  Certificate of Completion
                </h2>
              </div>
              <div className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#0E8A68]/30 bg-[#0E8A68]/10 px-3 py-1 text-[11px] font-medium text-[#0E8A68]">
                <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                Verified Academy Record
              </div>
            </div>

            <div className="space-y-3 py-2">
              <p className="text-xs uppercase tracking-widest text-[#5A6572]">
                This certifies that
              </p>
              <p className="font-serif-display text-3xl sm:text-4xl text-[#14181D]">
                {certificate.learnerName}
              </p>
              <p className="text-sm text-[#5A6572] leading-relaxed max-w-2xl">
                has completed the <strong className="text-[#14181D]">{certificate.pathTitle}</strong> curriculum for the <strong className="text-[#14181D]">{certificate.role}</strong> role track in E-TRACE (Electoral Traceability, Reconstruction and Accountability for Complete Elections).
              </p>
            </div>

            <div className="rounded-[6px] border border-[#D9D4C7] bg-[#F5F2EA] p-4 text-xs text-[#14181D] leading-relaxed">
              Core standard upheld: every election result has a traceable history, every documented alteration requires supporting evidence, AI proposals require human confirmation, and anomalies are treated strictly as investigative leads rather than proof.
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-[#D9D4C7] text-xs">
              <div>
                <p className="text-[10px] uppercase tracking-wider text-[#5A6572]">
                  Role Track
                </p>
                <p className="font-medium text-[#14181D] mt-0.5">{certificate.role}</p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wider text-[#5A6572]">
                  Date Issued
                </p>
                <p className="font-mono-tabular text-[#14181D] mt-0.5">
                  {formattedDate}
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wider text-[#5A6572]">
                  Verification Code
                </p>
                <p className="font-mono-tabular font-semibold text-[#0E8A68] mt-0.5">
                  {certificate.verificationCode}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
