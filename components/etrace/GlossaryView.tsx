'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, BookOpen, GraduationCap, Search } from 'lucide-react';
import { GLOSSARY_TERMS } from '@/lib/academy/glossary';
import { getLessonById } from '@/lib/academy/lessons';

export function GlossaryView({ initialQuery = '' }: { initialQuery?: string }) {
  const [query, setQuery] = useState(initialQuery);

  const filteredTerms = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return GLOSSARY_TERMS;
    return GLOSSARY_TERMS.filter(
      (t) =>
        t.id.toLowerCase().includes(q) ||
        t.term.toLowerCase().includes(q) ||
        t.shortDefinition.toLowerCase().includes(q) ||
        t.plainExplanation.toLowerCase().includes(q) ||
        t.workedExample.toLowerCase().includes(q)
    );
  }, [query]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/academy"
          className="inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          Back to Academy Hub
        </Link>

        <div className="relative w-full sm:w-80">
          <Search
            className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search SHA-256, claim, supersede, NDPA..."
            aria-label="Search glossary terms"
            className="w-full rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] pl-8 pr-3 py-2 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)]/70"
          />
        </div>
      </div>

      {filteredTerms.length === 0 ? (
        <div className="surface-card rounded-[10px] p-8 text-center text-xs text-[var(--text-muted)]">
          No glossary entries matched &ldquo;{query}&rdquo;. Clear the search box to view all plain-English terms.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredTerms.map((entry) => {
            const relatedLesson = getLessonById(entry.relatedLessonId);
            return (
              <article
                key={entry.id}
                className="surface-card rounded-[10px] p-5 space-y-3 flex flex-col justify-between"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-serif-display text-2xl text-[var(--text-primary)]">
                      {entry.term}
                    </h2>
                    <BookOpen
                      className="w-4 h-4 text-[var(--accent-evidence)] shrink-0"
                      aria-hidden="true"
                    />
                  </div>
                  <p className="text-xs font-medium text-[var(--text-primary)] leading-relaxed">
                    {entry.shortDefinition}
                  </p>
                  <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                    {entry.plainExplanation}
                  </p>
                  <div className="rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 space-y-1">
                    <span className="font-mono-tabular text-[10px] uppercase tracking-wider text-[var(--accent-verified)]">
                      Worked Example
                    </span>
                    <p className="text-[11px] text-[var(--text-primary)] leading-relaxed">
                      {entry.workedExample}
                    </p>
                  </div>
                </div>

                {relatedLesson && (
                  <div className="pt-2 border-t border-[var(--border-hairline)]">
                    <Link
                      href={`/academy/${relatedLesson.id}`}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent-evidence)] hover:underline"
                    >
                      <GraduationCap className="w-3.5 h-3.5" aria-hidden="true" />
                      Lesson: {relatedLesson.title}
                    </Link>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
