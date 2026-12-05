'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { MotionConfig } from 'motion/react';
import { etraceRepo, RegisterEvidenceInput } from '@/lib/data/repository';
import {
  ClaimField,
  ElectionStage,
  Election,
  NewElectionInput,
  ETraceSnapshot,
  ExtractedFigure,
  Investigation,
  InvestigationStatusLabel,
  ResultDocument,
  Role,
  VerificationReport,
  VerificationStatus,
} from '@/lib/data/types';
import {
  DocumentReviewSession,
} from '@/lib/data/extraction';
import { createSeedSnapshot } from '@/lib/data/seed';
import { runVerificationEngine } from '@/lib/verification/engine';
import { scopeSnapshot } from '@/lib/data/scope';
import { fetchLedger, pushLedger, uploadEvidenceBlob, signOut as signOutRequest, type SessionUser } from '@/lib/data/syncClient';
import { enqueueCapture, listCaptures, removeCapture, updateCapture, type QueuedCapture } from '@/lib/data/offlineQueue';
import { ElectionRuleSet, VerificationAlert } from '@/lib/verification/types';
import {
  AcademyBadgeId,
  AcademyExperienceLevel,
  LearnerProgress,
} from '@/lib/academy/types';
import { PRACTICE_MISSIONS } from '@/lib/academy/missions';
import { getTourById } from '@/lib/academy/tours';

export type ThemeMode = 'ink' | 'paper';

const DEFAULT_REVIEWER_FOR_ROLE: Record<Role, string> = {
  'Super Administrator': 'Adaeze Nwosu',
  'Evidence Collector': 'Ibrahim Musa',
  'Verification Analyst': 'Tunde Adeyemi',
  'Independent Auditor': 'Prof. Samuel Osei',
  'Public User': 'Public Observer',
};

