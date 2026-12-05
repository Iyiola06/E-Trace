import { createSeedSnapshot, VAULT_SEED_TEMPLATES } from './seed';
import { scopeSnapshot } from './scope';
import { uploadEvidenceBlob } from './syncClient';
import {
  AccessLevel,
  AuditLog,
  Candidate,
  ClaimField,
  Discrepancy,
  DocumentCategory,
  Election,
  ElectionStage,
  ETraceSnapshot,
  EvidenceSource,
  ExtractedFigure,
  Investigation,
  InvestigationActivityEntry,
  InvestigationStatusLabel,
  InvestigationWorkflowStatus,
  Notification,
  NotificationCategory,
  OverviewMetrics,
  PollingUnit,
  ReportDocumentSnapshot,
  ReportStageComparison,
  ReportVerificationResultRow,
  ResultDocument,
  ResultEvent,
  Role,
  SearchResultItem,
  SourceClassification,
  VerificationReport,
  VerificationStatus,
  LGA,
  Ward,
  State,
  NewElectionInput,
} from './types';
import {
  computeAuditEntryHashSync,
  ChainVerificationResult,
  sha256TextSync,
  verifyAuditLogChain,
} from './crypto';
import {
  buildResultSheetSvgString,
  clearPracticeBlobs,
  clearVaultBlobs,
  getVaultBlob,
  putVaultBlob,
  deleteVaultBlob,
  setBlobNamespace,
} from './blobStore';
import {
  DocumentReviewSession,
  ReviewableExtractedField,
  ReviewerConfirmation,
} from './extraction';
import { ElectionRuleSet, VerificationAlert } from '../verification/types';
import { createDefaultRuleSet } from '../verification/rules';
import { runVerificationEngine, STAGE_LABELS } from '../verification/engine';
import type {
  AcademyBadgeId,
  AcademyCertificate,
  AcademyExperienceLevel,
  LearnerProgress,
} from '../academy/types';

const STORAGE_KEY = 'etrace_ledger_v5';
const PRACTICE_STORAGE_KEY = 'etrace_practice_ledger_v1';
const ACADEMY_PROGRESS_KEY = 'etrace_academy_progress_v1';

