'use client';

import React from 'react';
import { AlertTriangle, RotateCw } from 'lucide-react';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-[#0A0E13] text-[#E8ECEF] flex items-center justify-center p-6 font-sans antialiased">
        <div className="max-w-md w-full rounded-[10px] border border-[#243040] bg-[#10161D] p-6 space-y-4">
          <div className="flex items-center gap-2 text-[#F2B33D]">
            <AlertTriangle className="w-5 h-5" aria-hidden="true" />
            <h1 className="text-lg font-semibold text-[#E8ECEF]">
              E-TRACE Root Recovery
            </h1>
          </div>
          <p className="text-xs text-[#8A98A8] leading-relaxed">
            A root layout exception occurred. Click reload below to restore the verification workspace.
          </p>
          {error.digest && (
            <p className="font-mono text-[11px] text-[#8A98A8]">
              Reference: {error.digest}
            </p>
          )}
          <button
            type="button"
            onClick={() => reset()}
            className="inline-flex items-center gap-1.5 rounded-[6px] bg-[#34D3A8] px-4 py-2 text-xs font-semibold text-[#0A0E13]"
          >
            <RotateCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Reload workspace</span>
          </button>
        </div>
      </body>
    </html>
  );
}
