'use client';

import React, { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ArrowLeft, ArrowRight, CheckCircle2, Compass, X } from 'lucide-react';
import { useETrace } from './Providers';
import { getTourById } from '@/lib/academy/tours';

interface SpotlightRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

export function TourOverlay() {
  const pathname = usePathname();
  const shouldReduceMotion = useReducedMotion();
  const {
    isHydrated,
    activeTourId,
    activeTourStepIndex,
    nextTourStep,
    prevTourStep,
    stopTour,
  } = useETrace();
  const reduceMotion = isHydrated && Boolean(shouldReduceMotion);

  const tour = activeTourId ? getTourById(activeTourId) : undefined;
  const step = tour?.steps[activeTourStepIndex];

  const [targetRect, setTargetRect] = useState<SpotlightRect | null>(null);
  const [viewport, setViewport] = useState({ width: 1280, height: 800 });

  useEffect(() => {
    if (!step) {
      queueMicrotask(() => setTargetRect(null));
      return;
    }

    let cancelled = false;
    let pollTimer: number | null = null;
    let attempts = 0;

    const measureTarget = () => {
      if (cancelled) return;
      setViewport({ width: window.innerWidth, height: window.innerHeight });

      if (pathname !== step.route) {
        setTargetRect(null);
        return;
      }

      const el = document.querySelector(step.selector) as HTMLElement | null;
      if (el) {
        const rect = el.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          const pad = 8;
          setTargetRect({
            top: Math.max(4, rect.top - pad),
            left: Math.max(4, rect.left - pad),
            width: Math.min(window.innerWidth - 8, rect.width + pad * 2),
            height: Math.min(window.innerHeight - 8, rect.height + pad * 2),
          });
          return;
        }
      }

      if (attempts < 28) {
        attempts += 1;
        pollTimer = window.setTimeout(measureTarget, 120);
      } else {
        setTargetRect(null);
      }
    };

    const scrollAndMeasure = () => {
      if (pathname === step.route) {
        const el = document.querySelector(step.selector) as HTMLElement | null;
        if (el) {
          el.scrollIntoView({
            block: 'center',
            inline: 'nearest',
            behavior: shouldReduceMotion ? 'auto' : 'smooth',
          });
        }
      }
      measureTarget();
    };

    const initTimer = window.setTimeout(scrollAndMeasure, 120);

    const handleReflow = () => measureTarget();
    window.addEventListener('resize', handleReflow);
    window.addEventListener('scroll', handleReflow, true);

    return () => {
      cancelled = true;
      window.clearTimeout(initTimer);
      if (pollTimer !== null) window.clearTimeout(pollTimer);
      window.removeEventListener('resize', handleReflow);
      window.removeEventListener('scroll', handleReflow, true);
    };
  }, [step, pathname, shouldReduceMotion]);

  useEffect(() => {
    if (!tour) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        stopTour();
      } else if (e.key === 'ArrowRight') {
        nextTourStep();
      } else if (e.key === 'ArrowLeft' && activeTourStepIndex > 0) {
        prevTourStep();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [tour, activeTourStepIndex, nextTourStep, prevTourStep, stopTour]);

  if (!tour || !step) return null;

  const isLastStep = activeTourStepIndex === tour.steps.length - 1;
  const isMobile = viewport.width < 640;

  // Compute desktop card coordinates safely within viewport
  const cardWidth = Math.min(368, viewport.width - 32);
  let cardTop = Math.max(24, viewport.height / 2 - 120);
  let cardLeft = Math.max(16, (viewport.width - cardWidth) / 2);

  if (!isMobile && targetRect) {
    const gap = 16;
    const estHeight = 230;
    const preferRight =
      step.placement === 'right' &&
      targetRect.left + targetRect.width + gap + cardWidth <= viewport.width - 16;
    const preferLeft =
      step.placement === 'left' && targetRect.left - gap - cardWidth >= 16;
    const spaceBelow = viewport.height - (targetRect.top + targetRect.height) - gap;
    const spaceAbove = targetRect.top - gap;

    if (preferRight) {
      cardLeft = targetRect.left + targetRect.width + gap;
      cardTop = Math.min(
        Math.max(16, targetRect.top),
        viewport.height - estHeight - 16
      );
    } else if (preferLeft) {
      cardLeft = targetRect.left - cardWidth - gap;
      cardTop = Math.min(
        Math.max(16, targetRect.top),
        viewport.height - estHeight - 16
      );
    } else if (spaceBelow >= estHeight || spaceBelow >= spaceAbove) {
      cardTop = Math.min(
        targetRect.top + targetRect.height + gap,
        viewport.height - estHeight - 16
      );
      cardLeft = Math.min(
        Math.max(16, targetRect.left),
        viewport.width - cardWidth - 16
      );
    } else {
      cardTop = Math.max(16, targetRect.top - estHeight - gap);
      cardLeft = Math.min(
        Math.max(16, targetRect.left),
        viewport.width - cardWidth - 16
      );
    }
  }

  const spotlightPath = targetRect
    ? `M0,0 H${viewport.width} V${viewport.height} H0 Z M${targetRect.left},${targetRect.top} H${
        targetRect.left + targetRect.width
      } V${targetRect.top + targetRect.height} H${targetRect.left} Z`
    : `M0,0 H${viewport.width} V${viewport.height} H0 Z`;

  return (
    <AnimatePresence>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`${tour.title}: ${step.title}`}
        className="fixed inset-0 z-50 pointer-events-auto"
      >
        {/* Spotlight Backdrop */}
        <svg
          aria-hidden="true"
          className="fixed inset-0 w-full h-full pointer-events-auto"
          onClick={stopTour}
        >
          <path
            d={spotlightPath}
            fill="rgba(6, 9, 13, 0.74)"
            fillRule="evenodd"
          />
        </svg>

        {/* Highlight Ring */}
        {targetRect && (
          <div
            aria-hidden="true"
            className="fixed pointer-events-none rounded-[8px] border-2 border-[var(--accent-verified)] shadow-[0_0_0_4px_rgba(52,211,168,0.18)] transition-all duration-200"
            style={{
              top: targetRect.top,
              left: targetRect.left,
              width: targetRect.width,
              height: targetRect.height,
            }}
          />
        )}

        {/* Coach-mark Card */}
        <motion.div
          key={step.id}
          initial={reduceMotion ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduceMotion ? undefined : { opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={(e) => e.stopPropagation()}
          style={
            isMobile
              ? {
                  left: 12,
                  right: 12,
                  bottom: 16,
                }
              : {
                  top: cardTop,
                  left: cardLeft,
                  width: cardWidth,
                }
          }
          className="fixed z-50 rounded-[10px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:p-5 shadow-2xl space-y-3"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-[11px] font-mono-tabular text-[var(--accent-verified)]">
                <Compass className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {tour.title} · Step {activeTourStepIndex + 1} of {tour.steps.length}
                </span>
              </div>
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                {step.title}
              </h3>
            </div>
            <button
              type="button"
              onClick={stopTour}
              aria-label="Skip guided tour"
              className="rounded-[4px] p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-raised)] shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <p className="text-xs text-[var(--text-muted)] leading-relaxed">
            {step.body}
          </p>

          <div className="pt-2 border-t border-[var(--border-hairline)] flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={stopTour}
              className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] px-2 py-1"
            >
              Skip tour
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={prevTourStep}
                disabled={activeTourStepIndex === 0}
                className="inline-flex items-center gap-1 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] disabled:opacity-40 hover:bg-[var(--bg-raised)]"
              >
                <ArrowLeft className="w-3 h-3" aria-hidden="true" />
                Back
              </button>
              <button
                type="button"
                onClick={nextTourStep}
                className="inline-flex items-center gap-1 rounded-[6px] bg-[var(--accent-verified)] text-[#0A0E13] px-3 py-1.5 text-xs font-semibold hover:opacity-90"
              >
                {isLastStep ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    Finish
                  </>
                ) : (
                  <>
                    Next
                    <ArrowRight className="w-3 h-3" aria-hidden="true" />
                  </>
                )}
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