function createDefaultLearnerProgress(learnerName: string): LearnerProgress {
  return {
    learnerName,
    experienceLevel: 'Novice',
    welcomeCompleted: false,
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
}

export interface RegisterEvidenceInput {
  electionId: string;
  stage: ElectionStage;
  pollingUnitId?: string;
  wardId?: string;
  lgaId?: string;
  locationLabel: string;
  category: DocumentCategory;
  sourceClassification: SourceClassification;
  accessLevel: AccessLevel;
  sourceOrganization: string;
  collectorName: string;
  originalCreatedAt?: string;
  fileName: string;
  mimeType: string;
  fileSizeBytes: number;
  sha256Hash: string;
  notes?: string;
  duplicateOfDocumentId?: string;
  blob: Blob;
}

export function canRoleAccessDocument(role: Role, accessLevel: AccessLevel): boolean {
  if (accessLevel === 'Public') return true;
  if (accessLevel === 'Restricted') {
    return role !== 'Public User';
  }
  // Confidential
  return role === 'Super Administrator' || role === 'Independent Auditor';
}

export interface IETraceRepository {
  getSnapshot(): ETraceSnapshot;
  resetToSeed(): Promise<ETraceSnapshot>;
  ensureSeededBlobs(): Promise<void>;
  getOverviewMetrics(electionId?: string): OverviewMetrics;
  getPollingUnits(electionId?: string): PollingUnit[];
  getPollingUnitForensicBundle(pollingUnitId: string): {
    pollingUnit: PollingUnit | undefined;
    documents: ResultDocument[];
    claims: ExtractedFigure[];
    discrepancies: Discrepancy[];
  };
  appendClaim(
    claim: Omit<ExtractedFigure, 'id' | 'recordedAt'>,
    actorRole?: Role
  ): { snapshot: ETraceSnapshot; newClaim: ExtractedFigure };
  search(query: string, role?: Role): SearchResultItem[];
  markNotificationRead(notificationId: string): ETraceSnapshot;
  markAllNotificationsRead(): ETraceSnapshot;
  getActiveClaimsForUnit(pollingUnitId: string, stage?: ElectionStage): ExtractedFigure[];
  getCandidateTalliesComparison(electionId?: string): Array<{
    candidate: Candidate;
    pollingUnitTotal: number;
    wardCollationTotal: number;
    variance: number;
  }>;
  getElections(): Election[];
  getVisibleDocuments(role: Role): ResultDocument[];
  getHiddenDocumentCount(role: Role): number;
  getDocumentById(id: string): ResultDocument | undefined;
  getDocumentVersionChain(doc: ResultDocument): ResultDocument[];
  findDocumentByHash(sha256Hash: string): ResultDocument | undefined;
  registerEvidenceDocument(
    input: RegisterEvidenceInput,
    role: Role,
    actorName?: string
  ): Promise<{ snapshot: ETraceSnapshot; document: ResultDocument }>;
  updateDocumentStatus(
    documentId: string,
    status: VerificationStatus,
    role: Role,
    actorName?: string,
    note?: string
  ): ETraceSnapshot;
  recordFingerprintVerification(
    documentId: string,
    result: 'match' | 'mismatch',
    role: Role,
    actorName?: string
  ): ETraceSnapshot;
  logDocumentAction(
    documentId: string,
    action: 'DOCUMENT_VIEWED' | 'DOCUMENT_DOWNLOADED',
    role: Role,
    actorName?: string,
    detail?: string
  ): ETraceSnapshot;
  logEvidencePackageExport(
    role: Role,
    exportedCount: number,
    actorName?: string
  ): ETraceSnapshot;
  verifyAuditChain(): ChainVerificationResult;
  saveReviewSession(
    session: DocumentReviewSession,
    role: Role,
    actorName?: string
  ): ETraceSnapshot;
  submitFieldReview(params: {
    documentId: string;
    fieldId: string;
    reviewerName: string;
    reviewerRole: Role;
    action: 'confirm' | 'edit' | 'accept_as_read' | 'reject';
    proposedValue: string | number | null;
    reason?: string;
  }): { snapshot: ETraceSnapshot; outcome: string };
  correctConfirmedField(params: {
    documentId: string;
    fieldId: string;
    reviewerName: string;
    reviewerRole: Role;
    newValue: string | number;
    reason: string;
  }): ETraceSnapshot;
  updateUnitInvestigationStatus(
    pollingUnitId: string,
    status: InvestigationStatusLabel,
    role: Role,
    actorName?: string,
    note?: string
  ): ETraceSnapshot;
  openInvestigationForAlert(
    alert: VerificationAlert,
    role: Role,
    actorName?: string
  ): { snapshot: ETraceSnapshot; investigation: Investigation };
  updateElectionRuleSet(
    ruleSet: ElectionRuleSet,
    role: Role,
    actorName?: string
  ): ETraceSnapshot;
  createElection(
    input: NewElectionInput,
    role: Role,
    actorName?: string
  ): { snapshot: ETraceSnapshot; election: Election };
  setActiveElection(electionId: string): void;
  setElectionArchived(electionId: string, archived: boolean, role: Role, actorName?: string): ETraceSnapshot;
  deleteElection(electionId: string, role: Role, actorName?: string): ETraceSnapshot;
  hydrateRemote(snapshot: ETraceSnapshot): void;
  markDocumentRedacted(documentId: string, reason: string, role: Role, actorName?: string): ETraceSnapshot;
  recordDocumentedCorrection(params: {
    pollingUnitId: string;
    stage: ElectionStage;
    candidateId?: string;
    field?: ClaimField;
    documentId: string;
    newValue: number;
    reason: string;
    role: Role;
    actorName?: string;
  }): ETraceSnapshot;
  setPracticeMode(enabled: boolean): void;
  isPracticeMode(): boolean;
  resetPracticeToSeed(): Promise<ETraceSnapshot>;
  updateInvestigationNote(
    investigationId: string,
    summaryNote: string,
    status: Investigation['status'],
    role: Role,
    actorName?: string
  ): ETraceSnapshot;
  createInvestigationFromDiscrepancy(params: {
    discrepancyId: string;
    assignedAnalystId?: string;
    assignedAnalystName?: string;
    initialNote?: string;
    role: Role;
    actorName?: string;
  }): { snapshot: ETraceSnapshot; investigation: Investigation };
  assignInvestigationAnalyst(
    investigationId: string,
    analystId: string,
    analystName: string,
    role: Role,
    actorName?: string
  ): ETraceSnapshot;
  attachInvestigationDocument(
    investigationId: string,
    documentId: string,
    role: Role,
    actorName?: string
  ): ETraceSnapshot;
  addInvestigationQuestion(
    investigationId: string,
    question: string,
    role: Role,
    actorName?: string
  ): ETraceSnapshot;
  toggleInvestigationQuestion(
    investigationId: string,
    questionId: string,
    role: Role,
    actorName?: string
  ): ETraceSnapshot;
  recordAuditorSignOff(params: {
    investigationId: string;
    findings: string;
    status: 'approved' | 'flagged_further';
    role: Role;
    actorName?: string;
  }): ETraceSnapshot;
  generateVerificationReport(params: {
    targetType: 'polling_unit' | 'investigation';
    targetId: string;
    role: Role;
    actorName?: string;
  }): { snapshot: ETraceSnapshot; report: VerificationReport };
  getDashboardChartsData(): {
    verificationByStage: Array<{
      stage: string;
      verified: number;
      pending: number;
      discrepancy: number;
      missing: number;
    }>;
    discrepancyDistribution: Array<{
      category: string;
      high: number;
      medium: number;
      low: number;
    }>;
    submissionTimeline: Array<{
      slot: string;
      official: number;
      observer: number;
      supporting: number;
      total: number;
    }>;
    reconstructionByLga: Array<{
      lga: string;
      verified: number;
      discrepancy: number;
      pending: number;
      missing: number;
    }>;
  };
  getLearnerProgress(learnerName: string): LearnerProgress;
  saveWelcomeChoice(
    learnerName: string,
    experienceLevel: AcademyExperienceLevel,
    choice: 'tour' | 'academy' | 'skip'
  ): LearnerProgress;
  replayWelcome(learnerName: string): LearnerProgress;
  completeLessonStep(
    learnerName: string,
    lessonId: string,
    stepId: string,
    totalSteps: number,
    badgeId?: AcademyBadgeId
  ): LearnerProgress;
  markPracticeAction(
    learnerName: string,
    actionKey: keyof LearnerProgress['practiceActions'],
    badgeId?: AcademyBadgeId
  ): LearnerProgress;
  syncEarnedBadges(learnerName: string, badgeIds: AcademyBadgeId[]): LearnerProgress;
  issueCertificate(
    learnerName: string,
    role: Role,
    pathId: string,
    pathTitle: string
  ): LearnerProgress;
  resetAcademyProgress(learnerName: string): LearnerProgress;
}

class LocalStorageETraceRepository implements IETraceRepository {
  private liveMemoryCache: ETraceSnapshot | null = null;
  private practiceMemoryCache: ETraceSnapshot | null = null;
  private practiceMode = false;
  private academyMemoryCache: Record<string, LearnerProgress> = {};

  setPracticeMode(enabled: boolean): void {
    this.practiceMode = enabled;
    setBlobNamespace(enabled ? 'practice' : 'live');
  }

  isPracticeMode(): boolean {
    return this.practiceMode;
  }

  private getActiveKey(): string {
    return this.practiceMode ? PRACTICE_STORAGE_KEY : STORAGE_KEY;
  }

  private activeElectionId: string | null = null;

  /** Replace the live (non-practice) ledger with the server's authoritative copy. */
  markDocumentRedacted(documentId: string, reason: string, role: Role, actorName?: string): ETraceSnapshot {
    const snap = this.readStorage();
    const target = snap.documents.find((d) => d.id === documentId);
    if (!target || target.redactedAt) return snap;
    const nowIso = new Date().toISOString();
    const auditEntry = this.buildNextAuditLog(snap, {
      actorId: `usr-role-${role.toLowerCase().replace(/\s+/g, '-')}`,
      actorName: actorName || role,
      actorRole: role,
      action: 'EVIDENCE_REDACTED',
      targetType: 'document',
      targetId: documentId,
      detail: `File bytes of ${target.documentCode} permanently removed. SHA-256 ${target.sha256Hash.slice(0, 12)} retained. Reason: ${reason}`,
    });
    const updated: ETraceSnapshot = {
      ...snap,
      documents: snap.documents.map((d) =>
        d.id === documentId ? { ...d, redactedAt: nowIso, redactionReason: reason } : d
      ),
      auditLogs: [auditEntry, ...snap.auditLogs],
    };
    this.writeStorage(updated);
    void deleteVaultBlob(documentId);
    return updated;
  }

  hydrateRemote(snapshot: ETraceSnapshot): void {
    // Other devices may still hold a cached copy of a file an administrator redacted: purge it.
    for (const d of snapshot.documents) if (d.redactedAt) void deleteVaultBlob(d.id);
    this.liveMemoryCache = snapshot;
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
      } catch {
        // storage quota: in-memory copy remains authoritative for this session
      }
    }
  }

  setActiveElection(electionId: string): void {
    this.activeElectionId = electionId;
  }

  private readScoped(): ETraceSnapshot {
    const snap = this.readStorage();
    return this.activeElectionId ? scopeSnapshot(snap, this.activeElectionId) : snap;
  }

  private readStorage(): ETraceSnapshot {
    const activeCache = this.practiceMode ? this.practiceMemoryCache : this.liveMemoryCache;

    if (typeof window === 'undefined') {
      if (!activeCache) {
        const fresh = createSeedSnapshot();
        if (this.practiceMode) {
          this.practiceMemoryCache = fresh;
        } else {
          this.liveMemoryCache = fresh;
        }
        return fresh;
      }
      return activeCache;
    }

    try {
      const raw = window.localStorage.getItem(this.getActiveKey());
      if (raw) {
        const parsed = JSON.parse(raw) as ETraceSnapshot;
        if (parsed && parsed.schemaVersion === 4 && Array.isArray(parsed.pollingUnits)) {
          if (!parsed.reviewSessions) {
            parsed.reviewSessions = {};
          }
          if (!parsed.ruleSets) {
            parsed.ruleSets = {
              'el-kora-gov-2026': createDefaultRuleSet('el-kora-gov-2026'),
            };
          }
          if (!parsed.unitInvestigationStatus) {
            parsed.unitInvestigationStatus = {};
          }
          // Normalize legacy investigation shapes
          parsed.investigations = (parsed.investigations || []).map((inv) => {
            const rawStatus = inv.status as string;
            const status: InvestigationWorkflowStatus =
              rawStatus === 'active'
                ? 'In review'
                : rawStatus === 'awaiting_source'
                ? 'Awaiting evidence'
                : rawStatus === 'concluded'
                ? 'Closed'
                : (inv.status as InvestigationWorkflowStatus) || 'Open';
            return {
              ...inv,
              status,
              assignedAnalystId: inv.assignedAnalystId || inv.leadAnalystId,
              assignedAnalystName: inv.assignedAnalystName || inv.leadAnalystName,
              attachedDocumentIds: Array.isArray(inv.attachedDocumentIds)
                ? inv.attachedDocumentIds
                : [],
              unresolvedQuestions: Array.isArray(inv.unresolvedQuestions)
                ? inv.unresolvedQuestions
                : [],
              activityLog: Array.isArray(inv.activityLog) ? inv.activityLog : [],
            };
          });
          // Normalize legacy notifications
          parsed.notifications = (parsed.notifications || []).map((n) => ({
            ...n,
            category: (n.category as NotificationCategory) || 'discrepancy_detected',
          }));
          // Normalize legacy reports
          parsed.reports = (parsed.reports || []).map((r) => ({
            ...r,
            targetType: r.targetType || 'election_summary',
            targetId: r.targetId || r.electionId,
            electionTitle: r.electionTitle || 'Kano State Governorship Election 2026 (Demo)',
            locationLabel: r.locationLabel || 'Kano State',
            issueDescription: r.issueDescription || r.scopeSummary,
            generatedBy: r.generatedBy || r.authorTeam,
            ruleSetVersion: r.ruleSetVersion || '2026.1',
            claimIds: Array.isArray(r.claimIds) ? r.claimIds : [],
            documentSnapshots: Array.isArray(r.documentSnapshots) ? r.documentSnapshots : [],
            stageComparisons: Array.isArray(r.stageComparisons) ? r.stageComparisons : [],
            chronologicalEvents: Array.isArray(r.chronologicalEvents) ? r.chronologicalEvents : [],
            verificationResults: Array.isArray(r.verificationResults) ? r.verificationResults : [],
            analystObservations: r.analystObservations || r.scopeSummary,
            unresolvedQuestions: Array.isArray(r.unresolvedQuestions) ? r.unresolvedQuestions : [],
            status: r.status || 'Published',
            isReleasableToPublic:
              typeof r.isReleasableToPublic === 'boolean' ? r.isReleasableToPublic : true,
          }));

          if (this.practiceMode) {
            this.practiceMemoryCache = parsed;
          } else {
            this.liveMemoryCache = parsed;
          }
          return parsed;
        }
      }
    } catch {
      // Fallback to fresh seed if localStorage is unavailable or corrupted
    }

    const fresh = createSeedSnapshot();
    this.writeStorage(fresh);
    return fresh;
  }

  private writeStorage(snapshot: ETraceSnapshot): void {
    if (this.practiceMode) {
      this.practiceMemoryCache = snapshot;
    } else {
      this.liveMemoryCache = snapshot;
    }
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(this.getActiveKey(), JSON.stringify(snapshot));
      } catch {
        // Ignore quota errors in constrained environments
      }
    }
  }

  private buildNextAuditLog(
    snap: ETraceSnapshot,
    params: {
      actorId: string;
      actorName: string;
      actorRole: Role;
      action: string;
      targetType: AuditLog['targetType'];
      targetId: string;
      detail: string;
    }
  ): AuditLog {
    const ordered = [...snap.auditLogs].sort((a, b) => a.sequence - b.sequence);
    const last = ordered[ordered.length - 1];
    const sequence = last ? last.sequence + 1 : 1;
    const previousHash = last ? last.entryHash : '0'.repeat(64);
    const timestamp = new Date().toISOString();
    const id = `aud-${String(sequence).padStart(3, '0')}`;

    const base = {
      id,
      sequence,
      timestamp,
      actorId: params.actorId,
      actorName: params.actorName,
      actorRole: params.actorRole,
      action: params.action,
      targetType: params.targetType,
      targetId: params.targetId,
      previousHash,
      detail: params.detail,
    };

    const entryHash = computeAuditEntryHashSync(base);
    return {
      ...base,
      entryHash,
      integrityHash: entryHash,
    };
  }

  getSnapshot(): ETraceSnapshot {
    return this.readStorage();
  }

  async ensureSeededBlobs(): Promise<void> {
    if (typeof window === 'undefined') return;
    const snap = this.readStorage();
    for (const doc of snap.documents) {
      if (doc.seedTemplateKey && VAULT_SEED_TEMPLATES[doc.seedTemplateKey]) {
        const existing = await getVaultBlob(doc.id);
        if (!existing) {
          const svgString = buildResultSheetSvgString(VAULT_SEED_TEMPLATES[doc.seedTemplateKey]);
          const blob = new Blob([svgString], { type: 'image/svg+xml' });
          await putVaultBlob(doc.id, blob);
        }
      }
    }
  }

  async resetToSeed(): Promise<ETraceSnapshot> {
    if (this.practiceMode) {
      return this.resetPracticeToSeed();
    }
    await clearVaultBlobs();
    const fresh = createSeedSnapshot();
    this.writeStorage(fresh);
    await this.ensureSeededBlobs();
    return fresh;
  }

  async resetPracticeToSeed(): Promise<ETraceSnapshot> {
    const prevMode = this.practiceMode;
    this.setPracticeMode(true);
    await clearPracticeBlobs();
    const fresh = createSeedSnapshot();
    this.writeStorage(fresh);
    await this.ensureSeededBlobs();
    if (!prevMode) {
      this.setPracticeMode(false);
    }
    return fresh;
  }

  getElections(): Election[] {
    return this.readStorage().elections;
  }

  getPollingUnits(): PollingUnit[] {
    return this.readScoped().pollingUnits;
  }

  getVisibleDocuments(role: Role): ResultDocument[] {
    return this.readStorage().documents.filter((d) => canRoleAccessDocument(role, d.accessLevel));
  }

  getHiddenDocumentCount(role: Role): number {
    const all = this.readStorage().documents;
    return all.filter((d) => !canRoleAccessDocument(role, d.accessLevel)).length;
  }

  getDocumentById(id: string): ResultDocument | undefined {
    return this.readStorage().documents.find((d) => d.id === id);
  }

  getDocumentVersionChain(doc: ResultDocument): ResultDocument[] {
    const all = this.readStorage().documents;
    return all
      .filter((d) => d.slotKey === doc.slotKey && d.status !== 'duplicate')
      .sort((a, b) => a.version - b.version);
  }

  findDocumentByHash(sha256Hash: string): ResultDocument | undefined {
    const normalized = sha256Hash.trim().toLowerCase();
    return this.readStorage().documents.find(
      (d) => d.sha256Hash.toLowerCase() === normalized && d.status !== 'duplicate'
    );
  }

  getOverviewMetrics(): OverviewMetrics {
    const snap = this.readScoped();
    const supersededIds = new Set(
      snap.claims.map((c) => c.supersedesClaimId).filter((id): id is string => Boolean(id))
    );
    const verifiedUnits = snap.pollingUnits.filter((u) => u.verificationStatus === 'verified').length;
    const processedDocs = snap.documents.filter((d) => Boolean(snap.reviewSessions?.[d.id])).length;
    const missingCollationCount = snap.collationRecords.filter((c) => c.status === 'missing').length;
    const investigationsOpen = snap.investigations.filter(
      (i) => i.status !== 'Closed' && i.status !== 'Explained'
    ).length;
    const investigationsCompleted = snap.investigations.filter(
      (i) => i.status === 'Closed' || i.status === 'Explained'
    ).length;

    return {
      electionsCount: snap.elections.length,
      totalPollingUnits: snap.pollingUnits.length,
      verifiedUnits,
      pendingUnits: snap.pollingUnits.filter((u) => u.verificationStatus === 'pending').length,
      discrepancyUnits: snap.pollingUnits.filter((u) => u.verificationStatus === 'discrepancy').length,
      criticalUnits: snap.pollingUnits.filter((u) => u.verificationStatus === 'critical').length,
      missingUnits: snap.pollingUnits.filter((u) => u.verificationStatus === 'missing').length,
      duplicateUnits: snap.pollingUnits.filter((u) => u.verificationStatus === 'duplicate').length,
      totalDocuments: snap.documents.length,
      documentsReceived: snap.documents.length,
      documentsProcessed: processedDocs,
      recordsVerified: verifiedUnits,
      pollingUnitDocs: snap.documents.filter((d) => d.stage === 'polling_unit').length,
      wardDocs: snap.documents.filter((d) => d.stage === 'ward').length,
      lgaDocs: snap.documents.filter((d) => d.stage === 'lga').length,
      totalClaims: snap.claims.length,
      confirmedClaims: snap.claims.filter((c) => Boolean(c.confirmedBy)).length,
      supersededClaims: supersededIds.size,
      openDiscrepancies: snap.discrepancies.filter((d) => d.status !== 'explained').length,
      unresolvedDiscrepancies: snap.discrepancies.filter((d) => d.status !== 'explained').length,
      missingDocuments: Math.max(
        missingCollationCount,
        snap.pollingUnits.filter((u) => u.verificationStatus === 'missing').length
      ),
      activeInvestigations: investigationsOpen,
      investigationsOpen,
      investigationsCompleted,
    };
  }

  getDashboardChartsData() {
    const snap = this.readScoped();
    const alerts = runVerificationEngine(snap, snap.ruleSets?.[snap.elections[0]?.id ?? 'el-kora-gov-2026']);

    // 1. Verification progress by stage
    const puVerified = snap.pollingUnits.filter((u) => u.verificationStatus === 'verified').length;
    const puPending = snap.pollingUnits.filter((u) => u.verificationStatus === 'pending').length;
    const puDisc = snap.pollingUnits.filter(
      (u) => u.verificationStatus === 'discrepancy' || u.verificationStatus === 'critical'
    ).length;
    const puMissing = snap.pollingUnits.filter((u) => u.verificationStatus === 'missing').length;

    const wardVerified = snap.collationRecords.filter((c) => c.stage === 'ward' && c.status === 'verified').length;
    const wardPending = snap.collationRecords.filter((c) => c.stage === 'ward' && c.status === 'pending').length;
    const wardDisc = snap.collationRecords.filter((c) => c.stage === 'ward' && c.status === 'discrepancy').length;
    const wardMissing = snap.collationRecords.filter((c) => c.stage === 'ward' && c.status === 'missing').length;

    const elecDocs = snap.documents.filter((d) => d.stage === 'electronic_upload');
    const lgaDocs = snap.documents.filter((d) => d.stage === 'lga');
    const stateDocs = snap.documents.filter((d) => d.stage === 'state');
    const declDocs = snap.documents.filter((d) => d.stage === 'declaration');

    const verificationByStage = [
      {
        stage: 'Polling Unit',
        verified: puVerified,
        pending: puPending,
        discrepancy: puDisc,
        missing: puMissing,
      },
      {
        stage: 'Electronic',
        verified: elecDocs.filter((d) => d.status === 'verified').length,
        pending: elecDocs.filter((d) => d.status === 'pending').length,
        discrepancy: elecDocs.filter((d) => d.status === 'discrepancy' || d.status === 'critical').length,
        missing: Math.max(0, 4 - elecDocs.length),
      },
      {
        stage: 'Ward Collation',
        verified: wardVerified,
        pending: wardPending,
        discrepancy: wardDisc,
        missing: wardMissing,
      },
      {
        stage: 'LGA Collation',
        verified: lgaDocs.filter((d) => d.status === 'verified').length,
        pending: lgaDocs.filter((d) => d.status === 'pending').length,
        discrepancy: lgaDocs.filter((d) => d.status === 'discrepancy' || d.status === 'critical').length,
        missing: Math.max(0, snap.lgas.length - lgaDocs.length),
      },
      {
        stage: 'State Collation',
        verified: stateDocs.filter((d) => d.status === 'verified').length,
        pending: stateDocs.filter((d) => d.status === 'pending').length,
        discrepancy: 0,
        missing: Math.max(0, 1 - stateDocs.length),
      },
      {
        stage: 'Declaration',
        verified: declDocs.filter((d) => d.status === 'verified').length,
        pending: declDocs.filter((d) => d.status === 'pending').length,
        discrepancy: 0,
        missing: Math.max(0, 1 - declDocs.length),
      },
    ];

    // 2. Discrepancy distribution by type & severity
    const distMap = new Map<string, { high: number; medium: number; low: number }>();
    alerts.forEach((a) => {
      const entry = distMap.get(a.category) || { high: 0, medium: 0, low: 0 };
      if (a.severity === 'High') entry.high += 1;
      else if (a.severity === 'Medium') entry.medium += 1;
      else entry.low += 1;
      distMap.set(a.category, entry);
    });
    const discrepancyDistribution = Array.from(distMap.entries()).map(([category, counts]) => ({
      category: category.replace(' difference', ' diff.'),
      ...counts,
    }));

    // 3. Evidence submission timeline (grouped by chronological hour/day window)
    const buckets: Array<{ label: string; start: string; end: string }> = [
      { label: 'Nov 14 16:00', start: '2026-11-14T00:00:00Z', end: '2026-11-14T17:15:00Z' },
      { label: 'Nov 14 17:30', start: '2026-11-14T17:15:01Z', end: '2026-11-14T18:00:00Z' },
      { label: 'Nov 14 18:30', start: '2026-11-14T18:00:01Z', end: '2026-11-14T20:00:00Z' },
      { label: 'Nov 14 21:30', start: '2026-11-14T20:00:01Z', end: '2026-11-14T23:59:59Z' },
      { label: 'Nov 15 02:30', start: '2026-11-15T00:00:00Z', end: '2026-11-15T05:00:00Z' },
      { label: 'Nov 15+', start: '2026-11-15T05:00:01Z', end: '2099-12-31T23:59:59Z' },
    ];
    const submissionTimeline = buckets.map((b) => {
      const inBucket = snap.documents.filter(
        (d) => d.uploadedAt >= b.start && d.uploadedAt <= b.end
      );
      return {
        slot: b.label,
        official: inBucket.filter((d) => d.sourceClassification === 'Official record').length,
        observer: inBucket.filter((d) => d.sourceClassification === 'Observer submission').length,
        supporting: inBucket.filter((d) => d.sourceClassification === 'Supporting evidence').length,
        total: inBucket.length,
      };
    });

    // 4. Reconstruction progress by LGA
    const reconstructionByLga = snap.lgas.map((lga) => {
      const units = snap.pollingUnits.filter((u) => u.lgaId === lga.id);
      return {
        lga: lga.name,
        verified: units.filter((u) => u.verificationStatus === 'verified').length,
        discrepancy: units.filter(
          (u) => u.verificationStatus === 'discrepancy' || u.verificationStatus === 'critical'
        ).length,
        pending: units.filter(
          (u) => u.verificationStatus === 'pending' || u.verificationStatus === 'duplicate'
        ).length,
        missing: units.filter((u) => u.verificationStatus === 'missing').length,
      };
    });

    return {
      verificationByStage,
      discrepancyDistribution,
      submissionTimeline,
      reconstructionByLga,
    };
  }

  getPollingUnitForensicBundle(pollingUnitId: string) {
    const snap = this.readStorage();
    return {
      pollingUnit: snap.pollingUnits.find((u) => u.id === pollingUnitId),
      documents: snap.documents.filter((d) => d.pollingUnitId === pollingUnitId),
      claims: snap.claims.filter((c) => c.pollingUnitId === pollingUnitId),
      discrepancies: snap.discrepancies.filter((d) => d.pollingUnitId === pollingUnitId),
    };
  }

  getActiveClaimsForUnit(pollingUnitId: string, stage?: ElectionStage): ExtractedFigure[] {
    const snap = this.readStorage();
    const unitClaims = snap.claims.filter(
      (c) => c.pollingUnitId === pollingUnitId && (!stage || c.stage === stage)
    );
    const supersededIds = new Set(
      unitClaims.map((c) => c.supersedesClaimId).filter((id): id is string => Boolean(id))
    );
    return unitClaims.filter((c) => !supersededIds.has(c.id));
  }

  appendClaim(
    claimInput: Omit<ExtractedFigure, 'id' | 'recordedAt'>,
    actorRole: Role = 'Verification Analyst'
  ): { snapshot: ETraceSnapshot; newClaim: ExtractedFigure } {
    const snap = this.readStorage();
    const newClaim: ExtractedFigure = {
      ...claimInput,
      id: `clm-${String(snap.claims.length + 1).padStart(4, '0')}`,
      recordedAt: new Date().toISOString(),
    };

    const actorName =
      snap.users.find((u) => u.id === newClaim.enteredBy)?.name ?? 'Verification Analyst';

    const auditEntry = this.buildNextAuditLog(snap, {
      actorId: newClaim.enteredBy,
      actorName,
      actorRole,
      action: newClaim.supersedesClaimId ? 'CLAIM_SUPERSEDED' : 'CLAIM_APPENDED',
      targetType: 'claim',
      targetId: newClaim.id,
      detail: newClaim.supersedesClaimId
        ? `Appended superseding claim ${newClaim.id} replacing ${newClaim.supersedesClaimId} (value: ${newClaim.value}).`
        : `Appended new claim ${newClaim.id} (value: ${newClaim.value}).`,
    });

    const updated: ETraceSnapshot = {
      ...snap,
      claims: [...snap.claims, newClaim],
      auditLogs: [auditEntry, ...snap.auditLogs],
    };

    this.writeStorage(updated);
    return { snapshot: updated, newClaim };
  }

  async registerEvidenceDocument(
    input: RegisterEvidenceInput,
    role: Role,
    actorName?: string
  ): Promise<{ snapshot: ETraceSnapshot; document: ResultDocument }> {
    const snap = this.readStorage();
    const locationKey =
      input.pollingUnitId || input.wardId || input.lgaId || input.locationLabel;
    const slotKey = `${input.electionId}:${locationKey}:${input.category}`;

    // Immutability rule: never replace existing files; compute N+1 version in slot
    const existingInSlot = snap.documents
      .filter((d) => d.slotKey === slotKey && d.status !== 'duplicate')
      .sort((a, b) => b.version - a.version);
    const latestInSlot = existingInSlot[0];
    const nextVersion = input.duplicateOfDocumentId
      ? 1
      : latestInSlot
      ? latestInSlot.version + 1
      : 1;

    // Sequential Document ID format: ETR-2026-000123
    const existingMaxNum = snap.documents.reduce((max, d) => {
      const m = d.documentCode.match(/ETR-\d{4}-(\d+)/);
      return m ? Math.max(max, parseInt(m[1], 10)) : max;
    }, 122);
    const nextSeq = existingMaxNum + 1;
    const documentCode = `ETR-2026-${String(nextSeq).padStart(6, '0')}`;
    const docId = `doc-vault-${nextSeq}`;
    const nowIso = new Date().toISOString();

    const evidenceSourceId = `ev-src-${String(snap.evidenceSources.length + 1).padStart(2, '0')}`;
    const resolvedActorName = actorName || input.collectorName || role;

    const newEvidenceSource: EvidenceSource = {
      id: evidenceSourceId,
      label: `${input.sourceOrganization} (${input.sourceClassification})`,
      sourceType:
        input.sourceClassification === 'Official record'
          ? 'official_gazette'
          : input.sourceClassification === 'Observer submission'
          ? 'field_observer'
          : 'civic_portal',
      collectorId: `usr-role-${role.toLowerCase().replace(/\s+/g, '-')}`,
      collectorName: input.collectorName,
      deviceFingerprint: 'WEB-CRYPTO-BROWSER-CLIENT',
      chainCustodyVerified: true,
      submittedAt: nowIso,
    };

    const newDocument: ResultDocument = {
      id: docId,
      electionId: input.electionId,
      stage: input.stage,
      pollingUnitId: input.pollingUnitId,
      wardId: input.wardId,
      lgaId: input.lgaId,
      locationLabel: input.locationLabel,
      slotKey,
      category: input.category,
      sourceClassification: input.sourceClassification,
      accessLevel: input.accessLevel,
      sourceOrganization: input.sourceOrganization,
      collectorName: input.collectorName,
      originalCreatedAt: input.originalCreatedAt || undefined,
      formType: input.category,
      documentCode,
      fileName: input.fileName,
      sha256Hash: input.sha256Hash,
      fileSizeBytes: input.fileSizeBytes,
      mimeType: input.mimeType,
      capturedAt: input.originalCreatedAt || nowIso,
      uploadedAt: nowIso,
      uploadedBy: resolvedActorName,
      evidenceSourceId,
      version: nextVersion,
      previousDocumentId: input.duplicateOfDocumentId
        ? undefined
        : latestInSlot?.id,
      duplicateOfDocumentId: input.duplicateOfDocumentId,
      status: input.duplicateOfDocumentId ? 'duplicate' : 'pending',
      notes: input.notes,
      lastVerifiedAt: nowIso,
      lastVerifyResult: 'match',
    };

    // Store raw binary blob in IndexedDB
    await putVaultBlob(docId, input.blob);
    if (!this.practiceMode) {
      // Server recomputes the SHA-256 and stores a write-once copy; failure is surfaced by the next sync.
      void uploadEvidenceBlob(input.sha256Hash, input.blob);
    }

    const action = input.duplicateOfDocumentId
      ? 'DUPLICATE_HASH_QUARANTINED'
      : nextVersion > 1
      ? 'VERSION_ADDED'
      : 'DOCUMENT_REGISTERED';

    const detail = input.duplicateOfDocumentId
      ? `Registered duplicate submission ${documentCode} matching SHA-256 of existing record without replacing original.`
      : nextVersion > 1
      ? `Registered ${documentCode} as Version ${nextVersion} for slot ${input.locationLabel} (${input.category}).`
      : `Registered ${documentCode} (${input.category}, ${input.sourceClassification}, ${input.accessLevel}) with SHA-256 ${input.sha256Hash.slice(0, 12)}.`;

    const auditEntry = this.buildNextAuditLog(snap, {
      actorId: `usr-role-${role.toLowerCase().replace(/\s+/g, '-')}`,
      actorName: resolvedActorName,
      actorRole: role,
      action,
      targetType: 'document',
      targetId: docId,
      detail,
    });

    const newEvent: ResultEvent = {
      id: `evt-${String(snap.resultEvents.length + 1).padStart(2, '0')}`,
      electionId: input.electionId,
      pollingUnitId: input.pollingUnitId || 'pu-001',
      stage: input.stage,
      eventType: input.duplicateOfDocumentId ? 'duplicate_detected' : 'evidence_registered',
      title: `${documentCode} registered (${input.category})`,
      description: detail,
      documentId: docId,
      actorId: auditEntry.actorId,
      actorName: resolvedActorName,
      occurredAt: nowIso,
    };

    const newNotif: Notification = {
      id: `notif-${Date.now()}`,
      category: 'new_evidence',
      title: `New evidence registered: ${documentCode}`,
      body: `${input.category} for ${input.locationLabel} hashed (${input.sha256Hash.slice(0, 10)}...) and appended to Vault.`,
      severity: input.duplicateOfDocumentId ? 'amber' : 'verified',
      createdAt: nowIso,
      read: false,
      pollingUnitId: input.pollingUnitId,
      href: `/evidence-vault/${docId}`,
    };

    const updated: ETraceSnapshot = {
      ...snap,
      evidenceSources: [...snap.evidenceSources, newEvidenceSource],
      documents: [newDocument, ...snap.documents],
      resultEvents: [newEvent, ...snap.resultEvents],
      auditLogs: [auditEntry, ...snap.auditLogs],
      notifications: [newNotif, ...snap.notifications],
    };

    this.writeStorage(updated);
    return { snapshot: updated, document: newDocument };
  }

  updateDocumentStatus(
    documentId: string,
    status: VerificationStatus,
    role: Role,
    actorName?: string,
    note?: string
  ): ETraceSnapshot {
    const snap = this.readStorage();
    const target = snap.documents.find((d) => d.id === documentId);
    if (!target) return snap;

    const resolvedActor = actorName || role;
    const auditEntry = this.buildNextAuditLog(snap, {
      actorId: `usr-role-${role.toLowerCase().replace(/\s+/g, '-')}`,
      actorName: resolvedActor,
      actorRole: role,
      action: 'DOCUMENT_STATUS_CHANGED',
      targetType: 'document',
      targetId: documentId,
      detail: `Changed ${target.documentCode} status from ${target.status} to ${status}${note ? `: ${note}` : ''}.`,
    });

    const updated: ETraceSnapshot = {
      ...snap,
      documents: snap.documents.map((d) =>
        d.id === documentId
          ? { ...d, status, notes: note ? note : d.notes }
          : d
      ),
      auditLogs: [auditEntry, ...snap.auditLogs],
    };
    this.writeStorage(updated);
    return updated;
  }

  recordFingerprintVerification(
    documentId: string,
    result: 'match' | 'mismatch',
    role: Role,
    actorName?: string
  ): ETraceSnapshot {
    const snap = this.readStorage();
    const target = snap.documents.find((d) => d.id === documentId);
    if (!target) return snap;

    const nowIso = new Date().toISOString();
    const resolvedActor = actorName || role;
    const auditEntry = this.buildNextAuditLog(snap, {
      actorId: `usr-role-${role.toLowerCase().replace(/\s+/g, '-')}`,
      actorName: resolvedActor,
      actorRole: role,
      action: 'FINGERPRINT_REVERIFIED',
      targetType: 'document',
      targetId: documentId,
      detail: `Re-computed SHA-256 fingerprint for ${target.documentCode}: ${result.toUpperCase()}.`,
    });

    const updated: ETraceSnapshot = {
      ...snap,
      documents: snap.documents.map((d) =>
        d.id === documentId
          ? { ...d, lastVerifiedAt: nowIso, lastVerifyResult: result }
          : d
      ),
      auditLogs: [auditEntry, ...snap.auditLogs],
    };
    this.writeStorage(updated);
    return updated;
  }

  logDocumentAction(
    documentId: string,
    action: 'DOCUMENT_VIEWED' | 'DOCUMENT_DOWNLOADED',
    role: Role,
    actorName?: string,
    detail?: string
  ): ETraceSnapshot {
    const snap = this.readStorage();
    const target = snap.documents.find((d) => d.id === documentId);
    if (!target) return snap;

    const resolvedActor = actorName || role;
    const auditEntry = this.buildNextAuditLog(snap, {
      actorId: `usr-role-${role.toLowerCase().replace(/\s+/g, '-')}`,
      actorName: resolvedActor,
      actorRole: role,
      action,
      targetType: 'document',
      targetId: documentId,
      detail:
        detail ||
        `${action === 'DOCUMENT_VIEWED' ? 'Viewed' : 'Downloaded'} ${target.documentCode} (${target.fileName}).`,
    });

    const updated: ETraceSnapshot = {
      ...snap,
      auditLogs: [auditEntry, ...snap.auditLogs],
    };
    this.writeStorage(updated);
    return updated;
  }

  logEvidencePackageExport(
    role: Role,
    exportedCount: number,
    actorName?: string
  ): ETraceSnapshot {
    const snap = this.readStorage();
    const resolvedActor = actorName || role;
    const auditEntry = this.buildNextAuditLog(snap, {
      actorId: `usr-role-${role.toLowerCase().replace(/\s+/g, '-')}`,
      actorName: resolvedActor,
      actorRole: role,
      action: 'EVIDENCE_PACKAGE_EXPORTED',
      targetType: 'system',
      targetId: 'vault-manifest',
      detail: `Exported JSON evidence manifest containing ${exportedCount} accessible documents and SHA-256 fingerprints.`,
    });

    const updated: ETraceSnapshot = {
      ...snap,
      auditLogs: [auditEntry, ...snap.auditLogs],
    };
    this.writeStorage(updated);
    return updated;
  }

  verifyAuditChain(): ChainVerificationResult {
    return verifyAuditLogChain(this.readStorage().auditLogs);
  }

  private findActiveClaimForField(
    snap: ETraceSnapshot,
    doc: ResultDocument,
    field: ReviewableExtractedField
  ): ExtractedFigure | undefined {
    if (!doc.pollingUnitId) return undefined;
    if (!field.candidateId && !field.claimField) return undefined;
    const supersededIds = new Set(
      snap.claims.map((c) => c.supersedesClaimId).filter((id): id is string => Boolean(id))
    );
    return snap.claims.find(
      (c) =>
        !supersededIds.has(c.id) &&
        c.pollingUnitId === doc.pollingUnitId &&
        c.stage === doc.stage &&
        (field.candidateId
          ? c.candidateId === field.candidateId
          : c.field === field.claimField)
    );
  }

  private resolveUserIdByName(snap: ETraceSnapshot, name: string, role: Role): string {
    const matched = snap.users.find(
      (u) => u.name.toLowerCase() === name.trim().toLowerCase()
    );
    return matched ? matched.id : `usr-role-${role.toLowerCase().replace(/\s+/g, '-')}`;
  }

  saveReviewSession(
    session: DocumentReviewSession,
    role: Role,
    actorName?: string
  ): ETraceSnapshot {
    const snap = this.readStorage();
    const doc = snap.documents.find((d) => d.id === session.documentId);
    const resolvedActor = actorName || role;

    const auditEntry = this.buildNextAuditLog(snap, {
      actorId: this.resolveUserIdByName(snap, resolvedActor, role),
      actorName: resolvedActor,
      actorRole: role,
      action: 'AI_EXTRACTION_RUN',
      targetType: 'document',
      targetId: session.documentId,
      detail: `Extracted ${session.fields.length} fields from ${
        doc?.documentCode ?? session.documentId
      } via ${session.modelLabel}.`,
    });

    const newEvents: ResultEvent[] = doc?.pollingUnitId
      ? [
          {
            id: `evt-${String(snap.resultEvents.length + 1).padStart(2, '0')}`,
            electionId: doc.electionId,
            pollingUnitId: doc.pollingUnitId,
            stage: doc.stage,
            eventType: 'figure_extracted',
            title: `AI extraction proposed ${session.fields.length} fields for ${doc.documentCode}`,
            description: `Mode: ${session.modelLabel}. Fields below 0.85 confidence flagged for mandatory human review.`,
            documentId: doc.id,
            actorId: auditEntry.actorId,
            actorName: resolvedActor,
            occurredAt: new Date().toISOString(),
          },
          ...snap.resultEvents,
        ]
      : snap.resultEvents;

    const newNotif: Notification = {
      id: `notif-${Date.now()}`,
      category: 'processing_complete',
      title: `AI extraction complete: ${doc?.documentCode ?? session.documentId}`,
      body: `Proposed ${session.fields.length} fields via ${session.modelLabel}. Ready for human verification.`,
      severity: session.fields.some((f) => f.confidence < 0.85) ? 'amber' : 'info',
      createdAt: new Date().toISOString(),
      read: false,
      pollingUnitId: doc?.pollingUnitId,
      href: `/evidence-vault/${session.documentId}/review`,
    };

    const updated: ETraceSnapshot = {
      ...snap,
      reviewSessions: {
        ...snap.reviewSessions,
        [session.documentId]: session,
      },
      resultEvents: newEvents,
      auditLogs: [auditEntry, ...snap.auditLogs],
      notifications: [newNotif, ...snap.notifications],
    };

    this.writeStorage(updated);
    return updated;
  }

  submitFieldReview(params: {
    documentId: string;
    fieldId: string;
    reviewerName: string;
    reviewerRole: Role;
    action: 'confirm' | 'edit' | 'accept_as_read' | 'reject';
    proposedValue: string | number | null;
    reason?: string;
  }): { snapshot: ETraceSnapshot; outcome: string } {
    const snap = this.readStorage();
    const session = snap.reviewSessions[params.documentId];
    const doc = snap.documents.find((d) => d.id === params.documentId);
    if (!session || !doc) {
      throw new Error('Review session or document not found.');
    }

    const field = session.fields.find((f) => f.id === params.fieldId);
    if (!field) {
      throw new Error('Extracted field not found.');
    }

    const cleanName = params.reviewerName.trim();
    if (!cleanName) {
      throw new Error('Reviewer identity is required.');
    }

    const cleanReason = params.reason?.trim() || undefined;
    const nowIso = new Date().toISOString();

    const normalizeVal = (val: string | number | null): string => {
      if (val === null || val === undefined) return '';
      return String(val).trim();
    };

    const parsedValue: string | number | null =
      params.action === 'reject'
        ? field.currentValue
        : field.valueType === 'number'
        ? params.proposedValue === null || String(params.proposedValue).trim() === ''
          ? null
          : Number(params.proposedValue)
        : params.proposedValue === null
        ? null
        : String(params.proposedValue).trim();

    if (params.action !== 'reject' && (parsedValue === null || (field.valueType === 'number' && Number.isNaN(Number(parsedValue))))) {
      throw new Error('A valid value is required before confirming this field.');
    }

    const confirmation: ReviewerConfirmation = {
      reviewerName: cleanName,
      reviewerRole: params.reviewerRole,
      value: parsedValue,
      decidedAt: nowIso,
      action: params.action,
      reason: cleanReason,
    };

    let nextField: ReviewableExtractedField = { ...field };
    let auditAction = 'FIELD_REVIEWED';
    let auditDetail = '';
    let outcome = '';
    let claimsToAppend: ExtractedFigure[] = [];
    let eventToAppend: ResultEvent | null = null;

    const maybeCommitNumericClaim = (
      finalValue: string | number | null,
      enteredByName: string,
      confirmedByName: string,
      reasonNote?: string
    ) => {
      if (
        field.valueType !== 'number' ||
        finalValue === null ||
        (!field.candidateId && !field.claimField) ||
        !doc.pollingUnitId
      ) {
        return;
      }
      const numericVal = Number(finalValue);
      if (Number.isNaN(numericVal)) return;

      const existingActive = this.findActiveClaimForField(snap, doc, field);
      const isSuperseding = Boolean(existingActive && (existingActive.value !== numericVal || existingActive.documentId === doc.id));

      if (existingActive && existingActive.documentId === doc.id && existingActive.value === numericVal) {
        nextField.committedClaimId = existingActive.id;
        return;
      }

      const newClaim: ExtractedFigure = {
        id: `clm-${String(snap.claims.length + claimsToAppend.length + 1).padStart(4, '0')}`,
        documentId: doc.id,
        stage: doc.stage,
        pollingUnitId: doc.pollingUnitId,
        candidateId: field.candidateId,
        field: field.claimField,
        value: numericVal,
        enteredBy: this.resolveUserIdByName(snap, enteredByName, params.reviewerRole),
        confirmedBy: this.resolveUserIdByName(snap, confirmedByName, params.reviewerRole),
        confidence: field.confidence,
        recordedAt: nowIso,
        supersedesClaimId: isSuperseding ? existingActive?.id : undefined,
        correctionReason: isSuperseding
          ? reasonNote || 'Confirmed double-entry review value superseding prior claim.'
          : reasonNote,
        boundingBox: field.boundingBox,
        sourceFieldKey: field.fieldKey,
      };

      claimsToAppend.push(newClaim);
      nextField.committedClaimId = newClaim.id;

      eventToAppend = {
        id: `evt-${String(snap.resultEvents.length + 1).padStart(2, '0')}`,
        electionId: doc.electionId,
        pollingUnitId: doc.pollingUnitId,
        stage: doc.stage,
        eventType: isSuperseding ? 'claim_superseded' : 'double_entry_confirmed',
        title: isSuperseding
          ? `Confirmed correction for ${field.label} (${doc.documentCode})`
          : `Double-entry confirmed ${field.label} (${doc.documentCode})`,
        description: `${confirmedByName} agreed with ${enteredByName} on value ${numericVal}${
          isSuperseding && existingActive ? `, superseding claim ${existingActive.id}` : ''
        }.`,
        documentId: doc.id,
        actorId: newClaim.confirmedBy || newClaim.enteredBy,
        actorName: confirmedByName,
        occurredAt: nowIso,
      };
    };

    // Case 1: Third reviewer adjudication
    if (field.needsThirdReviewer) {
      if (
        field.reviewer1 &&
        cleanName.toLowerCase() === field.reviewer1.reviewerName.toLowerCase()
      ) {
        throw new Error('Third reviewer must be distinct from Reviewer 1.');
      }
      if (
        field.reviewer2 &&
        cleanName.toLowerCase() === field.reviewer2.reviewerName.toLowerCase()
      ) {
        throw new Error('Third reviewer must be distinct from Reviewer 2.');
      }
      if (!cleanReason) {
        throw new Error('A written adjudication reason is required for third-reviewer resolution.');
      }

      nextField.reviewer3 = confirmation;
      nextField.needsThirdReviewer = false;
      nextField.requiresHumanResolution = false;

      if (params.action === 'reject') {
        nextField.status = 'Rejected';
        auditAction = 'THIRD_REVIEWER_REJECTED';
        auditDetail = `Third reviewer ${cleanName} rejected field "${field.label}" on ${doc.documentCode}. Reason: ${cleanReason}`;
        outcome = 'rejected';
      } else {
        nextField.currentValue = parsedValue;
        nextField.status = 'Confirmed';
        maybeCommitNumericClaim(
          parsedValue,
          field.reviewer1?.reviewerName || cleanName,
          cleanName,
          `Third-reviewer adjudication: ${cleanReason}`
        );
        auditAction = 'THIRD_REVIEWER_ADJUDICATED';
        auditDetail = `Third reviewer ${cleanName} adjudicated "${field.label}" on ${doc.documentCode} as ${parsedValue}. Reason: ${cleanReason}`;
        outcome = 'confirmed';
      }
    } else if (!field.reviewer1) {
      // Case 2: Reviewer 1 entry
      if (field.requiresHumanResolution) {
        if (params.action === 'confirm') {
          throw new Error(
            'Fields under 0.85 confidence require a human edit or Accept as read with a written reason.'
          );
        }
        if (params.action === 'accept_as_read' && !cleanReason) {
          throw new Error('Accept as read requires a written reason.');
        }
      }

      nextField.reviewer1 = confirmation;
      if (params.action === 'reject') {
        nextField.status = 'Rejected';
        nextField.requiresHumanResolution = false;
        auditAction = 'FIELD_REJECTED';
        auditDetail = `${cleanName} rejected "${field.label}" on ${doc.documentCode}${
          cleanReason ? `. Reason: ${cleanReason}` : '.'
        }`;
        outcome = 'rejected';
      } else {
        nextField.currentValue = parsedValue;
        nextField.requiresHumanResolution = false;
        if (params.action === 'accept_as_read' && cleanReason) {
          nextField.acceptAsReadReason = cleanReason;
        }
        nextField.status = 'Extracted';
        auditAction =
          params.action === 'edit'
            ? 'FIELD_EDITED_R1'
            : params.action === 'accept_as_read'
            ? 'FIELD_ACCEPTED_LOW_CONF_R1'
            : 'FIELD_CONFIRMED_R1';
        auditDetail = `Reviewer 1 (${cleanName}) recorded "${field.label}" = ${parsedValue} on ${doc.documentCode} (${params.action})${
          cleanReason ? `. Reason: ${cleanReason}` : ''
        }. Awaiting second reviewer.`;
        outcome = 'awaiting_r2';
      }
    } else if (!field.reviewer2) {
      // Case 3: Reviewer 2 double-entry check
      if (cleanName.toLowerCase() === field.reviewer1.reviewerName.toLowerCase()) {
        throw new Error(
          `Second reviewer must be a different analyst from Reviewer 1 (${field.reviewer1.reviewerName}).`
        );
      }

      nextField.reviewer2 = confirmation;
      const valuesMatch =
        params.action !== 'reject' &&
        field.reviewer1.action !== 'reject' &&
        normalizeVal(parsedValue) === normalizeVal(field.reviewer1.value);

      if (valuesMatch) {
        nextField.currentValue = parsedValue;
        nextField.status = 'Confirmed';
        nextField.requiresHumanResolution = false;
        nextField.needsThirdReviewer = false;
        maybeCommitNumericClaim(
          parsedValue,
          field.reviewer1.reviewerName,
          cleanName,
          cleanReason || field.acceptAsReadReason || field.reviewer1.reason
        );
        auditAction = 'FIELD_DOUBLE_CONFIRMED';
        auditDetail = `Double-entry match on ${doc.documentCode} for "${field.label}" = ${parsedValue} (${field.reviewer1.reviewerName} and ${cleanName}).`;
        outcome = 'confirmed';
      } else {
        nextField.needsThirdReviewer = true;
        nextField.status = 'Needs review';
        auditAction = 'DOUBLE_ENTRY_DISAGREEMENT';
        auditDetail = `Disagreement on ${doc.documentCode} for "${field.label}": ${
          field.reviewer1.reviewerName
        } entered ${
          field.reviewer1.action === 'reject' ? 'REJECTED' : field.reviewer1.value
        }, whereas ${cleanName} entered ${
          params.action === 'reject' ? 'REJECTED' : parsedValue
        }. Escalated to third reviewer.`;
        outcome = 'disagreement';
      }
    } else {
      throw new Error('This field has already completed review.');
    }

    const updatedFields = session.fields.map((f) =>
      f.id === field.id ? nextField : f
    );
    const updatedSession: DocumentReviewSession = {
      ...session,
      fields: updatedFields,
    };

    const primaryAudit = this.buildNextAuditLog(snap, {
      actorId: this.resolveUserIdByName(snap, cleanName, params.reviewerRole),
      actorName: cleanName,
      actorRole: params.reviewerRole,
      action: auditAction,
      targetType: claimsToAppend.length > 0 ? 'claim' : 'document',
      targetId: claimsToAppend.length > 0 ? claimsToAppend[0].id : doc.id,
      detail: auditDetail,
    });

    const allNonRejectedConfirmed = updatedFields
      .filter((f) => f.status !== 'Rejected')
      .every((f) => f.status === 'Confirmed');

    const updatedDocs = snap.documents.map((d) => {
      if (d.id !== doc.id) return d;
      if (allNonRejectedConfirmed && d.status === 'pending') {
        return { ...d, status: 'verified' as VerificationStatus };
      }
      return d;
    });

    const updated: ETraceSnapshot = {
      ...snap,
      documents: updatedDocs,
      claims: [...snap.claims, ...claimsToAppend],
      resultEvents: eventToAppend
        ? [eventToAppend, ...snap.resultEvents]
        : snap.resultEvents,
      reviewSessions: {
        ...snap.reviewSessions,
        [doc.id]: updatedSession,
      },
      auditLogs: [primaryAudit, ...snap.auditLogs],
    };

    this.writeStorage(updated);
    return { snapshot: updated, outcome };
  }

  correctConfirmedField(params: {
    documentId: string;
    fieldId: string;
    reviewerName: string;
    reviewerRole: Role;
    newValue: string | number;
    reason: string;
  }): ETraceSnapshot {
    const snap = this.readStorage();
    const session = snap.reviewSessions[params.documentId];
    const doc = snap.documents.find((d) => d.id === params.documentId);
    if (!session || !doc) {
      throw new Error('Review session or document not found.');
    }

    const field = session.fields.find((f) => f.id === params.fieldId);
    if (!field) {
      throw new Error('Field not found.');
    }

    const cleanReason = params.reason.trim();
    if (!cleanReason) {
      throw new Error('A written reason is required to supersede a confirmed figure.');
    }

    const cleanName = params.reviewerName.trim();
    const nowIso = new Date().toISOString();
    const parsedValue =
      field.valueType === 'number' ? Number(params.newValue) : String(params.newValue).trim();

    if (field.valueType === 'number' && Number.isNaN(Number(parsedValue))) {
      throw new Error('A valid numeric value is required.');
    }

    let claimsToAppend: ExtractedFigure[] = [];
    let newClaimId = field.committedClaimId;
    let eventToAppend: ResultEvent | null = null;

    if (
      field.valueType === 'number' &&
      doc.pollingUnitId &&
      (field.candidateId || field.claimField)
    ) {
      const prevClaim =
        (field.committedClaimId
          ? snap.claims.find((c) => c.id === field.committedClaimId)
          : undefined) || this.findActiveClaimForField(snap, doc, field);

      const newClaim: ExtractedFigure = {
        id: `clm-${String(snap.claims.length + 1).padStart(4, '0')}`,
        documentId: doc.id,
        stage: doc.stage,
        pollingUnitId: doc.pollingUnitId,
        candidateId: field.candidateId,
        field: field.claimField,
        value: Number(parsedValue),
        enteredBy: this.resolveUserIdByName(snap, cleanName, params.reviewerRole),
        confirmedBy: this.resolveUserIdByName(snap, cleanName, params.reviewerRole),
        confidence: 1,
        recordedAt: nowIso,
        supersedesClaimId: prevClaim?.id,
        correctionReason: cleanReason,
        boundingBox: field.boundingBox,
        sourceFieldKey: field.fieldKey,
      };
      claimsToAppend.push(newClaim);
      newClaimId = newClaim.id;

      eventToAppend = {
        id: `evt-${String(snap.resultEvents.length + 1).padStart(2, '0')}`,
        electionId: doc.electionId,
        pollingUnitId: doc.pollingUnitId,
        stage: doc.stage,
        eventType: 'claim_superseded',
        title: `Superseding claim recorded for ${field.label} (${doc.documentCode})`,
        description: `${cleanName} updated ${field.currentValue} to ${parsedValue}. Reason: ${cleanReason}`,
        documentId: doc.id,
        actorId: newClaim.enteredBy,
        actorName: cleanName,
        occurredAt: nowIso,
      };
    }

    const updatedFields = session.fields.map((f) =>
      f.id === field.id
        ? {
            ...f,
            currentValue: parsedValue,
            committedClaimId: newClaimId,
            reviewer3: {
              reviewerName: cleanName,
              reviewerRole: params.reviewerRole,
              value: parsedValue,
              decidedAt: nowIso,
              action: 'edit' as const,
              reason: cleanReason,
            },
          }
        : f
    );

    const auditEntry = this.buildNextAuditLog(snap, {
      actorId: this.resolveUserIdByName(snap, cleanName, params.reviewerRole),
      actorName: cleanName,
      actorRole: params.reviewerRole,
      action: claimsToAppend.length > 0 ? 'CLAIM_SUPERSEDED' : 'FIELD_CORRECTED',
      targetType: claimsToAppend.length > 0 ? 'claim' : 'document',
      targetId: claimsToAppend.length > 0 ? claimsToAppend[0].id : doc.id,
      detail: `Superseded "${field.label}" on ${doc.documentCode} (${field.currentValue} -> ${parsedValue}). Reason: ${cleanReason}`,
    });

    const updated: ETraceSnapshot = {
      ...snap,
      claims: [...snap.claims, ...claimsToAppend],
      resultEvents: eventToAppend
        ? [eventToAppend, ...snap.resultEvents]
        : snap.resultEvents,
      reviewSessions: {
        ...snap.reviewSessions,
        [doc.id]: {
          ...session,
          fields: updatedFields,
        },
      },
      auditLogs: [auditEntry, ...snap.auditLogs],
    };

    this.writeStorage(updated);
    return updated;
  }

  search(query: string, role: Role = 'Verification Analyst'): SearchResultItem[] {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const snap = this.readScoped();
    const results: SearchResultItem[] = [];

    for (const pu of snap.pollingUnits) {
      if (
        pu.name.toLowerCase().includes(q) ||
        pu.code.toLowerCase().includes(q) ||
        (pu.scenarioLabel && pu.scenarioLabel.toLowerCase().includes(q))
      ) {
        results.push({
          type: 'polling_unit',
          id: pu.id,
          code: pu.code,
          title: pu.name,
          subtitle: pu.scenarioLabel ?? `Registered ${pu.registeredVoters} · Accredited ${pu.accreditedVoters}`,
          status: pu.verificationStatus,
          pollingUnitId: pu.id,
        });
      }
    }

    for (const doc of snap.documents) {
      if (!canRoleAccessDocument(role, doc.accessLevel)) continue;
      if (
        doc.documentCode.toLowerCase().includes(q) ||
        doc.id.toLowerCase().includes(q) ||
        doc.sha256Hash.toLowerCase().includes(q) ||
        doc.locationLabel.toLowerCase().includes(q)
      ) {
        results.push({
          type: 'document',
          id: doc.id,
          code: doc.documentCode,
          title: `${doc.category} (v${doc.version})`,
          subtitle: `${doc.locationLabel} · ${doc.sourceClassification}`,
          status: doc.status,
          hash: doc.sha256Hash,
          pollingUnitId: doc.pollingUnitId,
        });
      }
    }

    for (const disc of snap.discrepancies) {
      if (disc.title.toLowerCase().includes(q) || disc.summary.toLowerCase().includes(q)) {
        results.push({
          type: 'discrepancy',
          id: disc.id,
          code: disc.id.toUpperCase(),
          title: disc.title,
          subtitle: `Investigative Lead · ${disc.affectedStage.replace('_', ' ')}`,
          status: disc.severity === 'critical' ? 'critical' : 'discrepancy',
          pollingUnitId: disc.pollingUnitId,
        });
      }
    }

    return results.slice(0, 12);
  }

  markNotificationRead(notificationId: string): ETraceSnapshot {
    const snap = this.readStorage();
    const updated: ETraceSnapshot = {
      ...snap,
      notifications: snap.notifications.map((n: Notification) =>
        n.id === notificationId ? { ...n, read: true } : n
      ),
    };
    this.writeStorage(updated);
    return updated;
  }

  markAllNotificationsRead(): ETraceSnapshot {
    const snap = this.readStorage();
    const updated: ETraceSnapshot = {
      ...snap,
      notifications: snap.notifications.map((n: Notification) => ({ ...n, read: true })),
    };
    this.writeStorage(updated);
    return updated;
  }

  getCandidateTalliesComparison(): Array<{
    candidate: Candidate;
    pollingUnitTotal: number;
    wardCollationTotal: number;
    variance: number;
  }> {
    const snap = this.readScoped();
    const supersededIds = new Set(
      snap.claims.map((c) => c.supersedesClaimId).filter((id): id is string => Boolean(id))
    );
    const activeClaims = snap.claims.filter((c) => !supersededIds.has(c.id));

    return snap.candidates.map((cand) => {
      const puClaims = activeClaims.filter(
        (c) => c.stage === 'polling_unit' && c.candidateId === cand.id
      );
      const puTotal = puClaims.reduce((sum, c) => sum + c.value, 0);

      let wardTotal = 0;
      snap.pollingUnits.forEach((pu) => {
        if (pu.verificationStatus === 'missing') return;
        const wardClaim = activeClaims.find(
          (c) => c.stage === 'ward' && c.pollingUnitId === pu.id && c.candidateId === cand.id
        );
        if (wardClaim) {
          wardTotal += wardClaim.value;
        } else {
          const puClaim = puClaims.find((c) => c.pollingUnitId === pu.id);
          if (puClaim) wardTotal += puClaim.value;
        }
      });

      return {
        candidate: cand,
        pollingUnitTotal: puTotal,
        wardCollationTotal: wardTotal,
        variance: wardTotal - puTotal,
      };
    });
  }

  updateUnitInvestigationStatus(
    pollingUnitId: string,
    status: InvestigationStatusLabel,
    role: Role,
    actorName?: string,
    note?: string
  ): ETraceSnapshot {
    const snap = this.readStorage();
    const resolvedActor = actorName || role;
    const prev = snap.unitInvestigationStatus?.[pollingUnitId] ?? 'Not flagged';

    const mappedDiscStatus: Discrepancy['status'] =
      status === 'Explained' || status === 'Closed'
        ? 'explained'
        : status === 'Under investigation'
        ? 'under_review'
        : status === 'Unexplained'
        ? 'unresolved'
        : 'open';

    const auditEntry = this.buildNextAuditLog(snap, {
      actorId: this.resolveUserIdByName(snap, resolvedActor, role),
      actorName: resolvedActor,
      actorRole: role,
      action: 'INVESTIGATION_STATUS_CHANGED',
      targetType: 'investigation',
      targetId: pollingUnitId,
      detail: `Updated investigation status for ${pollingUnitId} from "${prev}" to "${status}"${
        note ? `. Note: ${note}` : '.'
      }`,
    });

    const updated: ETraceSnapshot = {
      ...snap,
      unitInvestigationStatus: {
        ...snap.unitInvestigationStatus,
        [pollingUnitId]: status,
      },
      discrepancies: snap.discrepancies.map((d) =>
        d.pollingUnitId === pollingUnitId ? { ...d, status: mappedDiscStatus } : d
      ),
      auditLogs: [auditEntry, ...snap.auditLogs],
    };

    this.writeStorage(updated);
    return updated;
  }

  openInvestigationForAlert(
    alert: VerificationAlert,
    role: Role,
    actorName?: string
  ): { snapshot: ETraceSnapshot; investigation: Investigation } {
    const snap = this.readStorage();
    const resolvedActor = actorName || role;
    const actorId = this.resolveUserIdByName(snap, resolvedActor, role);
    const nowIso = new Date().toISOString();

    let nextDiscrepancies = [...snap.discrepancies];
    let matchedDisc = nextDiscrepancies.find(
      (d) =>
        d.pollingUnitId === alert.pollingUnitId &&
        d.affectedStage === alert.affectedStage
    );

    if (!matchedDisc) {
      const mappedCategory: Discrepancy['category'] =
        alert.ruleId === 'VOTES_EXCEED_ACCREDITATION'
          ? 'over_voting_accreditation'
          : alert.ruleId === 'ARITHMETIC_CANDIDATE_TOTALS' ||
            alert.ruleId === 'REJECTED_BALLOTS_ACCOUNTED'
          ? 'arithmetic_mismatch'
          : alert.ruleId === 'MISSING_COLLATION_RECORDS' ||
            alert.ruleId === 'MISSING_REQUIRED_FIELDS'
          ? 'missing_collation_chain'
          : alert.ruleId === 'DUPLICATE_DOCUMENTS'
          ? 'duplicate_submission'
          : 'stage_figure_alteration';

      const newDisc: Discrepancy = {
        id: `disc-${String(nextDiscrepancies.length + 1).padStart(3, '0')}`,
        electionId: alert.electionId,
        pollingUnitId: alert.pollingUnitId || 'pu-006',
        scenarioTag: 'canonical_plus_100',
        severity: alert.severity === 'High' ? 'critical' : 'amber',
        category: mappedCategory,
        title: alert.title,
        summary: alert.whatDetected,
        expectedValue: alert.expectedValue,
        observedValue: alert.observedValue,
        variance: alert.variance,
        affectedStage: alert.affectedStage,
        evidenceDocumentIds: alert.comparedRecords
          .map((r) => r.documentId)
          .filter((id): id is string => Boolean(id)),
        status: 'under_review',
        detectedAt: alert.detectedAt || nowIso,
      };
      nextDiscrepancies = [newDisc, ...nextDiscrepancies];
      matchedDisc = newDisc;
    } else {
      nextDiscrepancies = nextDiscrepancies.map((d) =>
        d.id === matchedDisc!.id ? { ...d, status: 'under_review' } : d
      );
    }

    const existingInv = snap.investigations.find(
      (inv) => inv.discrepancyId === matchedDisc!.id
    );
    if (existingInv) {
      const updatedUnitMap = alert.pollingUnitId
        ? {
            ...snap.unitInvestigationStatus,
            [alert.pollingUnitId]: 'Under investigation' as InvestigationStatusLabel,
          }
        : snap.unitInvestigationStatus;

      const auditEntry = this.buildNextAuditLog(snap, {
        actorId,
        actorName: resolvedActor,
        actorRole: role,
        action: 'INVESTIGATION_ACCESSED',
        targetType: 'investigation',
        targetId: existingInv.id,
        detail: `Confirmed active investigation ${existingInv.caseCode} for verification alert ${alert.ruleId}.`,
      });

      const updated: ETraceSnapshot = {
        ...snap,
        discrepancies: nextDiscrepancies,
        unitInvestigationStatus: updatedUnitMap,
        auditLogs: [auditEntry, ...snap.auditLogs],
      };
      this.writeStorage(updated);
      return { snapshot: updated, investigation: existingInv };
    }

    const nextNum = snap.investigations.length + 1;
    const linkedDocIds = Array.from(
      new Set([
        ...(matchedDisc.evidenceDocumentIds || []),
        ...alert.comparedRecords
          .map((r) => r.documentId)
          .filter((id): id is string => Boolean(id)),
      ])
    );

    const newInvestigation: Investigation = {
      id: `inv-${String(nextNum).padStart(3, '0')}`,
      discrepancyId: matchedDisc.id,
      caseCode: `CASE-KN-2026-${String(nextNum).padStart(2, '0')}`,
      title: alert.title,
      leadAnalystId: actorId,
      leadAnalystName: resolvedActor,
      assignedAnalystId: actorId,
      assignedAnalystName: resolvedActor,
      status: 'Open',
      openedAt: nowIso,
      summaryNote: `${alert.whatDetected} Required evidence: ${alert.requiredEvidence}`,
      attachedDocumentIds: linkedDocIds,
      unresolvedQuestions: [
        {
          id: `q-${Date.now()}`,
          question: alert.requiredEvidence || 'Obtain primary corroborating documentation for variance.',
          resolved: false,
          addedBy: resolvedActor,
          addedAt: nowIso,
        },
      ],
      activityLog: [
        {
          id: `act-${Date.now()}`,
          timestamp: nowIso,
          actorName: resolvedActor,
          actorRole: role,
          action: 'Investigation Opened',
          note: `Opened from ${alert.ruleId} on ${alert.pollingUnitId ?? alert.affectedStage}.`,
        },
      ],
    };

    const updatedUnitMap = alert.pollingUnitId
      ? {
          ...snap.unitInvestigationStatus,
          [alert.pollingUnitId]: 'Under investigation' as InvestigationStatusLabel,
        }
      : snap.unitInvestigationStatus;

    const auditEntry = this.buildNextAuditLog(snap, {
      actorId,
      actorName: resolvedActor,
      actorRole: role,
      action: 'INVESTIGATION_OPENED',
      targetType: 'investigation',
      targetId: newInvestigation.id,
      detail: `Opened ${newInvestigation.caseCode} from deterministic verification alert (${alert.ruleId}): ${alert.title}.`,
    });

    const newNotif: Notification = {
      id: `notif-${Date.now()}`,
      category: 'investigation_assigned',
      title: `Investigation ${newInvestigation.caseCode} opened`,
      body: `${resolvedActor} opened ${newInvestigation.title}.`,
      severity: alert.severity === 'High' ? 'critical' : 'amber',
      createdAt: nowIso,
      read: false,
      pollingUnitId: alert.pollingUnitId,
      href: '/investigations',
    };

    const updated: ETraceSnapshot = {
      ...snap,
      discrepancies: nextDiscrepancies,
      investigations: [newInvestigation, ...snap.investigations],
      unitInvestigationStatus: updatedUnitMap,
      auditLogs: [auditEntry, ...snap.auditLogs],
      notifications: [newNotif, ...snap.notifications],
    };

    this.writeStorage(updated);
    return { snapshot: updated, investigation: newInvestigation };
  }

  createElection(
    input: NewElectionInput,
    role: Role,
    actorName?: string
  ): { snapshot: ETraceSnapshot; election: Election } {
    const snap = this.readStorage();
    const resolvedActor = actorName || role;
    const uid = Date.now().toString(36);
    const elId = `el-${uid}`;
    const stId = `st-${uid}`;
    const stateCode = input.stateCode;
    const lgaCount = Math.max(1, Math.min(10, input.lgaCount));
    const wardsPerLga = Math.max(1, Math.min(10, input.wardsPerLga));
    const unitsPerWard = Math.max(1, Math.min(10, input.unitsPerWard));
    const pad = (n: number) => String(n).padStart(2, '0');

    const lgas: LGA[] = [];
    const wards: Ward[] = [];
    const units: PollingUnit[] = [];
    let puSeq = 0;
    if (input.geography && input.geography.length > 0) {
      const lgaIds = new Map<string, string>();
      const wardIds = new Map<string, { id: string; code: string; n: number }>();
      const wardsInLga = new Map<string, number>();
      for (const row of input.geography.slice(0, 5000)) {
        let lgaId = lgaIds.get(row.lga);
        if (!lgaId) {
          lgaId = `${elId}-lga-${lgaIds.size + 1}`;
          lgaIds.set(row.lga, lgaId);
          lgas.push({ id: lgaId, stateId: stId, name: row.lga, code: `${stateCode}-${pad(lgaIds.size)}`, wardCount: 0 });
        }
        const wKey = `${row.lga}\u0000${row.ward}`;
        let ward = wardIds.get(wKey);
        if (!ward) {
          const wn = (wardsInLga.get(lgaId) ?? 0) + 1;
          wardsInLga.set(lgaId, wn);
          const lgaNo = pad(lgaIds.size === 0 ? 1 : [...lgaIds.keys()].indexOf(row.lga) + 1);
          ward = { id: `${elId}-w-${wardIds.size + 1}`, code: `${stateCode}-${lgaNo}-${pad(wn)}`, n: 0 };
          wardIds.set(wKey, ward);
          wards.push({
            id: ward.id, lgaId, stateId: stId, name: row.ward, code: ward.code,
            collationCenter: `${row.ward} Collation Centre`,
          });
          const l = lgas.find((x) => x.id === lgaId);
          if (l) l.wardCount += 1;
        }
        ward.n += 1;
        puSeq += 1;
        units.push({
          id: `${elId}-pu-${puSeq}`, wardId: ward.id, lgaId, stateId: stId,
          code: row.puCode || `${ward.code.replace(/-/g, '/')}/${String(ward.n).padStart(3, '0')}`,
          name: row.puName,
          registeredVoters: row.registeredVoters ?? 0, accreditedVoters: 0, verificationStatus: 'pending',
        });
      }
    } else
    for (let l = 1; l <= lgaCount; l++) {
      const lgaName = input.lgaNames[l - 1]?.trim() || `LGA ${l}`;
      const lgaId = `${elId}-lga-${l}`;
      lgas.push({ id: lgaId, stateId: stId, name: lgaName, code: `${stateCode}-${pad(l)}`, wardCount: wardsPerLga });
      for (let w = 1; w <= wardsPerLga; w++) {
        const wardId = `${elId}-w-${l}-${w}`;
        const wardCode = `${stateCode}-${pad(l)}-${pad(w)}`;
        wards.push({
          id: wardId, lgaId, stateId: stId,
          name: `${lgaName} Ward ${w}`, code: wardCode,
          collationCenter: `${lgaName} Ward ${w} Collation Centre`,
        });
        for (let u = 1; u <= unitsPerWard; u++) {
          puSeq += 1;
          const registeredVoters = 600 + ((puSeq * 53) % 500);
          units.push({
            id: `${elId}-pu-${puSeq}`, wardId, lgaId, stateId: stId,
            code: `${wardCode.replace(/-/g, '/')}/${String(u).padStart(3, '0')}`,
            name: `Polling Unit ${String(u).padStart(3, '0')}, ${lgaName} Ward ${w}`,
            registeredVoters, accreditedVoters: 0, verificationStatus: 'pending',
          });
        }
      }
    }

    const state: State = {
      id: stId, name: input.stateName, code: stateCode,
      capital: input.capital || input.stateName,
      registeredVoters: units.reduce((a, b) => a + b.registeredVoters, 0),
    };
    const election: Election = {
      id: elId, title: input.title.trim(), cycleYear: new Date(input.electionDate).getFullYear() || 2027,
      electionType: input.electionType, stateId: stId, electionDate: input.electionDate,
      status: 'scheduled', isDemoData: false, demoDisclaimer: '',
    };
    const newCandidates: Candidate[] = input.candidates.map((c, i) => {
      const party = snap.parties.find((p) => p.code === c.partyCode);
      return {
        id: `${elId}-cand-${i + 1}`, fullName: c.fullName.trim(), partyId: party?.id ?? null,
        partyCode: c.partyCode, ballotOrder: i + 1, electionId: elId,
      };
    });

    const auditEntry = this.buildNextAuditLog(snap, {
      actorId: this.resolveUserIdByName(snap, resolvedActor, role),
      actorName: resolvedActor, actorRole: role,
      action: 'RULESET_UPDATED', targetType: 'system', targetId: elId,
      detail: `Created election "${election.title}" (${input.electionType}, ${input.stateName}) with ${lgas.length} LGAs, ${wards.length} wards, ${units.length} polling units.`,
    });

    const updated: ETraceSnapshot = {
      ...snap,
      elections: [...snap.elections, election],
      states: [...snap.states, state],
      lgas: [...snap.lgas, ...lgas],
      wards: [...snap.wards, ...wards],
      pollingUnits: [...snap.pollingUnits, ...units],
      candidates: [...snap.candidates, ...newCandidates],
      ruleSets: { ...snap.ruleSets, [elId]: createDefaultRuleSet(elId) },
      auditLogs: [auditEntry, ...snap.auditLogs],
    };
    this.writeStorage(updated);
    return { snapshot: updated, election };
  }

  setElectionArchived(electionId: string, archived: boolean, role: Role, actorName?: string): ETraceSnapshot {
    const snap = this.readStorage();
    const el = snap.elections.find((e) => e.id === electionId);
    if (!el) return snap;
    const resolvedActor = actorName || role;
    const auditEntry = this.buildNextAuditLog(snap, {
      actorId: this.resolveUserIdByName(snap, resolvedActor, role),
      actorName: resolvedActor, actorRole: role,
      action: 'RULESET_UPDATED', targetType: 'system', targetId: electionId,
      detail: `${archived ? 'Archived' : 'Restored'} election "${el.title}". No evidence was changed.`,
    });
    const updated: ETraceSnapshot = {
      ...snap,
      elections: snap.elections.map((e) =>
        e.id === electionId ? { ...e, status: archived ? 'archived' : 'monitoring' } : e
      ),
      auditLogs: [auditEntry, ...snap.auditLogs],
    };
    this.writeStorage(updated);
    return updated;
  }

  /** Only an election that holds no evidence can be deleted; anything else must be archived. */
  deleteElection(electionId: string, role: Role, actorName?: string): ETraceSnapshot {
    const snap = this.readStorage();
    const el = snap.elections.find((e) => e.id === electionId);
    if (!el) return snap;
    if (snap.documents.some((d) => d.electionId === electionId)) {
      throw new Error('This election holds evidence and cannot be deleted. Archive it instead.');
    }
    if (snap.elections.length <= 1) throw new Error('The last election cannot be deleted.');
    const resolvedActor = actorName || role;
    const unitIds = new Set(snap.pollingUnits.filter((u) => u.stateId === el.stateId).map((u) => u.id));
    const auditEntry = this.buildNextAuditLog(snap, {
      actorId: this.resolveUserIdByName(snap, resolvedActor, role),
      actorName: resolvedActor, actorRole: role,
      action: 'RULESET_UPDATED', targetType: 'system', targetId: electionId,
      detail: `Deleted empty election "${el.title}" (${unitIds.size} polling units, no evidence).`,
    });
    const { [electionId]: _drop, ...ruleSets } = snap.ruleSets ?? {};
    void _drop;
    const updated: ETraceSnapshot = {
      ...snap,
      elections: snap.elections.filter((e) => e.id !== electionId),
      states: snap.states.filter((s) => s.id !== el.stateId),
      lgas: snap.lgas.filter((l) => l.stateId !== el.stateId),
      wards: snap.wards.filter((w) => w.stateId !== el.stateId),
      pollingUnits: snap.pollingUnits.filter((u) => u.stateId !== el.stateId),
      candidates: snap.candidates.filter((c) => c.electionId !== electionId),
      discrepancies: snap.discrepancies.filter((d) => d.electionId !== electionId),
      collationRecords: snap.collationRecords.filter((r) => r.electionId !== electionId),
      resultEvents: snap.resultEvents.filter((r) => r.electionId !== electionId),
      reports: snap.reports.filter((r) => r.electionId !== electionId),
      claims: snap.claims.filter((c) => !unitIds.has(c.pollingUnitId)),
      ruleSets,
      auditLogs: [auditEntry, ...snap.auditLogs],
    };
    this.writeStorage(updated);
    return updated;
  }

  updateElectionRuleSet(
    ruleSet: ElectionRuleSet,
    role: Role,
    actorName?: string
  ): ETraceSnapshot {
    const snap = this.readStorage();
    const resolvedActor = actorName || role;
    const nextRuleSet: ElectionRuleSet = {
      ...ruleSet,
      updatedAt: new Date().toISOString(),
    };

    const auditEntry = this.buildNextAuditLog(snap, {
      actorId: this.resolveUserIdByName(snap, resolvedActor, role),
      actorName: resolvedActor,
      actorRole: role,
      action: 'RULESET_UPDATED',
      targetType: 'system',
      targetId: ruleSet.electionId,
      detail: `Updated verification ruleset v${ruleSet.ruleSetVersion} (tolerance=${ruleSet.maxArithmeticTolerance}, margin=${ruleSet.allowManualAccreditationMargin}, disabled=${ruleSet.disabledRules.length}, exceptions=${ruleSet.exceptions.length}).`,
    });

    const updated: ETraceSnapshot = {
      ...snap,
      ruleSets: {
        ...snap.ruleSets,
        [ruleSet.electionId]: nextRuleSet,
      },
      auditLogs: [auditEntry, ...snap.auditLogs],
    };

    this.writeStorage(updated);
    return updated;
  }

  recordDocumentedCorrection(params: {
    pollingUnitId: string;
    stage: ElectionStage;
    candidateId?: string;
    field?: ClaimField;
    documentId: string;
    newValue: number;
    reason: string;
    role: Role;
    actorName?: string;
  }): ETraceSnapshot {
    const snap = this.readStorage();
    const resolvedActor = params.actorName || params.role;
    const actorId = this.resolveUserIdByName(snap, resolvedActor, params.role);
    const nowIso = new Date().toISOString();

    const supersededIds = new Set(
      snap.claims.map((c) => c.supersedesClaimId).filter((id): id is string => Boolean(id))
    );
    const prevClaim = snap.claims.find(
      (c) =>
        !supersededIds.has(c.id) &&
        c.pollingUnitId === params.pollingUnitId &&
        c.stage === params.stage &&
        (params.candidateId
          ? c.candidateId === params.candidateId
          : c.field === params.field)
    );

    const doc = snap.documents.find((d) => d.id === params.documentId);
    const newClaim: ExtractedFigure = {
      id: `clm-${String(snap.claims.length + 1).padStart(4, '0')}`,
      documentId: params.documentId,
      stage: params.stage,
      pollingUnitId: params.pollingUnitId,
      candidateId: params.candidateId,
      field: params.field,
      value: params.newValue,
      enteredBy: actorId,
      confirmedBy: actorId,
      confidence: 1,
      recordedAt: nowIso,
      supersedesClaimId: prevClaim?.id,
      correctionReason: params.reason.trim(),
    };

    const newEvent: ResultEvent = {
      id: `evt-${String(snap.resultEvents.length + 1).padStart(2, '0')}`,
      electionId: doc?.electionId ?? this.activeElectionId ?? snap.elections[0]?.id ?? 'el-kora-gov-2026',
      pollingUnitId: params.pollingUnitId,
      stage: params.stage,
      eventType: 'claim_superseded',
      title: `Documented correction appended (${doc?.documentCode ?? params.documentId})`,
      description: `${resolvedActor} recorded superseding claim (${prevClaim?.value ?? 'none'} -> ${params.newValue}): ${params.reason.trim()}`,
      documentId: params.documentId,
      actorId,
      actorName: resolvedActor,
      occurredAt: nowIso,
    };

    const auditEntry = this.buildNextAuditLog(snap, {
      actorId,
      actorName: resolvedActor,
      actorRole: params.role,
      action: 'CLAIM_SUPERSEDED',
      targetType: 'claim',
      targetId: newClaim.id,
      detail: `Appended documented correction ${newClaim.id} (${prevClaim?.value ?? 'none'} -> ${params.newValue}) citing ${doc?.documentCode ?? params.documentId}. Reason: ${params.reason.trim()}`,
    });

    const updated: ETraceSnapshot = {
      ...snap,
      claims: [...snap.claims, newClaim],
      resultEvents: [newEvent, ...snap.resultEvents],
      auditLogs: [auditEntry, ...snap.auditLogs],
    };

    this.writeStorage(updated);
    return updated;
  }

  updateInvestigationNote(
    investigationId: string,
    summaryNote: string,
    status: Investigation['status'],
    role: Role,
    actorName?: string
  ): ETraceSnapshot {
    const snap = this.readStorage();
    const resolvedActor = actorName || role;
    const inv = snap.investigations.find((i) => i.id === investigationId);
    if (!inv) return snap;

    const nowIso = new Date().toISOString();
    const activityEntry: InvestigationActivityEntry = {
      id: `act-${Date.now()}`,
      timestamp: nowIso,
      actorName: resolvedActor,
      actorRole: role,
      action: `Status: ${status}`,
      note: summaryNote.trim(),
    };

    const disc = snap.discrepancies.find((d) => d.id === inv.discrepancyId);
    const mappedDiscStatus: Discrepancy['status'] =
      status === 'Explained' || status === 'Closed'
        ? 'explained'
        : status === 'Unexplained'
        ? 'unresolved'
        : status === 'Open'
        ? 'open'
        : 'under_review';

    const mappedUnitLabel: InvestigationStatusLabel =
      status === 'Closed'
        ? 'Closed'
        : status === 'Explained'
        ? 'Explained'
        : status === 'Unexplained'
        ? 'Unexplained'
        : 'Under investigation';

    const auditEntry = this.buildNextAuditLog(snap, {
      actorId: this.resolveUserIdByName(snap, resolvedActor, role),
      actorName: resolvedActor,
      actorRole: role,
      action: 'INVESTIGATION_NOTE_UPDATED',
      targetType: 'investigation',
      targetId: investigationId,
      detail: `Updated ${inv.caseCode} (${status}): ${summaryNote.trim()}`,
    });

    const updated: ETraceSnapshot = {
      ...snap,
      investigations: snap.investigations.map((i) =>
        i.id === investigationId
          ? {
              ...i,
              summaryNote: summaryNote.trim(),
              status,
              activityLog: [activityEntry, ...(i.activityLog || [])],
            }
          : i
      ),
      discrepancies: disc
        ? snap.discrepancies.map((d) =>
            d.id === disc.id ? { ...d, status: mappedDiscStatus } : d
          )
        : snap.discrepancies,
      unitInvestigationStatus: disc
        ? {
            ...snap.unitInvestigationStatus,
            [disc.pollingUnitId]: mappedUnitLabel,
          }
        : snap.unitInvestigationStatus,
      auditLogs: [auditEntry, ...snap.auditLogs],
    };
    this.writeStorage(updated);
    return updated;
  }

  createInvestigationFromDiscrepancy(params: {
    discrepancyId: string;
    assignedAnalystId?: string;
    assignedAnalystName?: string;
    initialNote?: string;
    role: Role;
    actorName?: string;
  }): { snapshot: ETraceSnapshot; investigation: Investigation } {
    const snap = this.readStorage();
    const resolvedActor = params.actorName || params.role;
    const actorId = this.resolveUserIdByName(snap, resolvedActor, params.role);
    const nowIso = new Date().toISOString();

    const disc = snap.discrepancies.find((d) => d.id === params.discrepancyId);
    if (!disc) {
      throw new Error('Discrepancy record not found.');
    }

    const existing = snap.investigations.find((i) => i.discrepancyId === disc.id);
    if (existing) {
      return { snapshot: snap, investigation: existing };
    }

    const nextNum = snap.investigations.length + 1;
    const assignedName = params.assignedAnalystName || resolvedActor;
    const assignedId =
      params.assignedAnalystId || this.resolveUserIdByName(snap, assignedName, params.role);

    const newInv: Investigation = {
      id: `inv-${String(nextNum).padStart(3, '0')}`,
      discrepancyId: disc.id,
      caseCode: `CASE-KN-2026-${String(nextNum).padStart(2, '0')}`,
      title: disc.title,
      leadAnalystId: actorId,
      leadAnalystName: resolvedActor,
      assignedAnalystId: assignedId,
      assignedAnalystName: assignedName,
      status: 'Open',
      openedAt: nowIso,
      summaryNote: params.initialNote?.trim() || disc.summary,
      attachedDocumentIds: [...disc.evidenceDocumentIds],
      unresolvedQuestions: [
        {
          id: `q-${Date.now()}`,
          question: 'Verify source records across adjacent collation stages and confirm documentary trail.',
          resolved: false,
          addedBy: resolvedActor,
          addedAt: nowIso,
        },
      ],
      activityLog: [
        {
          id: `act-${Date.now()}`,
          timestamp: nowIso,
          actorName: resolvedActor,
          actorRole: params.role,
          action: 'Investigation Created',
          note: `Assigned to ${assignedName} from discrepancy ${disc.id}.`,
        },
      ],
    };

    const auditEntry = this.buildNextAuditLog(snap, {
      actorId,
      actorName: resolvedActor,
      actorRole: params.role,
      action: 'INVESTIGATION_OPENED',
      targetType: 'investigation',
      targetId: newInv.id,
      detail: `Created ${newInv.caseCode} for discrepancy ${disc.id}, assigned to ${assignedName}.`,
    });

    const newNotif: Notification = {
      id: `notif-${Date.now()}`,
      category: 'investigation_assigned',
      title: `Investigation ${newInv.caseCode} assigned`,
      body: `${assignedName} assigned to investigate ${disc.title}.`,
      severity: disc.severity === 'critical' ? 'critical' : 'amber',
      createdAt: nowIso,
      read: false,
      pollingUnitId: disc.pollingUnitId,
      href: '/investigations',
    };

    const updated: ETraceSnapshot = {
      ...snap,
      investigations: [newInv, ...snap.investigations],
      discrepancies: snap.discrepancies.map((d) =>
        d.id === disc.id ? { ...d, status: 'under_review' } : d
      ),
      unitInvestigationStatus: {
        ...snap.unitInvestigationStatus,
        [disc.pollingUnitId]: 'Under investigation',
      },
      auditLogs: [auditEntry, ...snap.auditLogs],
      notifications: [newNotif, ...snap.notifications],
    };

    this.writeStorage(updated);
    return { snapshot: updated, investigation: newInv };
  }

  assignInvestigationAnalyst(
    investigationId: string,
    analystId: string,
    analystName: string,
    role: Role,
    actorName?: string
  ): ETraceSnapshot {
    const snap = this.readStorage();
    const resolvedActor = actorName || role;
    const inv = snap.investigations.find((i) => i.id === investigationId);
    if (!inv) return snap;

    const nowIso = new Date().toISOString();
    const disc = snap.discrepancies.find((d) => d.id === inv.discrepancyId);
    const activityEntry: InvestigationActivityEntry = {
      id: `act-${Date.now()}`,
      timestamp: nowIso,
      actorName: resolvedActor,
      actorRole: role,
      action: 'Analyst Assigned',
      note: `Assigned case to ${analystName}.`,
    };

    const auditEntry = this.buildNextAuditLog(snap, {
      actorId: this.resolveUserIdByName(snap, resolvedActor, role),
      actorName: resolvedActor,
      actorRole: role,
      action: 'INVESTIGATION_ASSIGNED',
      targetType: 'investigation',
      targetId: investigationId,
      detail: `Assigned ${inv.caseCode} to analyst ${analystName}.`,
    });

    const newNotif: Notification = {
      id: `notif-${Date.now()}`,
      category: 'investigation_assigned',
      title: `Case ${inv.caseCode} assigned to ${analystName}`,
      body: inv.title,
      severity: 'info',
      createdAt: nowIso,
      read: false,
      pollingUnitId: disc?.pollingUnitId,
      href: '/investigations',
    };

    const updated: ETraceSnapshot = {
      ...snap,
      investigations: snap.investigations.map((i) =>
        i.id === investigationId
          ? {
              ...i,
              assignedAnalystId: analystId,
              assignedAnalystName: analystName,
              activityLog: [activityEntry, ...(i.activityLog || [])],
            }
          : i
      ),
      auditLogs: [auditEntry, ...snap.auditLogs],
      notifications: [newNotif, ...snap.notifications],
    };

    this.writeStorage(updated);
    return updated;
  }

  attachInvestigationDocument(
    investigationId: string,
    documentId: string,
    role: Role,
    actorName?: string
  ): ETraceSnapshot {
    const snap = this.readStorage();
    const resolvedActor = actorName || role;
    const inv = snap.investigations.find((i) => i.id === investigationId);
    const doc = snap.documents.find((d) => d.id === documentId);
    if (!inv || !doc) return snap;
    if ((inv.attachedDocumentIds || []).includes(documentId)) return snap;

    const nowIso = new Date().toISOString();
    const activityEntry: InvestigationActivityEntry = {
      id: `act-${Date.now()}`,
      timestamp: nowIso,
      actorName: resolvedActor,
      actorRole: role,
      action: 'Evidence Linked',
      note: `Attached ${doc.documentCode} (${doc.category}).`,
    };

    const auditEntry = this.buildNextAuditLog(snap, {
      actorId: this.resolveUserIdByName(snap, resolvedActor, role),
      actorName: resolvedActor,
      actorRole: role,
      action: 'INVESTIGATION_EVIDENCE_ATTACHED',
      targetType: 'investigation',
      targetId: investigationId,
      detail: `Attached document ${doc.documentCode} to ${inv.caseCode}.`,
    });

    const updated: ETraceSnapshot = {
      ...snap,
      investigations: snap.investigations.map((i) =>
        i.id === investigationId
          ? {
              ...i,
              attachedDocumentIds: [...(i.attachedDocumentIds || []), documentId],
              activityLog: [activityEntry, ...(i.activityLog || [])],
            }
          : i
      ),
      auditLogs: [auditEntry, ...snap.auditLogs],
    };
    this.writeStorage(updated);
    return updated;
  }

  addInvestigationQuestion(
    investigationId: string,
    question: string,
    role: Role,
    actorName?: string
  ): ETraceSnapshot {
    const snap = this.readStorage();
    const resolvedActor = actorName || role;
    const inv = snap.investigations.find((i) => i.id === investigationId);
    const cleanQ = question.trim();
    if (!inv || !cleanQ) return snap;

    const nowIso = new Date().toISOString();
    const qObj = {
      id: `q-${Date.now()}`,
      question: cleanQ,
      resolved: false,
      addedBy: resolvedActor,
      addedAt: nowIso,
    };

    const activityEntry: InvestigationActivityEntry = {
      id: `act-${Date.now()}`,
      timestamp: nowIso,
      actorName: resolvedActor,
      actorRole: role,
      action: 'Question Added',
      note: cleanQ,
    };

    const auditEntry = this.buildNextAuditLog(snap, {
      actorId: this.resolveUserIdByName(snap, resolvedActor, role),
      actorName: resolvedActor,
      actorRole: role,
      action: 'INVESTIGATION_QUESTION_ADDED',
      targetType: 'investigation',
      targetId: investigationId,
      detail: `Added unresolved question to ${inv.caseCode}: ${cleanQ}`,
    });

    const updated: ETraceSnapshot = {
      ...snap,
      investigations: snap.investigations.map((i) =>
        i.id === investigationId
          ? {
              ...i,
              unresolvedQuestions: [...(i.unresolvedQuestions || []), qObj],
              activityLog: [activityEntry, ...(i.activityLog || [])],
            }
          : i
      ),
      auditLogs: [auditEntry, ...snap.auditLogs],
    };
    this.writeStorage(updated);
    return updated;
  }

  toggleInvestigationQuestion(
    investigationId: string,
    questionId: string,
    role: Role,
    actorName?: string
  ): ETraceSnapshot {
    const snap = this.readStorage();
    const resolvedActor = actorName || role;
    const inv = snap.investigations.find((i) => i.id === investigationId);
    if (!inv) return snap;

    const targetQ = (inv.unresolvedQuestions || []).find((q) => q.id === questionId);
    if (!targetQ) return snap;

    const nowIso = new Date().toISOString();
    const nextResolved = !targetQ.resolved;
    const activityEntry: InvestigationActivityEntry = {
      id: `act-${Date.now()}`,
      timestamp: nowIso,
      actorName: resolvedActor,
      actorRole: role,
      action: nextResolved ? 'Question Resolved' : 'Question Reopened',
      note: targetQ.question,
    };

    const auditEntry = this.buildNextAuditLog(snap, {
      actorId: this.resolveUserIdByName(snap, resolvedActor, role),
      actorName: resolvedActor,
      actorRole: role,
      action: 'INVESTIGATION_QUESTION_TOGGLED',
      targetType: 'investigation',
      targetId: investigationId,
      detail: `${nextResolved ? 'Resolved' : 'Reopened'} question on ${inv.caseCode}: ${targetQ.question}`,
    });

    const updated: ETraceSnapshot = {
      ...snap,
      investigations: snap.investigations.map((i) =>
        i.id === investigationId
          ? {
              ...i,
              unresolvedQuestions: (i.unresolvedQuestions || []).map((q) =>
                q.id === questionId ? { ...q, resolved: nextResolved } : q
              ),
              activityLog: [activityEntry, ...(i.activityLog || [])],
            }
          : i
      ),
      auditLogs: [auditEntry, ...snap.auditLogs],
    };
    this.writeStorage(updated);
    return updated;
  }

  recordAuditorSignOff(params: {
    investigationId: string;
    findings: string;
    status: 'approved' | 'flagged_further';
    role: Role;
    actorName?: string;
  }): ETraceSnapshot {
    const snap = this.readStorage();
    const resolvedActor = params.actorName || params.role;
    const inv = snap.investigations.find((i) => i.id === params.investigationId);
    if (!inv || !params.findings.trim()) return snap;

    const nowIso = new Date().toISOString();
    const signOff = {
      auditorName: resolvedActor,
      auditorRole: params.role,
      findings: params.findings.trim(),
      signedOffAt: nowIso,
      status: params.status,
    };

    const activityEntry: InvestigationActivityEntry = {
      id: `act-${Date.now()}`,
      timestamp: nowIso,
      actorName: resolvedActor,
      actorRole: params.role,
      action:
        params.status === 'approved'
          ? 'Independent Auditor Sign-Off'
          : 'Auditor Requested Follow-Up',
      note: params.findings.trim(),
    };

    const auditEntry = this.buildNextAuditLog(snap, {
      actorId: this.resolveUserIdByName(snap, resolvedActor, params.role),
      actorName: resolvedActor,
      actorRole: params.role,
      action: 'AUDITOR_SIGN_OFF_RECORDED',
      targetType: 'investigation',
      targetId: params.investigationId,
      detail: `${resolvedActor} (${params.role}) recorded ${params.status} sign-off on ${inv.caseCode}.`,
    });

    const nextInvStatus: InvestigationWorkflowStatus =
      params.status === 'approved' && (inv.status === 'Explained' || inv.status === 'In review')
        ? 'Closed'
        : params.status === 'flagged_further'
        ? 'In review'
        : inv.status;

    const updated: ETraceSnapshot = {
      ...snap,
      investigations: snap.investigations.map((i) =>
        i.id === params.investigationId
          ? {
              ...i,
              status: nextInvStatus,
              auditorSignOff: signOff,
              activityLog: [activityEntry, ...(i.activityLog || [])],
            }
          : i
      ),
      auditLogs: [auditEntry, ...snap.auditLogs],
    };

    this.writeStorage(updated);
    return updated;
  }

  generateVerificationReport(params: {
    targetType: 'polling_unit' | 'investigation';
    targetId: string;
    role: Role;
    actorName?: string;
  }): { snapshot: ETraceSnapshot; report: VerificationReport } {
    const snap = this.readStorage();
    const resolvedActor = params.actorName || params.role;
    const nowIso = new Date().toISOString();
    const election = snap.elections.find((e) => e.id === this.activeElectionId) ?? snap.elections[0];
    const ruleSet = snap.ruleSets?.[election?.id ?? 'el-kora-gov-2026'];
    const ruleSetVersion = ruleSet?.ruleSetVersion ?? '2026.1';

    let pollingUnit: PollingUnit | undefined;
    let inv: Investigation | undefined;

    if (params.targetType === 'investigation') {
      inv = snap.investigations.find((i) => i.id === params.targetId);
      const disc = inv ? snap.discrepancies.find((d) => d.id === inv!.discrepancyId) : undefined;
      pollingUnit = disc
        ? snap.pollingUnits.find((p) => p.id === disc.pollingUnitId)
        : undefined;
    } else {
      pollingUnit = snap.pollingUnits.find((p) => p.id === params.targetId);
      const disc = pollingUnit
        ? snap.discrepancies.find((d) => d.pollingUnitId === pollingUnit!.id)
        : undefined;
      inv = disc ? snap.investigations.find((i) => i.discrepancyId === disc.id) : undefined;
    }

    const puId = pollingUnit?.id;
    const ward = pollingUnit ? snap.wards.find((w) => w.id === pollingUnit!.wardId) : undefined;
    const lga = pollingUnit ? snap.lgas.find((l) => l.id === pollingUnit!.lgaId) : undefined;
    const locationLabel = pollingUnit
      ? `${pollingUnit.code} · ${pollingUnit.name}, ${ward?.name ?? ''}, ${lga?.name ?? ''}`
      : 'Kano State';

    const docIdSet = new Set<string>(inv?.attachedDocumentIds || []);
    const relatedDocs = snap.documents.filter(
      (d) => (puId && d.pollingUnitId === puId) || docIdSet.has(d.id)
    );

    const supersededIds = new Set(
      snap.claims.map((c) => c.supersedesClaimId).filter((id): id is string => Boolean(id))
    );
    const activeClaims = snap.claims.filter(
      (c) => !supersededIds.has(c.id) && (!puId || c.pollingUnitId === puId)
    );

    // Stage comparison: Polling Unit vs Ward (or LGA if present)
    const subsequentStage = activeClaims.some((c) => c.stage === 'lga')
      ? 'lga'
      : 'ward';
    const stageComparisons: ReportStageComparison[] = [];

    if (puId) {
      snap.candidates.forEach((cand) => {
        const puClaim = activeClaims.find(
          (c) => c.stage === 'polling_unit' && c.candidateId === cand.id
        );
        const subClaim = activeClaims.find(
          (c) => c.stage === subsequentStage && c.candidateId === cand.id
        );
        if (puClaim || subClaim) {
          const orig = puClaim?.value ?? null;
          const sub = subClaim?.value ?? null;
          stageComparisons.push({
            candidateOrMetric: `${cand.fullName} (${cand.partyCode})`,
            originalStage: STAGE_LABELS.polling_unit,
            originalValue: orig,
            subsequentStage: STAGE_LABELS[subsequentStage],
            subsequentValue: sub,
            difference: orig !== null && sub !== null ? sub - orig : null,
          });
        }
      });

      const puTotal = activeClaims.find(
        (c) => c.stage === 'polling_unit' && c.field === 'total_votes_cast'
      );
      const subTotal = activeClaims.find(
        (c) => c.stage === subsequentStage && c.field === 'total_votes_cast'
      );
      if (puTotal || subTotal) {
        const orig = puTotal?.value ?? null;
        const sub = subTotal?.value ?? null;
        stageComparisons.push({
          candidateOrMetric: 'Total Votes Cast',
          originalStage: STAGE_LABELS.polling_unit,
          originalValue: orig,
          subsequentStage: STAGE_LABELS[subsequentStage],
          subsequentValue: sub,
          difference: orig !== null && sub !== null ? sub - orig : null,
        });
      }
    }

    const alerts = runVerificationEngine(snap, ruleSet).filter(
      (a) => !puId || a.pollingUnitId === puId
    );

    const verificationResults: ReportVerificationResultRow[] =
      alerts.length > 0
        ? alerts.map((a) => ({
            ruleId: a.ruleId,
            title: a.title,
            severity: a.severity,
            status: a.status,
            ruleSetVersion,
          }))
        : [
            {
              ruleId: 'FULL_CHAIN_CONSISTENCY',
              title: 'Arithmetic and cross-stage reconciliation checks',
              severity: 'Low',
              status: 'Consistent',
              ruleSetVersion,
            },
          ];

    const documentSnapshots: ReportDocumentSnapshot[] = relatedDocs.map((d) => ({
      id: d.id,
      documentCode: d.documentCode,
      category: d.category,
      stage: d.stage,
      sha256Hash: d.sha256Hash,
      sourceClassification: d.sourceClassification,
      collectorName: d.collectorName,
      accessLevel: d.accessLevel,
    }));

    const chronologicalEvents = snap.resultEvents
      .filter((e) => !puId || e.pollingUnitId === puId)
      .sort((a, b) => a.occurredAt.localeCompare(b.occurredAt))
      .map((e) => ({
        id: e.id,
        occurredAt: e.occurredAt,
        stage: e.stage,
        title: e.title,
        description: e.description,
        documentId: e.documentId,
      }));

    const claimIds = activeClaims.map((c) => c.id);
    const nextNum = snap.reports.length + 1;
    const reportCode = `ETR-REP-2026-${String(nextNum).padStart(2, '0')}`;
    const reportId = `rep-${String(nextNum).padStart(3, '0')}`;

    const unresolvedQuestions = inv
      ? inv.unresolvedQuestions.filter((q) => !q.resolved).map((q) => q.question)
      : alerts.map((a) => a.requiredEvidence);

    const issueDescription = inv
      ? inv.summaryNote
      : alerts.length > 0
      ? alerts.map((a) => a.whatDetected).join(' ')
      : `All submitted documents and claims for ${pollingUnit?.name ?? 'this unit'} passed arithmetic and stage reconciliation checks.`;

    const canonicalPayload = JSON.stringify({
      reportCode,
      targetType: params.targetType,
      targetId: params.targetId,
      claimIds,
      ruleSetVersion,
      docHashes: documentSnapshots.map((d) => d.sha256Hash),
      generatedAt: nowIso,
    });
    const sha256Digest = sha256TextSync(canonicalPayload);

    const newReport: VerificationReport = {
      id: reportId,
      electionId: election?.id ?? 'el-kora-gov-2026',
      reportCode,
      targetType: params.targetType,
      targetId: params.targetId,
      pollingUnitId: puId,
      investigationId: inv?.id,
      electionTitle: `${election?.title ?? 'Kano State Governorship Election 2026'} (Demo)`,
      locationLabel,
      title:
        params.targetType === 'investigation' && inv
          ? `Case Verification Report: ${inv.caseCode}`
          : `Forensic Verification Brief: ${pollingUnit?.code ?? params.targetId}`,
      subtitle:
        inv?.title ||
        `Evidence custody, stage comparison, and claim verification record for ${pollingUnit?.name ?? params.targetId}`,
      issueDescription,
      publishedAt: nowIso,
      authorTeam: 'E-TRACE Independent Forensic Desk',
      generatedBy: resolvedActor,
      scopeSummary: `${documentSnapshots.length} hashed documents, ${claimIds.length} active claims, ${verificationResults.length} rule evaluations.`,
      pollingUnitsReviewed: 1,
      verifiedCount: pollingUnit?.verificationStatus === 'verified' ? 1 : 0,
      discrepancyCount: alerts.length,
      sha256Digest,
      ruleSetVersion,
      claimIds,
      documentSnapshots,
      stageComparisons,
      chronologicalEvents,
      verificationResults,
      analystObservations:
        inv?.auditorSignOff?.findings ||
        inv?.summaryNote ||
        `Generated under ruleset v${ruleSetVersion}. All cited figures reflect append-only verified claims; anomalies indicate documentary leads rather than proof of wrongdoing.`,
      unresolvedQuestions,
      findingsSummary: verificationResults.map((v) => `${v.title}: ${v.status}`),
      status: inv?.status || (alerts.length > 0 ? 'In review' : 'Verified'),
      isReleasableToPublic: true,
      isDemoData: true,
    };

    const auditEntry = this.buildNextAuditLog(snap, {
      actorId: this.resolveUserIdByName(snap, resolvedActor, params.role),
      actorName: resolvedActor,
      actorRole: params.role,
      action: 'REPORT_GENERATED',
      targetType: 'report',
      targetId: reportId,
      detail: `Generated forensic report ${reportCode} (${params.targetType}: ${params.targetId}) with digest ${sha256Digest.slice(0, 12)}.`,
    });

    const newNotif: Notification = {
      id: `notif-${Date.now()}`,
      category: 'report_completed',
      title: `Report generated: ${reportCode}`,
      body: `${newReport.title} ready in Paper view with verification footer.`,
      severity: 'verified',
      createdAt: nowIso,
      read: false,
      pollingUnitId: puId,
      href: `/reports/${reportId}`,
    };

    const updated: ETraceSnapshot = {
      ...snap,
      reports: [newReport, ...snap.reports],
      auditLogs: [auditEntry, ...snap.auditLogs],
      notifications: [newNotif, ...snap.notifications],
    };

    this.writeStorage(updated);
    return { snapshot: updated, report: newReport };
  }

  private readAllAcademyProgress(): Record<string, LearnerProgress> {
    if (typeof window === 'undefined') {
      return this.academyMemoryCache;
    }
    try {
      const raw = window.localStorage.getItem(ACADEMY_PROGRESS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, LearnerProgress>;
        if (parsed && typeof parsed === 'object') {
          this.academyMemoryCache = parsed;
          return parsed;
        }
      }
    } catch {
      // Ignore storage errors
    }
    return this.academyMemoryCache;
  }

  private writeAllAcademyProgress(map: Record<string, LearnerProgress>): void {
    this.academyMemoryCache = map;
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(ACADEMY_PROGRESS_KEY, JSON.stringify(map));
      } catch {
        // Ignore quota errors
      }
    }
  }

  private normalizeLearnerKey(name: string): string {
    return name.trim().toLowerCase() || 'default-learner';
  }

  getLearnerProgress(learnerName: string): LearnerProgress {
    const map = this.readAllAcademyProgress();
    const key = this.normalizeLearnerKey(learnerName);
    const existing = map[key];
    if (existing) {
      if (!existing.practiceActions) {
        existing.practiceActions = {
          visitedPu006Timeline: false,
          confirmedEarliestStage: false,
          wroteNeutralNote: false,
        };
      }
      return existing;
    }
    return createDefaultLearnerProgress(learnerName);
  }

  private saveLearnerRecord(learnerName: string, next: LearnerProgress): LearnerProgress {
    const map = this.readAllAcademyProgress();
    const key = this.normalizeLearnerKey(learnerName);
    const updatedMap = { ...map, [key]: next };
    this.writeAllAcademyProgress(updatedMap);
    return next;
  }

  saveWelcomeChoice(
    learnerName: string,
    experienceLevel: AcademyExperienceLevel,
    choice: 'tour' | 'academy' | 'skip'
  ): LearnerProgress {
    const current = this.getLearnerProgress(learnerName);
    return this.saveLearnerRecord(learnerName, {
      ...current,
      learnerName,
      experienceLevel,
      welcomeCompleted: true,
      welcomeChoice: choice,
    });
  }

  replayWelcome(learnerName: string): LearnerProgress {
    const current = this.getLearnerProgress(learnerName);
    return this.saveLearnerRecord(learnerName, {
      ...current,
      welcomeCompleted: false,
    });
  }

  completeLessonStep(
    learnerName: string,
    lessonId: string,
    stepId: string,
    totalSteps: number,
    badgeId?: AcademyBadgeId
  ): LearnerProgress {
    const current = this.getLearnerProgress(learnerName);
    const prevSteps = current.completedStepIds[lessonId] ?? [];
    const nextSteps = prevSteps.includes(stepId) ? prevSteps : [...prevSteps, stepId];
    const lessonFinished = nextSteps.length >= totalSteps;
    const nextLessons =
      lessonFinished && !current.completedLessonIds.includes(lessonId)
        ? [...current.completedLessonIds, lessonId]
        : current.completedLessonIds;
    const nextBadges =
      lessonFinished && badgeId && !current.earnedBadges.includes(badgeId)
        ? [...current.earnedBadges, badgeId]
        : current.earnedBadges;

    return this.saveLearnerRecord(learnerName, {
      ...current,
      learnerName,
      lastActiveLessonId: lessonId,
      completedStepIds: {
        ...current.completedStepIds,
        [lessonId]: nextSteps,
      },
      completedLessonIds: nextLessons,
      earnedBadges: nextBadges,
    });
  }

  markPracticeAction(
    learnerName: string,
    actionKey: keyof LearnerProgress['practiceActions'],
    badgeId?: AcademyBadgeId
  ): LearnerProgress {
    const current = this.getLearnerProgress(learnerName);
    const nextBadges =
      badgeId && !current.earnedBadges.includes(badgeId)
        ? [...current.earnedBadges, badgeId]
        : current.earnedBadges;
    return this.saveLearnerRecord(learnerName, {
      ...current,
      learnerName,
      earnedBadges: nextBadges,
      practiceActions: {
        ...current.practiceActions,
        [actionKey]: true,
      },
    });
  }

  syncEarnedBadges(learnerName: string, badgeIds: AcademyBadgeId[]): LearnerProgress {
    const current = this.getLearnerProgress(learnerName);
    const missing = badgeIds.filter((b) => !current.earnedBadges.includes(b));
    if (missing.length === 0) return current;
    return this.saveLearnerRecord(learnerName, {
      ...current,
      earnedBadges: [...current.earnedBadges, ...missing],
    });
  }

  issueCertificate(
    learnerName: string,
    role: Role,
    pathId: string,
    pathTitle: string
  ): LearnerProgress {
    const current = this.getLearnerProgress(learnerName);
    const existing = current.certificates.find(
      (c) => c.pathId === pathId && c.role === role
    );
    if (existing) return current;

    const codeSeed = `${learnerName}:${role}:${pathId}:${new Date().toISOString().slice(0, 10)}`;
    let hash = 2166136261;
    for (let i = 0; i < codeSeed.length; i++) {
      hash ^= codeSeed.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    const hexCode = (hash >>> 0).toString(16).toUpperCase().padStart(8, '0');

    const cert: AcademyCertificate = {
      id: `cert-${pathId}-${Date.now()}`,
      pathId,
      pathTitle,
      learnerName,
      role,
      issuedAt: new Date().toISOString(),
      verificationCode: `ETR-ACAD-2026-${hexCode}`,
    };

    return this.saveLearnerRecord(learnerName, {
      ...current,
      learnerName,
      certificates: [cert, ...current.certificates],
    });
  }

  resetAcademyProgress(learnerName: string): LearnerProgress {
    const fresh = createDefaultLearnerProgress(learnerName);
    fresh.welcomeCompleted = true;
    return this.saveLearnerRecord(learnerName, fresh);
  }
}

export const etraceRepo: IETraceRepository = new LocalStorageETraceRepository();
