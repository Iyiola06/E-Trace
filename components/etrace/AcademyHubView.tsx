'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  Compass,
  FlaskConical,
  GraduationCap,
  Play,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useETrace } from './Providers';
import { ACADEMY_LESSONS, ACADEMY_PATHS, getLessonById } from '@/lib/academy/lessons';
import { ACADEMY_BADGES, PRACTICE_MISSIONS } from '@/lib/academy/missions';
import { GUIDED_TOURS } from '@/lib/academy/tours';
import { AcademyCertificate, AcademyPath } from '@/lib/academy/types';
import { CertificateModal } from './CertificateModal';

export function AcademyHubView() {
  const {
    activeRole,
    activeReviewerName,
    learnerProgress,
    practiceMode,
    togglePracticeMode,
    completedMissionIds,
    issueCertificate,
    startTour,
  } = useETrace();

  const [previewCertificate, setPreviewCertificate] =
    useState<AcademyCertificate | null>(null);

  const totalLessons = ACADEMY_LESSONS.length;
  const completedLessonsCount = learnerProgress.completedLessonIds.length;
  const completionPct =
    totalLessons > 0 ? Math.round((completedLessonsCount / totalLessons) * 100) : 0;

  // Continue where left off: last active incomplete lesson, else first incomplete in role path or Start Here
  const recommendedPath =
    ACADEMY_PATHS.find((p) => p.roleTag === activeRole) ?? ACADEMY_PATHS[0];
  const continueLessonId =
    (learnerProgress.lastActiveLessonId &&
    !learnerProgress.completedLessonIds.includes(learnerProgress.lastActiveLessonId)
      ? learnerProgress.lastActiveLessonId
      : undefined) ||
    ACADEMY_PATHS[0].lessonIds.find(
      (id) => !learnerProgress.completedLessonIds.includes(id)
    ) ||
    recommendedPath.lessonIds.find(
      (id) => !learnerProgress.completedLessonIds.includes(id)
    ) ||
    ACADEMY_LESSONS[0].id;
  const continueLesson = getLessonById(continueLessonId) ?? ACADEMY_LESSONS[0];

  const getLessonStatus = (lessonId: string): 'Completed' | 'In progress' | 'Not started' => {
    if (learnerProgress.completedLessonIds.includes(lessonId)) return 'Completed';
    if ((learnerProgress.completedStepIds[lessonId]?.length ?? 0) > 0) return 'In progress';
    return 'Not started';
  };

  const handleGenerateAndOpenCert = (path: AcademyPath) => {
    issueCertificate(path.id, path.title);
    const existing = learnerProgress.certificates.find(
      (c) => c.pathId === path.id && c.role === activeRole
    );
    if (existing) {
      setPreviewCertificate(existing);
      return;
    }
    const codeSeed = `${activeReviewerName}:${activeRole}:${path.id}:${new Date()
      .toISOString()
      .slice(0, 10)}`;
    let hash = 2166136261;
    for (let i = 0; i < codeSeed.length; i++) {
      hash ^= codeSeed.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    const hexCode = (hash >>> 0).toString(16).toUpperCase().padStart(8, '0');
    setPreviewCertificate({
      id: `cert-${path.id}-preview`,
      pathId: path.id,
      pathTitle: path.title,
      learnerName: activeReviewerName,
      role: activeRole,
      issuedAt: new Date().toISOString(),
      verificationCode: `ETR-ACAD-2026-${hexCode}`,
    });
  };

  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const strokeOffset = circumference - (completionPct / 100) * circumference;

  return (
    <div className="space-y-6">
      {/* Welcoming Header + Progress Ring + Continue Card */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 surface-card rounded-[10px] p-5 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center gap-5">
          {/* Progress Ring */}
          <div className="relative w-24 h-24 shrink-0 flex items-center justify-center">
            <svg className="w-24 h-24 -rotate-90" viewBox="0 0 84 84" aria-hidden="true">
              <circle
                cx="42"
                cy="42"
                r={radius}
                fill="none"
                stroke="var(--border-hairline)"
                strokeWidth="7"
              />
              <circle
                cx="42"
                cy="42"
                r={radius}
                fill="none"
                stroke="var(--accent-verified)"
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={strokeOffset}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="font-mono-tabular text-lg font-semibold text-[var(--text-primary)]">
                {completionPct}%
              </span>
              <span className="text-[10px] text-[var(--text-muted)]">Done</span>
            </div>
          </div>

          <div className="space-y-2 flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-[4px] border border-[var(--accent-verified)]/40 bg-[var(--accent-verified)]/10 px-2 py-0.5 text-[11px] font-medium text-[var(--accent-verified)]">
                <GraduationCap className="w-3 h-3" aria-hidden="true" />
                {activeRole} Path Highlighted
              </span>
              <span className="rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 py-0.5 text-[11px] text-[var(--text-muted)]">
                Level: {learnerProgress.experienceLevel}
              </span>
            </div>
            <h2 className="font-serif-display text-2xl text-[var(--text-primary)]">
              Welcome, {activeReviewerName}
            </h2>
            <p className="text-xs text-[var(--text-muted)] leading-relaxed">
              Short, plain-English lessons designed to build real confidence. Every finding needs verifiable evidence, AI proposes while humans confirm, and missing documents are never invented.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1 text-xs font-mono-tabular text-[var(--text-primary)]">
              <span>
                {completedLessonsCount}/{totalLessons} lessons completed
              </span>
              <span className="text-[var(--text-muted)]">·</span>
              <span>{learnerProgress.earnedBadges.length}/{ACADEMY_BADGES.length} badges</span>
            </div>
          </div>
        </div>

        {/* Continue Where You Left Off */}
        <div className="lg:col-span-5 surface-raised rounded-[10px] p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div className="space-y-1.5">
            <p className="text-[11px] font-mono-tabular uppercase tracking-wider text-[var(--accent-evidence)]">
              Continue Where You Left Off
            </p>
            <h3 className="text-base font-semibold text-[var(--text-primary)]">
              {continueLesson.title}
            </h3>
            <p className="text-xs text-[var(--text-muted)] leading-relaxed">
              {continueLesson.summary}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-hairline)]">
            <span className="text-[11px] text-[var(--text-muted)] inline-flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" aria-hidden="true" />
              {continueLesson.durationMinutes} min · {continueLesson.difficulty}
            </span>
            <Link
              href={`/academy/${continueLesson.id}`}
              className="inline-flex items-center gap-1.5 rounded-[6px] bg-[var(--accent-verified)] text-[#0A0E13] px-3.5 py-2 text-xs font-semibold hover:opacity-90"
            >
              <Play className="w-3.5 h-3.5" aria-hidden="true" />
              {getLessonStatus(continueLesson.id) === 'In progress'
                ? 'Resume lesson'
                : 'Start lesson'}
            </Link>
          </div>
        </div>
      </section>

      {/* Practice Sandbox + Guided Tours + Plain-English Glossary */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Practice Mode & 4 Missions */}
        <div className="lg:col-span-7 surface-card rounded-[10px] p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <FlaskConical className="w-4 h-4 text-[var(--accent-discrepancy)]" />
                <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                  Practice Mode & Hands-On Missions
                </h2>
              </div>
              <p className="text-xs text-[var(--text-muted)]">
                Practice safely with an isolated copy of the ledger. Live data and the real audit log stay untouched.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void togglePracticeMode()}
              className={`rounded-[6px] px-3 py-1.5 text-xs font-semibold transition-colors ${
                practiceMode
                  ? 'bg-[var(--accent-discrepancy)] text-[#0A0E13]'
                  : 'border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:bg-[var(--bg-raised)]'
              }`}
            >
              {practiceMode ? 'Practice Mode Active' : 'Enter Practice Mode'}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {PRACTICE_MISSIONS.map((mission) => {
              const done =
                completedMissionIds.includes(mission.id) ||
                learnerProgress.earnedBadges.includes(mission.badgeId);
              return (
                <Link
                  key={mission.id}
                  href={mission.href}
                  onClick={() => {
                    if (!practiceMode) {
                      void togglePracticeMode();
                    }
                  }}
                  className={`rounded-[8px] border p-3.5 transition-colors space-y-1.5 ${
                    done
                      ? 'border-[var(--accent-verified)]/45 bg-[var(--accent-verified)]/10'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-raised)]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-semibold text-[var(--text-primary)]">
                      {mission.title}
                    </span>
                    {done && (
                      <CheckCircle2
                        className="w-4 h-4 text-[var(--accent-verified)] shrink-0"
                        aria-label="Mission completed"
                      />
                    )}
                  </div>
                  <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                    {mission.description}
                  </p>
                </Link>
              );
            })}
          </div>
        </div>

        {/* Interactive Tours + Glossary */}
        <div className="lg:col-span-5 surface-card rounded-[10px] p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Compass className="w-4 h-4 text-[var(--accent-verified)]" />
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Guided Screen Tours
              </h2>
            </div>
            <Link
              href="/academy/glossary"
              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-evidence)] hover:underline"
            >
              <BookOpen className="w-3.5 h-3.5" />
              Glossary
            </Link>
          </div>
          <div className="space-y-2">
            {GUIDED_TOURS.map((tour) => (
              <button
                key={tour.id}
                type="button"
                onClick={() => startTour(tour.id)}
                className="w-full text-left rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-raised)] px-3 py-2.5 flex items-center justify-between gap-3 transition-colors"
              >
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[var(--text-primary)] truncate">
                    {tour.title}
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)] truncate">
                    {tour.description}
                  </p>
                </div>
                <span className="font-mono-tabular text-[10px] text-[var(--accent-verified)] shrink-0">
                  {tour.durationLabel}
                </span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Role-Based Learning Paths */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-serif-display text-2xl text-[var(--text-primary)]">
              Learning Paths by Role
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Everyone is encouraged to complete Start Here first. Switching the Demo Role in the top bar highlights the matching track below.
            </p>
          </div>
        </div>

        <div className="space-y-4">
          {ACADEMY_PATHS.map((path) => {
            const isMatchingRole = path.roleTag === activeRole;
            const isStartHere = path.roleTag === 'Start Here';
            const pathCompletedCount = path.lessonIds.filter((id) =>
              learnerProgress.completedLessonIds.includes(id)
            ).length;
            const pathDone = pathCompletedCount === path.lessonIds.length;
            const existingCert = learnerProgress.certificates.find(
              (c) => c.pathId === path.id && c.role === activeRole
            );

            return (
              <div
                key={path.id}
                className={`surface-card rounded-[10px] p-5 space-y-4 ${
                  isMatchingRole
                    ? 'border-[var(--accent-verified)]/70 ring-1 ring-[var(--accent-verified)]/20'
                    : isStartHere
                    ? 'border-[var(--accent-evidence)]/45'
                    : ''
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1 max-w-2xl">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-semibold text-[var(--text-primary)]">
                        {path.title}
                      </h3>
                      {isStartHere && (
                        <span className="rounded-[4px] border border-[var(--accent-evidence)]/40 bg-[var(--accent-evidence)]/10 px-2 py-0.5 text-[10px] font-medium text-[var(--accent-evidence)]">
                          Recommended First
                        </span>
                      )}
                      {isMatchingRole && (
                        <span className="inline-flex items-center gap-1 rounded-[4px] border border-[var(--accent-verified)]/45 bg-[var(--accent-verified)]/15 px-2 py-0.5 text-[10px] font-semibold text-[var(--accent-verified)]">
                          <Sparkles className="w-3 h-3" aria-hidden="true" />
                          Active Role Track ({activeRole})
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[var(--text-muted)]">{path.subtitle}</p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono-tabular text-xs text-[var(--text-muted)]">
                      {pathCompletedCount}/{path.lessonIds.length} lessons
                    </span>
                    {pathDone && (
                      <button
                        type="button"
                        onClick={() => handleGenerateAndOpenCert(path)}
                        className="inline-flex items-center gap-1.5 rounded-[6px] bg-[var(--accent-verified)] text-[#0A0E13] px-3 py-1.5 text-xs font-semibold hover:opacity-90"
                      >
                        <Award className="w-3.5 h-3.5" aria-hidden="true" />
                        {existingCert ? 'View Certificate' : 'Claim Certificate'}
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {path.lessonIds.map((id) => {
                    const lesson = getLessonById(id);
                    if (!lesson) return null;
                    const status = getLessonStatus(lesson.id);
                    return (
                      <Link
                        key={`${path.id}-${lesson.id}`}
                        href={`/academy/${lesson.id}`}
                        className="rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-raised)] p-4 flex flex-col justify-between gap-3 transition-colors"
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-xs font-semibold text-[var(--text-primary)] leading-snug">
                              {lesson.title}
                            </span>
                            {status === 'Completed' && (
                              <CheckCircle2
                                className="w-4 h-4 text-[var(--accent-verified)] shrink-0"
                                aria-label="Completed"
                              />
                            )}
                          </div>
                          <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                            {lesson.summary}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-hairline)] text-[11px]">
                          <span className="text-[var(--text-muted)]">
                            {lesson.durationMinutes} min · {lesson.difficulty}
                          </span>
                          <span
                            className={`font-medium ${
                              status === 'Completed'
                                ? 'text-[var(--accent-verified)]'
                                : status === 'In progress'
                                ? 'text-[var(--accent-discrepancy)]'
                                : 'text-[var(--text-muted)]'
                            }`}
                          >
                            {status}
                          </span>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Badges & Certificates */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 surface-card rounded-[10px] p-5 space-y-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[var(--accent-verified)]" />
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Verification Badges
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {ACADEMY_BADGES.map((badge) => {
              const earned = learnerProgress.earnedBadges.includes(badge.id);
              return (
                <div
                  key={badge.id}
                  className={`rounded-[8px] border p-3.5 space-y-1.5 ${
                    earned
                      ? 'border-[var(--accent-verified)]/50 bg-[var(--accent-verified)]/10'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] opacity-75'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[var(--text-primary)]">
                      {badge.title}
                    </span>
                    <span
                      className={`text-[10px] font-mono-tabular uppercase ${
                        earned
                          ? 'text-[var(--accent-verified)] font-semibold'
                          : 'text-[var(--text-muted)]'
                      }`}
                    >
                      {earned ? 'Earned' : 'Locked'}
                    </span>
                  </div>
                  <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                    {badge.description}
                  </p>
                  <p className="text-[10px] text-[var(--text-muted)] pt-1 border-t border-[var(--border-hairline)]">
                    {badge.criteria}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5 surface-card rounded-[10px] p-5 space-y-3 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Award className="w-4 h-4 text-[var(--accent-evidence)]" />
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Certificates of Completion
              </h2>
            </div>
            <p className="text-xs text-[var(--text-muted)] leading-relaxed">
              Complete any learning path above to unlock a printable Paper-theme Certificate of Completion with your name, role track, and verification code.
            </p>

            {learnerProgress.certificates.length === 0 ? (
              <div className="rounded-[8px] border border-dashed border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 text-xs text-[var(--text-muted)]">
                No certificates issued yet for {activeReviewerName}. Complete all lessons in any track above to claim yours.
              </div>
            ) : (
              <div className="space-y-2">
                {learnerProgress.certificates.map((cert) => (
                  <div
                    key={cert.id}
                    className="rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[var(--text-primary)] truncate">
                        {cert.pathTitle}
                      </p>
                      <p className="font-mono-tabular text-[11px] text-[var(--accent-verified)]">
                        {cert.verificationCode}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPreviewCertificate(cert)}
                      className="rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-raised)] shrink-0"
                    >
                      Print View
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      <CertificateModal
        certificate={previewCertificate}
        onClose={() => setPreviewCertificate(null)}
      />
    </div>
  );
}
