'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  BookOpen,
  Compass,
  GraduationCap,
  HelpCircle,
  Play,
  Sparkles,
  X,
} from 'lucide-react';
import { useETrace } from './Providers';
import { resolveScreenHelp } from '@/lib/academy/glossary';
import { GUIDED_TOURS } from '@/lib/academy/tours';
import { getLessonById } from '@/lib/academy/lessons';

export function ContextualHelpDrawer() {
  const pathname = usePathname();
  const shouldReduceMotion = useReducedMotion();
  const { startTour, practiceMode, togglePracticeMode, replayWelcome, isHydrated } = useETrace();
  const reduceMotion = isHydrated && Boolean(shouldReduceMotion);
  const [open, setOpen] = useState(false);

  const screenHelp = resolveScreenHelp(pathname);
  const lesson = getLessonById(screenHelp.recommendedLessonId);

  return (
    <>
      {/* Floating Help Button */}
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open contextual help and guided tours"
        title="Screen help, tours, and glossary"
        className="print:hidden fixed bottom-4 right-4 z-30 inline-flex items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)]/95 backdrop-blur-sm px-3 py-2 text-xs font-medium text-[var(--text-primary)] shadow-lg hover:bg-[var(--bg-raised)] hover:border-[var(--accent-evidence)]/60 transition-colors"
      >
        <HelpCircle className="w-4 h-4 text-[var(--accent-evidence)]" aria-hidden="true" />
        <span className="hidden sm:inline">Help</span>
      </button>

      {/* Slide-over Help Drawer */}
      <AnimatePresence>
        {open && (
          <div
            className="fixed inset-0 z-50 bg-black/55 flex justify-end"
            onClick={() => setOpen(false)}
          >
            <motion.aside
              initial={reduceMotion ? false : { x: 320, opacity: 0.7 }}
              animate={{ x: 0, opacity: 1 }}
              exit={reduceMotion ? undefined : { x: 320, opacity: 0 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              aria-label="Contextual Screen Help"
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md h-full bg-[var(--bg-surface)] border-l border-[var(--border-hairline)] flex flex-col overflow-hidden"
            >
              <div className="px-5 py-4 border-b border-[var(--border-hairline)] flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <HelpCircle
                    className="w-4 h-4 text-[var(--accent-evidence)]"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="text-[10px] font-mono-tabular uppercase tracking-wider text-[var(--text-muted)]">
                      Contextual Guide
                    </p>
                    <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                      {screenHelp.screenTitle}
                    </h2>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close help drawer"
                  className="rounded-[6px] p-1.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-raised)]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-5 space-y-5">
                {/* What this screen is for */}
                <section className="rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-raised)]/40 p-4 space-y-2.5">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    What this screen does
                  </h3>
                  <p className="text-xs text-[var(--text-primary)] leading-relaxed">
                    {screenHelp.explanation}
                  </p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        startTour(screenHelp.recommendedTourId);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-[6px] bg-[var(--accent-verified)] text-[#0A0E13] px-3 py-1.5 text-xs font-semibold hover:opacity-90"
                    >
                      <Play className="w-3.5 h-3.5" aria-hidden="true" />
                      Start screen tour
                    </button>
                    {lesson && (
                      <Link
                        href={`/academy/${lesson.id}`}
                        onClick={() => setOpen(false)}
                        className="inline-flex items-center gap-1.5 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-raised)]"
                      >
                        <GraduationCap className="w-3.5 h-3.5 text-[var(--accent-evidence)]" aria-hidden="true" />
                        Lesson: {lesson.title}
                      </Link>
                    )}
                  </div>
                </section>

                {/* Safe Practice Mode Quick Toggle */}
                <section className="rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-[var(--accent-discrepancy)]" />
                      <h3 className="text-xs font-semibold text-[var(--text-primary)]">
                        Practice Sandbox
                      </h3>
                    </div>
                    <span className="text-[11px] font-mono-tabular text-[var(--text-muted)]">
                      {practiceMode ? 'Active' : 'Off'}
                    </span>
                  </div>
                  <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                    Try uploading files, reviewing AI figures, and opening investigations using isolated training data. Nothing touches your live audit log.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      void togglePracticeMode();
                    }}
                    className={`w-full rounded-[6px] border px-3 py-1.5 text-xs font-medium transition-colors ${
                      practiceMode
                        ? 'border-[var(--accent-discrepancy)]/50 bg-[var(--accent-discrepancy)]/15 text-[var(--accent-discrepancy)]'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:bg-[var(--bg-raised)]'
                    }`}
                  >
                    {practiceMode ? 'Exit Practice Mode' : 'Enter Practice Mode'}
                  </button>
                </section>

                {/* All Guided Tours */}
                <section className="space-y-2.5">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    Guided Interactive Tours
                  </h3>
                  <div className="space-y-2">
                    {GUIDED_TOURS.map((tour) => (
                      <button
                        key={tour.id}
                        type="button"
                        onClick={() => {
                          setOpen(false);
                          startTour(tour.id);
                        }}
                        className="w-full text-left rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-raised)] p-3 transition-colors space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5">
                            <Compass className="w-3.5 h-3.5 text-[var(--accent-verified)]" />
                            {tour.title}
                          </span>
                          <span className="text-[10px] font-mono-tabular text-[var(--text-muted)] shrink-0">
                            {tour.durationLabel}
                          </span>
                        </div>
                        <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                          {tour.description}
                        </p>
                      </button>
                    ))}
                  </div>
                </section>

                {/* Academy and Glossary Links */}
                <section className="pt-2 border-t border-[var(--border-hairline)] grid grid-cols-2 gap-2">
                  <Link
                    href="/academy"
                    onClick={() => setOpen(false)}
                    className="rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-raised)] p-2.5 text-xs font-medium text-[var(--text-primary)] flex items-center gap-1.5"
                  >
                    <GraduationCap className="w-3.5 h-3.5 text-[var(--accent-verified)]" />
                    Academy Hub
                  </Link>
                  <Link
                    href="/academy/glossary"
                    onClick={() => setOpen(false)}
                    className="rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-raised)] p-2.5 text-xs font-medium text-[var(--text-primary)] flex items-center gap-1.5"
                  >
                    <BookOpen className="w-3.5 h-3.5 text-[var(--accent-evidence)]" />
                    Glossary
                  </Link>
                </section>

                <div className="text-center">
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      replayWelcome();
                    }}
                    className="text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)] underline"
                  >
                    Replay welcome setup modal
                  </button>
                </div>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
