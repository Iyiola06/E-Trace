'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Compass, GraduationCap, ShieldCheck } from 'lucide-react';
import { useETrace } from './Providers';
import { AcademyExperienceLevel } from '@/lib/academy/types';
import { Role } from '@/lib/data/types';

const ROLES: Role[] = [
  'Evidence Collector',
  'Verification Analyst',
  'Independent Auditor',
  'Super Administrator',
  'Public User',
];

const LEVELS: Array<{
  level: AcademyExperienceLevel;
  description: string;
}> = [
  {
    level: 'Novice',
    description: 'New to election monitoring and digital verification. Plain English first.',
  },
  {
    level: 'Intermediate',
    description: 'Familiar with result sheets or collation, learning E-TRACE workflows.',
  },
  {
    level: 'Experienced',
    description: 'Forensic analyst or auditor. Just show me where the tools live.',
  },
];

export function WelcomeModal() {
  const router = useRouter();
  const shouldReduceMotion = useReducedMotion();
  const {
    isHydrated,
    sessionUser,
    practiceMode,
    activeRole,
    setActiveRole,
    learnerProgress,
    saveWelcomeChoice,
    startTour,
    activeTourId,
  } = useETrace();
  const reduceMotion = isHydrated && Boolean(shouldReduceMotion);

  const [selectedLevel, setSelectedLevel] = useState<AcademyExperienceLevel>(
    learnerProgress.experienceLevel || 'Novice'
  );

  if (!isHydrated || learnerProgress.welcomeCompleted || activeTourId) {
    return null;
  }

  const handleAction = (choice: 'tour' | 'academy' | 'skip') => {
    saveWelcomeChoice(selectedLevel, choice);
    if (choice === 'tour') {
      startTour('tour-app-shell');
    } else if (choice === 'academy') {
      router.push('/academy');
    }
  };

  return (
    <AnimatePresence>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="welcome-etrace-title"
        className="fixed inset-0 z-50 bg-black/70 backdrop-blur-[2px] flex items-center justify-center p-4"
      >
        <motion.div
          initial={reduceMotion ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22 }}
          className="w-full max-w-xl rounded-[10px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-7 space-y-5 shadow-2xl max-h-[90vh] overflow-y-auto"
        >
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 rounded-[4px] border border-[var(--accent-verified)]/40 bg-[var(--accent-verified)]/10 px-2.5 py-0.5 text-[11px] font-medium text-[var(--accent-verified)]">
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
              Independent Verification Platform
            </div>
            <h2
              id="welcome-etrace-title"
              className="font-serif-display text-2xl sm:text-3xl text-[var(--text-primary)] tracking-tight"
            >
              Welcome to E-TRACE
            </h2>
            <p className="text-xs sm:text-sm text-[var(--text-muted)] leading-relaxed">
              Every election figure here has a traceable history. E-TRACE is not an official results authority, and anomalies are treated as investigative leads rather than proof. Tell us your focus so we can tailor your workspace.
            </p>
          </div>

          {/* Step 1: Role (only when no real account assigns it) */}
          {(!sessionUser || practiceMode) && (
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-[var(--text-primary)]">
              1. Which role matches your work today?
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {ROLES.map((role) => {
                const active = activeRole === role;
                return (
                  <button
                    key={role}
                    type="button"
                    onClick={() => setActiveRole(role)}
                    className={`text-left rounded-[6px] border px-3 py-2 text-xs transition-colors ${
                      active
                        ? 'border-[var(--accent-verified)] bg-[var(--accent-verified)]/10 text-[var(--text-primary)] font-semibold'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {role}
                  </button>
                );
              })}
            </div>
          </div>
          )}

          {/* Step 2: Experience Level */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-[var(--text-primary)]">
              How familiar are you with electoral verification?
            </label>
            <div className="space-y-2">
              {LEVELS.map((item) => {
                const active = selectedLevel === item.level;
                return (
                  <button
                    key={item.level}
                    type="button"
                    onClick={() => setSelectedLevel(item.level)}
                    className={`w-full text-left rounded-[6px] border px-3.5 py-2.5 transition-colors ${
                      active
                        ? 'border-[var(--accent-evidence)] bg-[var(--accent-evidence)]/10'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-raised)]'
                    }`}
                  >
                    <p className="text-xs font-semibold text-[var(--text-primary)]">
                      {item.level}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                      {item.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Actions */}
          <div className="pt-3 border-t border-[var(--border-hairline)] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <button
              type="button"
              onClick={() => handleAction('skip')}
              className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] px-2 py-1.5 text-center sm:text-left"
            >
              Skip for now
            </button>

            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => handleAction('academy')}
                className="inline-flex items-center gap-1.5 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-raised)]"
              >
                <GraduationCap className="w-3.5 h-3.5 text-[var(--accent-evidence)]" aria-hidden="true" />
                Start the Academy
              </button>
              <button
                type="button"
                onClick={() => handleAction('tour')}
                className="inline-flex items-center gap-1.5 rounded-[6px] bg-[var(--accent-verified)] text-[#0A0E13] px-4 py-2 text-xs font-semibold hover:opacity-90"
              >
                <Compass className="w-3.5 h-3.5" aria-hidden="true" />
                Take the 2 minute tour
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