interface AppContextValue {
  theme: ThemeMode;
  toggleTheme: () => void;
  setTheme: (mode: ThemeMode) => void;
  activeRole: Role;
  setActiveRole: (role: Role) => void;
  activeReviewerName: string;
  setActiveReviewerName: (name: string) => void;
  activeElectionId: string;
  setActiveElectionId: (id: string) => void;
  createElection: (input: NewElectionInput) => Election;
  setElectionArchived: (id: string, archived: boolean) => void;
  deleteElection: (id: string) => void;
  allElections: Election[];
  sessionUser: SessionUser | null;
  syncStatus: 'local' | 'idle' | 'saving' | 'saved' | 'error' | 'offline';
  syncMessage: string | null;
  signOutUser: () => Promise<void>;
  isOnline: boolean;
  queuedCaptures: QueuedCapture[];
  /** Registers evidence. Returns the document if it reached the server now, or null if it was queued for later. */
  captureEvidence: (input: RegisterEvidenceInput) => Promise<ResultDocument | null>;
  syncQueueNow: () => Promise<void>;
  discardQueuedCapture: (id: string) => Promise<void>;
  snapshot: ETraceSnapshot;
  isHydrated: boolean;
  inspectedUnitId: string | null;
  setInspectedUnitId: (id: string | null) => void;
  resetDemoData: () => Promise<void>;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  appendClaim: (claim: Omit<ExtractedFigure, 'id' | 'recordedAt'>) => void;
  registerEvidenceDocument: (input: RegisterEvidenceInput) => Promise<ResultDocument>;
  updateDocumentStatus: (
    documentId: string,
    status: VerificationStatus,
    note?: string
  ) => void;
  recordFingerprintVerification: (
    documentId: string,
    result: 'match' | 'mismatch'
  ) => void;
  redactEvidence: (documentId: string, reason: string) => Promise<string | null>;
  logDocumentAction: (
    documentId: string,
    action: 'DOCUMENT_VIEWED' | 'DOCUMENT_DOWNLOADED',
    detail?: string
  ) => void;
  logEvidencePackageExport: (exportedCount: number) => void;
  saveReviewSession: (session: DocumentReviewSession) => void;
  submitFieldReview: (params: {
    documentId: string;
    fieldId: string;
    reviewerName?: string;
    reviewerRole?: Role;
    action: 'confirm' | 'edit' | 'accept_as_read' | 'reject';
    proposedValue: string | number | null;
    reason?: string;
  }) => string;
  correctConfirmedField: (params: {
    documentId: string;
    fieldId: string;
    reviewerName?: string;
    reviewerRole?: Role;
    newValue: string | number;
    reason: string;
  }) => void;
  verificationAlerts: VerificationAlert[];
  updateUnitInvestigationStatus: (
    pollingUnitId: string,
    status: InvestigationStatusLabel,
    note?: string
  ) => void;
  openInvestigationForAlert: (alert: VerificationAlert) => Investigation;
  updateInvestigationNote: (
    investigationId: string,
    summaryNote: string,
    status: Investigation['status']
  ) => void;
  createInvestigationFromDiscrepancy: (params: {
    discrepancyId: string;
    assignedAnalystId?: string;
    assignedAnalystName?: string;
    initialNote?: string;
  }) => Investigation;
  assignInvestigationAnalyst: (
    investigationId: string,
    analystId: string,
    analystName: string
  ) => void;
  attachInvestigationDocument: (investigationId: string, documentId: string) => void;
  addInvestigationQuestion: (investigationId: string, question: string) => void;
  toggleInvestigationQuestion: (investigationId: string, questionId: string) => void;
  recordAuditorSignOff: (params: {
    investigationId: string;
    findings: string;
    status: 'approved' | 'flagged_further';
  }) => void;
  generateVerificationReport: (params: {
    targetType: 'polling_unit' | 'investigation';
    targetId: string;
  }) => VerificationReport;
  updateElectionRuleSet: (ruleSet: ElectionRuleSet) => void;
  recordDocumentedCorrection: (params: {
    pollingUnitId: string;
    stage: ElectionStage;
    candidateId?: string;
    field?: ClaimField;
    documentId: string;
    newValue: number;
    reason: string;
  }) => void;
  // Practice Sandbox & E-TRACE Academy
  practiceMode: boolean;
  setPracticeMode: (enabled: boolean) => Promise<void>;
  togglePracticeMode: () => Promise<void>;
  resetPracticeData: () => Promise<void>;
  completedMissionIds: string[];
  learnerProgress: LearnerProgress;
  saveWelcomeChoice: (
    experienceLevel: AcademyExperienceLevel,
    choice: 'tour' | 'academy' | 'skip'
  ) => void;
  replayWelcome: () => void;
  completeLessonStep: (
    lessonId: string,
    stepId: string,
    totalSteps: number,
    badgeId?: AcademyBadgeId
  ) => void;
  markPracticeAction: (
    actionKey: keyof LearnerProgress['practiceActions'],
    badgeId?: AcademyBadgeId
  ) => void;
  issueCertificate: (pathId: string, pathTitle: string) => void;
  resetAcademyProgress: () => void;
  // Guided Tours
  activeTourId: string | null;
  activeTourStepIndex: number;
  startTour: (tourId: string) => void;
  nextTourStep: () => void;
  prevTourStep: () => void;
  stopTour: () => void;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

const THEME_STORAGE_KEY = 'etrace_theme_v2';
const ROLE_STORAGE_KEY = 'etrace_role_v1';
const REVIEWER_STORAGE_KEY = 'etrace_reviewer_v1';
const PRACTICE_MODE_KEY = 'etrace_practice_mode_v1';
const SESSION_USER_KEY = 'etrace_session_user_v1';

const INITIAL_SSR_SNAPSHOT = createSeedSnapshot();
const INITIAL_LEARNER_PROGRESS: LearnerProgress = {
  learnerName: 'Tunde Adeyemi',
  experienceLevel: 'Novice',
  welcomeCompleted: true,
  completedStepIds: {},
  completedLessonIds: [],
  earnedBadges: [],
  certificates: [],
  practiceActions: {
    visitedPu006Timeline: false,
    confirmedEarliestStage: false,
    wroteNeutralNote: false,
  },
};

export function Providers({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [theme, setThemeState] = useState<ThemeMode>('paper');
  const [activeRole, setActiveRoleState] = useState<Role>('Verification Analyst');
  const [activeReviewerName, setActiveReviewerNameState] = useState<string>('Tunde Adeyemi');
  const [activeElectionId, setActiveElectionIdRaw] = useState<string>('el-kora-gov-2026');
  const [snapshot, setSnapshot] = useState<ETraceSnapshot>(INITIAL_SSR_SNAPSHOT);
  const [isHydrated, setIsHydrated] = useState(false);
  const [inspectedUnitId, setInspectedUnitId] = useState<string | null>(null);
  const [practiceMode, setPracticeModeState] = useState(false);
  const [sessionUser, setSessionUser] = useState<SessionUser | null>(null);
  const [syncStatus, setSyncStatus] = useState<'local' | 'idle' | 'saving' | 'saved' | 'error' | 'offline'>('local');
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const versionRef = useRef(0);
  const syncedRef = useRef<ETraceSnapshot | null>(null);
  const savingRef = useRef(false);
  const [syncTick, setSyncTick] = useState(0);
  const [isOnline, setIsOnline] = useState(true);
  const [queuedCaptures, setQueuedCaptures] = useState<QueuedCapture[]>([]);
  const snapshotRef = useRef<ETraceSnapshot>(INITIAL_SSR_SNAPSHOT);
  const drainLockRef = useRef<Promise<unknown>>(Promise.resolve());
  const [learnerProgress, setLearnerProgress] = useState<LearnerProgress>(
    INITIAL_LEARNER_PROGRESS
  );
  const [activeTourId, setActiveTourId] = useState<string | null>(null);
  const [activeTourStepIndex, setActiveTourStepIndex] = useState(0);

  const applyThemeClass = useCallback((mode: ThemeMode) => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    if (mode === 'ink') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(async () => {
      if (cancelled) return;
      const savedTheme =
        (window.localStorage.getItem(THEME_STORAGE_KEY) as ThemeMode | null) || 'paper';
      setThemeState(savedTheme);
      applyThemeClass(savedTheme);

      const savedRole = window.localStorage.getItem(ROLE_STORAGE_KEY) as Role | null;
      if (savedRole) {
        setActiveRoleState(savedRole);
      }

      const savedReviewer = window.localStorage.getItem(REVIEWER_STORAGE_KEY);
      const resolvedReviewer = savedReviewer || (savedRole ? DEFAULT_REVIEWER_FOR_ROLE[savedRole] : 'Tunde Adeyemi');
      if (savedReviewer) {
        setActiveReviewerNameState(savedReviewer);
      }

      const savedPractice = window.localStorage.getItem(PRACTICE_MODE_KEY) === 'true';
      etraceRepo.setPracticeMode(savedPractice);
      setPracticeModeState(savedPractice);

      await etraceRepo.ensureSeededBlobs();

      // Server is the source of truth when signed in.
      const remote =
        window.location.pathname === '/login'
          ? ({ status: 'unauthenticated' } as const)
          : await fetchLedger();
      if (remote.status === 'ok') {
        etraceRepo.hydrateRemote(remote.snapshot);
        versionRef.current = remote.version;
        syncedRef.current = remote.snapshot;
        try {
          window.localStorage.setItem(SESSION_USER_KEY, JSON.stringify(remote.user));
        } catch {}
        if (!cancelled) {
          setSessionUser(remote.user);
          setActiveRoleState(remote.user.role);
          setActiveReviewerNameState(remote.user.name);
          setSyncStatus('idle');
        }
      } else if (remote.status === 'error' && !cancelled) {
        // Offline start: trust the last known identity and local ledger copy. The server re-checks everything on sync.
        let cachedUser: SessionUser | null = null;
        try {
          const raw = window.localStorage.getItem(SESSION_USER_KEY);
          cachedUser = raw && window.localStorage.getItem('etrace_ledger_v5') ? (JSON.parse(raw) as SessionUser) : null;
        } catch {}
        if (cachedUser) {
          setSessionUser(cachedUser);
          setActiveRoleState(cachedUser.role);
          setActiveReviewerNameState(cachedUser.name);
          setSyncStatus('offline');
          setSyncMessage('Working offline from this device’s saved copy. Captures upload automatically when you reconnect.');
        } else {
          setSyncStatus('error');
          setSyncMessage('Could not reach the server. Connect to the internet once to load your workspace.');
        }
      } else if (remote.status === 'unauthenticated') {
        try {
          window.localStorage.removeItem(SESSION_USER_KEY);
        } catch {}
      }
      if (!cancelled) {
        const loaded = etraceRepo.getSnapshot();
        const savedElection = window.localStorage.getItem('etrace_active_election_v1');
        const target =
          savedElection && loaded.elections.some((e) => e.id === savedElection)
            ? savedElection
            : loaded.elections[0]?.id ?? 'el-kora-gov-2026';
        etraceRepo.setActiveElection(target);
        setActiveElectionIdRaw(target);
        setSnapshot(loaded);
        setLearnerProgress(etraceRepo.getLearnerProgress(resolvedReviewer));
        setIsHydrated(true);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [applyThemeClass]);

  const setTheme = useCallback(
    (mode: ThemeMode) => {
      setThemeState(mode);
      applyThemeClass(mode);
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(THEME_STORAGE_KEY, mode);
      }
    },
    [applyThemeClass]
  );

  const toggleTheme = useCallback(() => {
    setTheme(theme === 'ink' ? 'paper' : 'ink');
  }, [theme, setTheme]);

  const setActiveReviewerName = useCallback((name: string) => {
    setActiveReviewerNameState(name);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(REVIEWER_STORAGE_KEY, name);
    }
    setLearnerProgress(etraceRepo.getLearnerProgress(name));
  }, []);

  const setActiveRole = useCallback(
    (role: Role) => {
      // With a real session the role is assigned by an administrator. Only the isolated Practice sandbox may preview other roles.
      if (sessionUser && !practiceMode) return;
      setActiveRoleState(role);
      const suggested = DEFAULT_REVIEWER_FOR_ROLE[role];
      setActiveReviewerNameState(suggested);
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(ROLE_STORAGE_KEY, role);
        window.localStorage.setItem(REVIEWER_STORAGE_KEY, suggested);
      }
      setLearnerProgress(etraceRepo.getLearnerProgress(suggested));
    },
    [sessionUser, practiceMode]
  );

  const resetDemoData = useCallback(async () => {
    const fresh = await etraceRepo.resetToSeed();
    setSnapshot(fresh);
  }, []);

  const setPracticeMode = useCallback(async (enabled: boolean) => {
    etraceRepo.setPracticeMode(enabled);
    setPracticeModeState(enabled);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(PRACTICE_MODE_KEY, String(enabled));
    }
    await etraceRepo.ensureSeededBlobs();
    setSnapshot(etraceRepo.getSnapshot());
    if (!enabled && sessionUser) {
      setActiveRoleState(sessionUser.role);
      setActiveReviewerNameState(sessionUser.name);
    }
  }, [sessionUser]);

  const togglePracticeMode = useCallback(async () => {
    await setPracticeMode(!practiceMode);
  }, [practiceMode, setPracticeMode]);

  const resetPracticeData = useCallback(async () => {
    const fresh = await etraceRepo.resetPracticeToSeed();
    if (etraceRepo.isPracticeMode()) {
      setSnapshot(fresh);
    }
  }, []);

  const markNotificationRead = useCallback((id: string) => {
    const updated = etraceRepo.markNotificationRead(id);
    setSnapshot(updated);
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    const updated = etraceRepo.markAllNotificationsRead();
    setSnapshot(updated);
  }, []);

  const appendClaim = useCallback(
    (claim: Omit<ExtractedFigure, 'id' | 'recordedAt'>) => {
      const { snapshot: updated } = etraceRepo.appendClaim(claim, activeRole);
      setSnapshot(updated);
    },
    [activeRole]
  );

  const registerEvidenceDocument = useCallback(
    async (input: RegisterEvidenceInput) => {
      const { snapshot: updated, document } = await etraceRepo.registerEvidenceDocument(
        input,
        activeRole,
        input.collectorName
      );
      setSnapshot(updated);
      return document;
    },
    [activeRole]
  );

  const updateDocumentStatus = useCallback(
    (documentId: string, status: VerificationStatus, note?: string) => {
      const updated = etraceRepo.updateDocumentStatus(
        documentId,
        status,
        activeRole,
        activeReviewerName,
        note
      );
      setSnapshot(updated);
    },
    [activeRole, activeReviewerName]
  );

  const recordFingerprintVerification = useCallback(
    (documentId: string, result: 'match' | 'mismatch') => {
      const updated = etraceRepo.recordFingerprintVerification(
        documentId,
        result,
        activeRole,
        activeReviewerName
      );
      setSnapshot(updated);
    },
    [activeRole, activeReviewerName]
  );

  const redactEvidence = useCallback(
    async (documentId: string, reason: string): Promise<string | null> => {
      const target = etraceRepo.getSnapshot().documents.find((d) => d.id === documentId);
      if (!target) return 'Document not found.';
      if (!practiceMode) {
        try {
          const res = await fetch(`/api/blobs/${target.sha256Hash}/redact`, {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ reason }),
          });
          if (!res.ok) {
            const body = await res.json().catch(() => ({}));
            return (body as { error?: string }).error ?? 'The server refused the redaction.';
          }
        } catch {
          return 'No connection. Redaction needs to reach the server.';
        }
      }
      setSnapshot(etraceRepo.markDocumentRedacted(documentId, reason, activeRole, activeReviewerName));
      return null;
    },
    [activeRole, activeReviewerName, practiceMode]
  );

  const logDocumentAction = useCallback(
    (
      documentId: string,
      action: 'DOCUMENT_VIEWED' | 'DOCUMENT_DOWNLOADED',
      detail?: string
    ) => {
      const updated = etraceRepo.logDocumentAction(
        documentId,
        action,
        activeRole,
        activeReviewerName,
        detail
      );
      setSnapshot(updated);
    },
    [activeRole, activeReviewerName]
  );

  const logEvidencePackageExport = useCallback(
    (exportedCount: number) => {
      const updated = etraceRepo.logEvidencePackageExport(
        activeRole,
        exportedCount,
        activeReviewerName
      );
      setSnapshot(updated);
    },
    [activeRole, activeReviewerName]
  );

  const saveReviewSession = useCallback(
    (session: DocumentReviewSession) => {
      const updated = etraceRepo.saveReviewSession(session, activeRole, activeReviewerName);
      setSnapshot(updated);
    },
    [activeRole, activeReviewerName]
  );

  const submitFieldReview = useCallback(
    (params: {
      documentId: string;
      fieldId: string;
      reviewerName?: string;
      reviewerRole?: Role;
      action: 'confirm' | 'edit' | 'accept_as_read' | 'reject';
      proposedValue: string | number | null;
      reason?: string;
    }) => {
      const { snapshot: updated, outcome } = etraceRepo.submitFieldReview({
        documentId: params.documentId,
        fieldId: params.fieldId,
        reviewerName: params.reviewerName ?? activeReviewerName,
        reviewerRole: params.reviewerRole ?? activeRole,
        action: params.action,
        proposedValue: params.proposedValue,
        reason: params.reason,
      });
      setSnapshot(updated);
      return outcome;
    },
    [activeRole, activeReviewerName]
  );

  const correctConfirmedField = useCallback(
    (params: {
      documentId: string;
      fieldId: string;
      reviewerName?: string;
      reviewerRole?: Role;
      newValue: string | number;
      reason: string;
    }) => {
      const updated = etraceRepo.correctConfirmedField({
        documentId: params.documentId,
        fieldId: params.fieldId,
        reviewerName: params.reviewerName ?? activeReviewerName,
        reviewerRole: params.reviewerRole ?? activeRole,
        newValue: params.newValue,
        reason: params.reason,
      });
      setSnapshot(updated);
    },
    [activeRole, activeReviewerName]
  );

  useEffect(() => {
    snapshotRef.current = snapshot;
  }, [snapshot]);

  /* ---------------- server sync (live ledger only; Practice stays local) ---------------- */
  const adoptRemote = useCallback(async (): Promise<boolean> => {
    const remote = await fetchLedger();
    if (remote.status !== 'ok') return false;
    etraceRepo.hydrateRemote(remote.snapshot);
    versionRef.current = remote.version;
    syncedRef.current = remote.snapshot;
    setSnapshot(remote.snapshot);
    return true;
  }, []);

  useEffect(() => {
    if (!isHydrated || !sessionUser || practiceMode) return;
    if (snapshot === syncedRef.current) return;
    const timer = setTimeout(async () => {
      if (savingRef.current) return;
      savingRef.current = true;
      setSyncStatus('saving');
      const toSend = snapshot;
      const res = await pushLedger(versionRef.current, toSend);
      savingRef.current = false;
      setSyncTick((t) => t + 1); // re-check for edits made while saving
      if (!res.ok && res.status === 401) {
        window.location.href = '/login';
        return;
      }
      if (res.ok) {
        versionRef.current = res.version;
        syncedRef.current = toSend;
        setSyncStatus('saved');
        setSyncMessage(null);
      } else if (res.status === 409) {
        await adoptRemote();
        setSyncStatus('error');
        setSyncMessage('Someone else updated the ledger. Your screen was refreshed; please repeat your last change.');
      } else if (res.status === 0) {
        setSyncStatus('error');
        setSyncMessage('Offline: changes are kept on this device and will retry.');
        setTimeout(() => setSnapshot((s) => ({ ...s })), 8000);
      } else {
        await adoptRemote();
        setSyncStatus('error');
        setSyncMessage(`Change was not accepted by the server: ${res.error}`);
      }
    }, 700);
    return () => clearTimeout(timer);
  }, [snapshot, isHydrated, sessionUser, practiceMode, adoptRemote, syncTick]);

  // Pick up other people's changes while idle.
  useEffect(() => {
    if (!isHydrated || !sessionUser || practiceMode) return;
    const id = setInterval(async () => {
      if (savingRef.current || snapshot !== syncedRef.current) return;
      const remote = await fetchLedger();
      if (remote.status === 'ok' && remote.version !== versionRef.current) {
        etraceRepo.hydrateRemote(remote.snapshot);
        versionRef.current = remote.version;
        syncedRef.current = remote.snapshot;
        setSnapshot(remote.snapshot);
      } else if (remote.status === 'unauthenticated') {
        window.location.href = '/login';
      }
    }, 20000);
    return () => clearInterval(id);
  }, [isHydrated, sessionUser, practiceMode, snapshot]);

  /* ---------------- offline capture queue ---------------- */
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

  const refreshQueue = useCallback(async () => {
    if (!sessionUser) {
      setQueuedCaptures([]);
      return;
    }
    setQueuedCaptures(await listCaptures(sessionUser.id));
  }, [sessionUser]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refreshQueue();
  }, [refreshQueue]);

  const withDrainLock = useCallback(<T,>(fn: () => Promise<T>): Promise<T> => {
    const run = drainLockRef.current.then(fn, fn);
    drainLockRef.current = run.catch(() => undefined);
    return run;
  }, []);

  type CaptureOutcome =
    | { kind: 'done'; doc: ResultDocument | null }
    | { kind: 'retry'; reason: string }
    | { kind: 'failed'; error: string };

  const waitForCleanLedger = useCallback(async (): Promise<boolean> => {
    for (let i = 0; i < 40; i++) {
      if (!savingRef.current && snapshotRef.current === syncedRef.current) return true;
      await sleep(250);
    }
    return false;
  }, []);

  const adopt = useCallback((remoteSnap: ETraceSnapshot, version: number) => {
    etraceRepo.hydrateRemote(remoteSnap);
    versionRef.current = version;
    syncedRef.current = remoteSnap;
    snapshotRef.current = remoteSnap;
    setSnapshot(remoteSnap);
  }, []);

  /** Replays one capture against the freshest server ledger; retries on version conflicts. */
  const processCapture = useCallback(
    async (item: QueuedCapture): Promise<CaptureOutcome> => {
      if (!sessionUser) return { kind: 'retry', reason: 'Not signed in' };
      if (practiceMode) return { kind: 'retry', reason: 'Practice mode is on' };
      if (!(await waitForCleanLedger())) return { kind: 'retry', reason: 'Other changes are still saving' };
      savingRef.current = true;
      try {
        for (let attempt = 0; attempt < 4; attempt++) {
          const remote = await fetchLedger();
          if (remote.status === 'unauthenticated') return { kind: 'retry', reason: 'Please sign in again to upload' };
          if (remote.status !== 'ok') return { kind: 'retry', reason: remote.message };
          adopt(remote.snapshot, remote.version);

          const hash = item.input.sha256Hash;
          const up = await uploadEvidenceBlob(hash, item.input.blob);
          if (!up.ok) {
            if (up.status === 0 || up.status >= 500 || up.status === 401) return { kind: 'retry', reason: up.error ?? 'Upload interrupted' };
            return { kind: 'failed', error: up.error ?? 'Upload rejected' };
          }

          // Idempotent: a previous attempt may have reached the ledger before the queue entry was cleared.
          const already = remote.snapshot.documents.find(
            (d) => d.sha256Hash === hash && d.electionId === item.input.electionId && d.slotKey.includes(item.input.category)
          );
          if (already && !item.input.duplicateOfDocumentId) return { kind: 'done', doc: already };

          const { snapshot: updated, document } = await etraceRepo.registerEvidenceDocument(
            item.input,
            sessionUser.role,
            item.input.collectorName
          );
          const res = await pushLedger(versionRef.current, updated);
          if (res.ok) {
            versionRef.current = res.version;
            syncedRef.current = updated;
            snapshotRef.current = updated;
            setSnapshot(updated);
            setSyncStatus('saved');
            return { kind: 'done', doc: document };
          }
          // Roll the local cache back to the server copy so nothing diverges.
          etraceRepo.hydrateRemote(remote.snapshot);
          if (res.status === 409) continue; // someone else saved first: re-read and replay
          if (res.status === 0 || res.status === 401 || res.status >= 500) return { kind: 'retry', reason: res.error };
          return { kind: 'failed', error: res.error };
        }
        return { kind: 'retry', reason: 'Ledger is busy; will retry shortly' };
      } finally {
        savingRef.current = false;
        setSyncTick((t) => t + 1);
      }
    },
    [sessionUser, practiceMode, waitForCleanLedger, adopt]
  );

  const settleCapture = useCallback(
    async (item: QueuedCapture, outcome: CaptureOutcome) => {
      if (outcome.kind === 'done') {
        await removeCapture(item.id);
      } else if (outcome.kind === 'failed') {
        await updateCapture({ ...item, status: 'failed', attempts: item.attempts + 1, lastError: outcome.error });
      } else {
        await updateCapture({ ...item, attempts: item.attempts + 1, lastError: outcome.reason });
      }
      await refreshQueue();
    },
    [refreshQueue]
  );

  const drainQueue = useCallback(async () => {
    if (!sessionUser || practiceMode || (typeof navigator !== 'undefined' && !navigator.onLine)) return;
    const items = (await listCaptures(sessionUser.id)).filter((q) => q.status === 'pending');
    for (const item of items) {
      const outcome = await withDrainLock(() => processCapture(item));
      await settleCapture(item, outcome);
      if (outcome.kind === 'retry') break; // network/auth trouble: stop and try again later
    }
  }, [sessionUser, practiceMode, withDrainLock, processCapture, settleCapture]);

  const drainRef = useRef(drainQueue);
  useEffect(() => {
    drainRef.current = drainQueue;
  }, [drainQueue]);

  const captureEvidence = useCallback(
    async (input: RegisterEvidenceInput): Promise<ResultDocument | null> => {
      if (!sessionUser || practiceMode) {
        return registerEvidenceDocument(input);
      }
      const item = await enqueueCapture(sessionUser.id, input);
      await refreshQueue();
      if (typeof navigator !== 'undefined' && !navigator.onLine) return null;
      const outcome = await withDrainLock(() => processCapture(item));
      await settleCapture(item, outcome);
      if (outcome.kind === 'done') return outcome.doc;
      if (outcome.kind === 'failed') throw new Error(outcome.error);
      return null;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sessionUser, practiceMode, refreshQueue, withDrainLock, processCapture, settleCapture]
  );

  const syncQueueNow = useCallback(async () => {
    await drainRef.current();
    setSyncTick((t) => t + 1);
  }, []);

  const discardQueuedCapture = useCallback(
    async (id: string) => {
      await removeCapture(id);
      await refreshQueue();
    },
    [refreshQueue]
  );

  // Connectivity awareness + automatic draining.
  useEffect(() => {
    const update = () => {
      const online = navigator.onLine;
      setIsOnline(online);
      if (online) {
        setSyncMessage((m) => (m && m.includes('offline') ? null : m));
        setSyncStatus((st) => (st === 'offline' ? 'idle' : st));
        setSyncTick((t) => t + 1);
        void drainRef.current();
      } else if (sessionUser) {
        setSyncStatus('offline');
        setSyncMessage('You are offline. Captures are saved on this device and upload automatically when you reconnect.');
      }
    };
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setIsOnline(navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, [sessionUser]);

  useEffect(() => {
    if (!isHydrated || !sessionUser) return;
    void drainRef.current();
    const id = setInterval(() => void drainRef.current(), 30000);
    return () => clearInterval(id);
  }, [isHydrated, sessionUser]);

  const signOutUser = useCallback(async () => {
    await signOutRequest();
    window.localStorage.removeItem('etrace_ledger_v5');
    window.localStorage.removeItem(SESSION_USER_KEY);
    window.location.href = '/login';
  }, []);

  const scopedSnapshot = useMemo(
    () => scopeSnapshot(snapshot, activeElectionId),
    [snapshot, activeElectionId]
  );

  const setActiveElectionId = useCallback((id: string) => {
    etraceRepo.setActiveElection(id);
    setActiveElectionIdRaw(id);
    try {
      window.localStorage.setItem('etrace_active_election_v1', id);
    } catch {}
  }, []);

  const createElection = useCallback(
    (input: NewElectionInput) => {
      const { snapshot: updated, election } = etraceRepo.createElection(
        input,
        activeRole,
        activeReviewerName
      );
      setSnapshot(updated);
      setActiveElectionId(election.id);
      return election;
    },
    [activeRole, activeReviewerName, setActiveElectionId]
  );

  const setElectionArchived = useCallback(
    (id: string, archived: boolean) => {
      setSnapshot(etraceRepo.setElectionArchived(id, archived, activeRole, activeReviewerName));
    },
    [activeRole, activeReviewerName]
  );

  const deleteElection = useCallback(
    (id: string) => {
      const updated = etraceRepo.deleteElection(id, activeRole, activeReviewerName);
      setSnapshot(updated);
      if (id === activeElectionId && updated.elections[0]) setActiveElectionId(updated.elections[0].id);
    },
    [activeRole, activeReviewerName, activeElectionId, setActiveElectionId]
  );

  const verificationAlerts = useMemo(
    () => runVerificationEngine(scopedSnapshot, snapshot.ruleSets?.[activeElectionId]),
    [scopedSnapshot, snapshot.ruleSets, activeElectionId]
  );

  const updateUnitInvestigationStatus = useCallback(
    (pollingUnitId: string, status: InvestigationStatusLabel, note?: string) => {
      const updated = etraceRepo.updateUnitInvestigationStatus(
        pollingUnitId,
        status,
        activeRole,
        activeReviewerName,
        note
      );
      setSnapshot(updated);
    },
    [activeRole, activeReviewerName]
  );

  const openInvestigationForAlert = useCallback(
    (alert: VerificationAlert) => {
      const { snapshot: updated, investigation } = etraceRepo.openInvestigationForAlert(
        alert,
        activeRole,
        activeReviewerName
      );
      setSnapshot(updated);
      return investigation;
    },
    [activeRole, activeReviewerName]
  );

  const updateInvestigationNote = useCallback(
    (
      investigationId: string,
      summaryNote: string,
      status: Investigation['status']
    ) => {
      const updated = etraceRepo.updateInvestigationNote(
        investigationId,
        summaryNote,
        status,
        activeRole,
        activeReviewerName
      );
      setSnapshot(updated);
    },
    [activeRole, activeReviewerName]
  );

  const createInvestigationFromDiscrepancy = useCallback(
    (params: {
      discrepancyId: string;
      assignedAnalystId?: string;
      assignedAnalystName?: string;
      initialNote?: string;
    }) => {
      const { snapshot: updated, investigation } =
        etraceRepo.createInvestigationFromDiscrepancy({
          ...params,
          role: activeRole,
          actorName: activeReviewerName,
        });
      setSnapshot(updated);
      return investigation;
    },
    [activeRole, activeReviewerName]
  );

  const assignInvestigationAnalyst = useCallback(
    (investigationId: string, analystId: string, analystName: string) => {
      const updated = etraceRepo.assignInvestigationAnalyst(
        investigationId,
        analystId,
        analystName,
        activeRole,
        activeReviewerName
      );
      setSnapshot(updated);
    },
    [activeRole, activeReviewerName]
  );

  const attachInvestigationDocument = useCallback(
    (investigationId: string, documentId: string) => {
      const updated = etraceRepo.attachInvestigationDocument(
        investigationId,
        documentId,
        activeRole,
        activeReviewerName
      );
      setSnapshot(updated);
    },
    [activeRole, activeReviewerName]
  );

  const addInvestigationQuestion = useCallback(
    (investigationId: string, question: string) => {
      const updated = etraceRepo.addInvestigationQuestion(
        investigationId,
        question,
        activeRole,
        activeReviewerName
      );
      setSnapshot(updated);
    },
    [activeRole, activeReviewerName]
  );

  const toggleInvestigationQuestion = useCallback(
    (investigationId: string, questionId: string) => {
      const updated = etraceRepo.toggleInvestigationQuestion(
        investigationId,
        questionId,
        activeRole,
        activeReviewerName
      );
      setSnapshot(updated);
    },
    [activeRole, activeReviewerName]
  );

  const recordAuditorSignOff = useCallback(
    (params: {
      investigationId: string;
      findings: string;
      status: 'approved' | 'flagged_further';
    }) => {
      const updated = etraceRepo.recordAuditorSignOff({
        ...params,
        role: activeRole,
        actorName: activeReviewerName,
      });
      setSnapshot(updated);
    },
    [activeRole, activeReviewerName]
  );

  const generateVerificationReport = useCallback(
    (params: { targetType: 'polling_unit' | 'investigation'; targetId: string }) => {
      const { snapshot: updated, report } = etraceRepo.generateVerificationReport({
        ...params,
        role: activeRole,
        actorName: activeReviewerName,
      });
      setSnapshot(updated);
      return report;
    },
    [activeRole, activeReviewerName]
  );

  const updateElectionRuleSet = useCallback(
    (ruleSet: ElectionRuleSet) => {
      const updated = etraceRepo.updateElectionRuleSet(
        ruleSet,
        activeRole,
        activeReviewerName
      );
      setSnapshot(updated);
    },
    [activeRole, activeReviewerName]
  );

  const recordDocumentedCorrection = useCallback(
    (params: {
      pollingUnitId: string;
      stage: ElectionStage;
      candidateId?: string;
      field?: ClaimField;
      documentId: string;
      newValue: number;
      reason: string;
    }) => {
      const updated = etraceRepo.recordDocumentedCorrection({
        ...params,
        role: activeRole,
        actorName: activeReviewerName,
      });
      setSnapshot(updated);
    },
    [activeRole, activeReviewerName]
  );

  const completedMissionIds = useMemo(() => {
    if (!practiceMode) return [];
    return PRACTICE_MISSIONS.filter((m) =>
      m.checkCompleted(snapshot, learnerProgress)
    ).map((m) => m.id);
  }, [practiceMode, snapshot, learnerProgress]);

  useEffect(() => {
    if (!isHydrated || !practiceMode || completedMissionIds.length === 0) return;
    const earnedFromMissions = PRACTICE_MISSIONS.filter((m) =>
      completedMissionIds.includes(m.id)
    ).map((m) => m.badgeId);
    const missing = earnedFromMissions.filter(
      (b) => !learnerProgress.earnedBadges.includes(b)
    );
    if (missing.length > 0) {
      queueMicrotask(() => {
        const synced = etraceRepo.syncEarnedBadges(activeReviewerName, missing);
        setLearnerProgress(synced);
      });
    }
  }, [
    isHydrated,
    practiceMode,
    completedMissionIds,
    learnerProgress.earnedBadges,
    activeReviewerName,
  ]);

  const saveWelcomeChoice = useCallback(
    (experienceLevel: AcademyExperienceLevel, choice: 'tour' | 'academy' | 'skip') => {
      const updated = etraceRepo.saveWelcomeChoice(
        activeReviewerName,
        experienceLevel,
        choice
      );
      setLearnerProgress(updated);
    },
    [activeReviewerName]
  );

  const replayWelcome = useCallback(() => {
    const updated = etraceRepo.replayWelcome(activeReviewerName);
    setLearnerProgress(updated);
  }, [activeReviewerName]);

  const completeLessonStep = useCallback(
    (
      lessonId: string,
      stepId: string,
      totalSteps: number,
      badgeId?: AcademyBadgeId
    ) => {
      const updated = etraceRepo.completeLessonStep(
        activeReviewerName,
        lessonId,
        stepId,
        totalSteps,
        badgeId
      );
      setLearnerProgress(updated);
    },
    [activeReviewerName]
  );

  const markPracticeAction = useCallback(
    (
      actionKey: keyof LearnerProgress['practiceActions'],
      badgeId?: AcademyBadgeId
    ) => {
      const updated = etraceRepo.markPracticeAction(
        activeReviewerName,
        actionKey,
        badgeId
      );
      setLearnerProgress(updated);
    },
    [activeReviewerName]
  );

  const issueCertificate = useCallback(
    (pathId: string, pathTitle: string) => {
      const updated = etraceRepo.issueCertificate(
        activeReviewerName,
        activeRole,
        pathId,
        pathTitle
      );
      setLearnerProgress(updated);
    },
    [activeReviewerName, activeRole]
  );

  const resetAcademyProgress = useCallback(() => {
    const updated = etraceRepo.resetAcademyProgress(activeReviewerName);
    setLearnerProgress(updated);
  }, [activeReviewerName]);

  const startTour = useCallback(
    (tourId: string) => {
      const tour = getTourById(tourId);
      if (!tour || tour.steps.length === 0) return;
      setActiveTourId(tour.id);
      setActiveTourStepIndex(0);
      router.push(tour.steps[0].route);
    },
    [router]
  );

  const nextTourStep = useCallback(() => {
    if (!activeTourId) return;
    const tour = getTourById(activeTourId);
    if (!tour) {
      setActiveTourId(null);
      return;
    }
    const nextIdx = activeTourStepIndex + 1;
    if (nextIdx >= tour.steps.length) {
      setActiveTourId(null);
      setActiveTourStepIndex(0);
      return;
    }
    setActiveTourStepIndex(nextIdx);
    router.push(tour.steps[nextIdx].route);
  }, [activeTourId, activeTourStepIndex, router]);

  const prevTourStep = useCallback(() => {
    if (!activeTourId) return;
    const tour = getTourById(activeTourId);
    if (!tour) return;
    const prevIdx = Math.max(0, activeTourStepIndex - 1);
    setActiveTourStepIndex(prevIdx);
    router.push(tour.steps[prevIdx].route);
  }, [activeTourId, activeTourStepIndex, router]);

  const stopTour = useCallback(() => {
    setActiveTourId(null);
    setActiveTourStepIndex(0);
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <AppContext.Provider
        value={{
          theme,
          toggleTheme,
          setTheme,
          activeRole,
          setActiveRole,
          activeReviewerName,
          setActiveReviewerName,
          activeElectionId,
          setActiveElectionId,
          createElection,
          setElectionArchived,
          deleteElection,
          allElections: snapshot.elections,
          sessionUser,
          syncStatus,
          syncMessage,
          signOutUser,
          isOnline,
          queuedCaptures,
          captureEvidence,
          syncQueueNow,
          discardQueuedCapture,
          snapshot: scopedSnapshot,
          isHydrated,
          inspectedUnitId,
          setInspectedUnitId,
          resetDemoData,
          markNotificationRead,
          markAllNotificationsRead,
          appendClaim,
          registerEvidenceDocument,
          updateDocumentStatus,
          recordFingerprintVerification,
          redactEvidence,
          logDocumentAction,
          logEvidencePackageExport,
          saveReviewSession,
          submitFieldReview,
          correctConfirmedField,
          verificationAlerts,
          updateUnitInvestigationStatus,
          openInvestigationForAlert,
          updateInvestigationNote,
          createInvestigationFromDiscrepancy,
          assignInvestigationAnalyst,
          attachInvestigationDocument,
          addInvestigationQuestion,
          toggleInvestigationQuestion,
          recordAuditorSignOff,
          generateVerificationReport,
          updateElectionRuleSet,
          recordDocumentedCorrection,
          practiceMode,
          setPracticeMode,
          togglePracticeMode,
          resetPracticeData,
          completedMissionIds,
          learnerProgress,
          saveWelcomeChoice,
          replayWelcome,
          completeLessonStep,
          markPracticeAction,
          issueCertificate,
          resetAcademyProgress,
          activeTourId,
          activeTourStepIndex,
          startTour,
          nextTourStep,
          prevTourStep,
          stopTour,
        }}
      >
        {children}
      </AppContext.Provider>
    </MotionConfig>
  );
}

export function useETrace() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useETrace must be used within Providers');
  }
  return ctx;
}
