import type { ETraceSnapshot, Role } from '../data/types';

export type AcademyExperienceLevel = 'Novice' | 'Intermediate' | 'Experienced';
export type AcademyDifficulty = 'Beginner' | 'Intermediate';

export type AcademyBadgeId =
  | 'first_upload'
  | 'careful_reviewer'
  | 'timeline_reader'
  | 'fair_reporter';

export interface AcademyBadgeDefinition {
  id: AcademyBadgeId;
  title: string;
  description: string;
  criteria: string;
}

export type LessonIllustrationKind =
  | 'ethics'
  | 'journey'
  | 'sha256'
  | 'review'
  | 'timeline'
  | 'investigation'
  | 'report'
  | 'ndpa'
  | 'audit';

export type InteractiveKind =
  | 'live_hash'
  | 'confidence_triage'
  | 'timeline_delta'
  | 'neutral_wording'
  | 'chain_tamper'
  | 'route_launch';

export type AcademyLessonStep =
  | {
      id: string;
      kind: 'concept';
      title: string;
      body: string;
      keyPoint: string;
      illustration: LessonIllustrationKind;
    }
  | {
      id: string;
      kind: 'try_it';
      title: string;
      prompt: string;
      interactiveKind: InteractiveKind;
      actionHref?: string;
      actionLabel?: string;
      tourId?: string;
    }
  | {
      id: string;
      kind: 'quiz';
      title: string;
      question: string;
      options: Array<{ id: string; text: string }>;
      correctOptionId: string;
      explanation: string;
    };

export interface AcademyLesson {
  id: string;
  pathId: string;
  title: string;
  summary: string;
  durationMinutes: number;
  difficulty: AcademyDifficulty;
  roles: Role[];
  badgeAwarded?: AcademyBadgeId;
  steps: AcademyLessonStep[];
}

export interface AcademyPath {
  id: string;
  title: string;
  subtitle: string;
  roleTag: Role | 'Start Here';
  recommendedFor: string;
  lessonIds: string[];
}

export interface GlossaryTerm {
  id: string;
  term: string;
  shortDefinition: string;
  plainExplanation: string;
  workedExample: string;
  relatedLessonId: string;
}

export interface TourStep {
  id: string;
  route: string;
  selector: string;
  title: string;
  body: string;
  placement?: 'top' | 'bottom' | 'left' | 'right';
}

export interface TourDefinition {
  id: string;
  title: string;
  description: string;
  durationLabel: string;
  steps: TourStep[];
}

export interface ScreenHelpDefinition {
  routePrefix: string;
  screenTitle: string;
  explanation: string;
  recommendedLessonId: string;
  recommendedTourId: string;
}

export interface PracticeMission {
  id: string;
  title: string;
  description: string;
  hint: string;
  href: string;
  badgeId: AcademyBadgeId;
  checkCompleted: (
    practiceSnapshot: ETraceSnapshot,
    progress: LearnerProgress
  ) => boolean;
}

export interface AcademyCertificate {
  id: string;
  pathId: string;
  pathTitle: string;
  learnerName: string;
  role: Role;
  issuedAt: string;
  verificationCode: string;
}

export interface LearnerProgress {
  learnerName: string;
  experienceLevel: AcademyExperienceLevel;
  welcomeCompleted: boolean;
  welcomeChoice?: 'tour' | 'academy' | 'skip';
  completedStepIds: Record<string, string[]>;
  completedLessonIds: string[];
  lastActiveLessonId?: string;
  earnedBadges: AcademyBadgeId[];
  certificates: AcademyCertificate[];
  practiceActions: {
    visitedPu006Timeline: boolean;
    confirmedEarliestStage: boolean;
    wroteNeutralNote: boolean;
  };
}
