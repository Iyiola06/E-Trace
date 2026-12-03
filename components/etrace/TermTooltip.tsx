'use client';

import React, { useEffect, useId, useRef, useState } from 'react';
import Link from 'next/link';
import { BookOpen, Info, X } from 'lucide-react';
import { GLOSSARY_MAP } from '@/lib/academy/glossary';

export function TermTooltip({
  termId,
  label,
}: {
  termId: string;
  label?: string;
}) {
  const term = GLOSSARY_MAP[termId];
  const [open, setOpen] = useState(false);
  const popoverId = useId();
  const wrapperRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    window.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  if (!term) return null;

  return (
    <span ref={wrapperRef} className="relative inline-flex items-center align-middle">
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOpen((prev) => !prev);
        }}
        aria-expanded={open}
        aria-controls={popoverId}
        aria-label={`Explain term: ${label || term.term}`}
        title={`What does "${term.term}" mean?`}
        className="inline-flex items-center justify-center rounded-full p-0.5 ml-1 text-[var(--text-muted)] hover:text-[var(--accent-evidence)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-evidence)] transition-colors"
      >
        <Info className="w-3.5 h-3.5" aria-hidden="true" />
      </button>

      {open && (
        <div
          id={popoverId}
          role="dialog"
          aria-label={term.term}
          onClick={(e) => e.stopPropagation()}
          className="fixed sm:absolute left-4 right-4 sm:left-0 sm:right-auto bottom-4 sm:bottom-auto sm:top-full sm:mt-2 z-50 sm:w-80 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5 shadow-xl text-left space-y-2"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="text-[10px] font-mono-tabular uppercase tracking-wider text-[var(--accent-evidence)]">
                Plain-English Term
              </span>
              <h4 className="text-xs font-semibold text-[var(--text-primary)] mt-0.5">
                {term.term}
              </h4>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close term explanation"
              className="rounded-[4px] p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-raised)]"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <p className="text-xs text-[var(--text-primary)] leading-relaxed font-normal">
            {term.shortDefinition}
          </p>

          <p className="text-[11px] text-[var(--text-muted)] leading-relaxed font-normal">
            {term.plainExplanation}
          </p>

          <div className="pt-2 border-t border-[var(--border-hairline)] flex items-center justify-between gap-2 text-[11px]">
            <Link
              href={`/academy/${term.relatedLessonId}`}
              onClick={() => setOpen(false)}
              className="inline-flex items-center gap-1 text-[var(--accent-verified)] hover:underline font-medium"
            >
              <BookOpen className="w-3 h-3" />
              Related lesson
            </Link>
            <Link
              href={`/academy/glossary?term=${encodeURIComponent(term.id)}`}
              onClick={() => setOpen(false)}
              className="text-[var(--accent-evidence)] hover:underline font-medium"
            >
              Full glossary
            </Link>
          </div>
        </div>
      )}
    </span>
  );
}
