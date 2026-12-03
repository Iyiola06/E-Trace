import type { AccessLevel, Role } from '@/lib/data/types';

export type WorkspaceAction =
  | 'upload_evidence'
  | 'review_extraction'
  | 'edit_claims'
  | 'manage_investigation'
  | 'assign_investigation'
  | 'auditor_sign_off'
  | 'generate_report'
  | 'configure_ruleset'
  | 'view_audit_log'
  | 'export_evidence_manifest';

export interface RolePermissionSpec {
  role: Role;
  summary: string;
  canAccessRoutes: (pathname: string) => boolean;
  actions: Record<WorkspaceAction, boolean>;
  maxDocumentAccess: AccessLevel;
  redactPersonalData: boolean;
}

const PUBLIC_ALLOWED_PREFIXES = [
  '/overview',
  '/elections',
  '/polling-units',
  '/evidence-vault',
  '/result-history',
  '/reports',
  '/academy',
  '/governance',
  '/settings',
];

const COLLECTOR_BLOCKED_PREFIXES = [
  '/verification-queue',
  '/investigations',
  '/audit-log',
];

export const ROLE_PERMISSION_SPECS: Record<Role, RolePermissionSpec> = {
  'Super Administrator': {
    role: 'Super Administrator',
    summary: 'Full administrative oversight across evidence, review, investigations, reports, rulesets, and audit trails.',
    canAccessRoutes: () => true,
    actions: {
      upload_evidence: true,
      review_extraction: true,
      edit_claims: true,
      manage_investigation: true,
      assign_investigation: true,
      auditor_sign_off: true,
      generate_report: true,
      configure_ruleset: true,
      view_audit_log: true,
      export_evidence_manifest: true,
    },
    maxDocumentAccess: 'Confidential',
    redactPersonalData: false,
  },
  'Evidence Collector': {
    role: 'Evidence Collector',
    summary: 'Registers field evidence into the Vault with SHA-256 fingerprints. Cannot review extractions, adjudicate investigations, or alter rulesets.',
    canAccessRoutes: (pathname) => {
      if (pathname.endsWith('/review')) return false;
      return !COLLECTOR_BLOCKED_PREFIXES.some(
        (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
      );
    },
    actions: {
      upload_evidence: true,
      review_extraction: false,
      edit_claims: false,
      manage_investigation: false,
      assign_investigation: false,
      auditor_sign_off: false,
      generate_report: false,
      configure_ruleset: false,
      view_audit_log: false,
      export_evidence_manifest: true,
    },
    maxDocumentAccess: 'Restricted',
    redactPersonalData: false,
  },
  'Verification Analyst': {
    role: 'Verification Analyst',
    summary: 'Reviews AI extractions with double-entry confirmation, compares collation stages, manages investigations, and prepares reports.',
    canAccessRoutes: () => true,
    actions: {
      upload_evidence: true,
      review_extraction: true,
      edit_claims: true,
      manage_investigation: true,
      assign_investigation: true,
      auditor_sign_off: false,
      generate_report: true,
      configure_ruleset: true,
      view_audit_log: true,
      export_evidence_manifest: true,
    },
    maxDocumentAccess: 'Restricted',
    redactPersonalData: false,
  },
  'Independent Auditor': {
    role: 'Independent Auditor',
    summary: 'Audits discrepancies, signs off on investigations, inspects full audit chains, and publishes forensic reports. Read-only on Evidence Vault files.',
    canAccessRoutes: () => true,
    actions: {
      upload_evidence: false,
      review_extraction: false,
      edit_claims: false,
      manage_investigation: true,
      assign_investigation: true,
      auditor_sign_off: true,
      generate_report: true,
      configure_ruleset: true,
      view_audit_log: true,
      export_evidence_manifest: true,
    },
    maxDocumentAccess: 'Confidential',
    redactPersonalData: false,
  },
  'Public User': {
    role: 'Public User',
    summary: 'Reads approved, releasable verification records, timelines, and published reports with personal data redacted.',
    canAccessRoutes: (pathname) => {
      if (pathname.endsWith('/review')) return false;
      return PUBLIC_ALLOWED_PREFIXES.some(
        (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
      );
    },
    actions: {
      upload_evidence: false,
      review_extraction: false,
      edit_claims: false,
      manage_investigation: false,
      assign_investigation: false,
      auditor_sign_off: false,
      generate_report: false,
      configure_ruleset: false,
      view_audit_log: false,
      export_evidence_manifest: false,
    },
    maxDocumentAccess: 'Public',
    redactPersonalData: true,
  },
};

export function canPerformAction(role: Role, action: WorkspaceAction): boolean {
  return ROLE_PERMISSION_SPECS[role]?.actions[action] ?? false;
}

export function canAccessRoute(
  role: Role,
  pathname: string
): { allowed: boolean; reason: string; suggestedRoles: Role[] } {
  const spec = ROLE_PERMISSION_SPECS[role];
  const allowed = spec.canAccessRoutes(pathname);
  if (allowed) {
    return { allowed: true, reason: '', suggestedRoles: [] };
  }

  const suggestedRoles = (Object.keys(ROLE_PERMISSION_SPECS) as Role[]).filter((r) =>
    ROLE_PERMISSION_SPECS[r].canAccessRoutes(pathname)
  );

  let reason = `${role} does not have permission to open this workspace section.`;
  if (role === 'Public User') {
    reason =
      'Public User access is limited to approved, releasable records, Result History timelines, Academy lessons, and published reports with personal data redacted.';
  } else if (role === 'Evidence Collector') {
    reason =
      'Evidence Collectors focus on field capture and SHA-256 registration. Internal review queues, investigations, and system audit trails require Analyst, Auditor, or Administrator roles.';
  }

  return { allowed: false, reason, suggestedRoles };
}

export function redactCollectorName(name: string, role: Role): string {
  if (!ROLE_PERMISSION_SPECS[role]?.redactPersonalData) return name;
  if (!name) return 'Redacted (NDPA 2023)';
  return 'Field Observer (Name Redacted)';
}

export function redactTextPII(text: string, role: Role): string {
  if (!ROLE_PERMISSION_SPECS[role]?.redactPersonalData) return text;
  if (!text) return text;
  return text
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[redacted-email]')
    .replace(/\+?\d[\d\s-]{7,}\d/g, '[redacted-phone]');
}

export function isDocumentAccessAllowed(role: Role, accessLevel: AccessLevel): boolean {
  if (accessLevel === 'Public') return true;
  if (accessLevel === 'Restricted') return role !== 'Public User';
  return role === 'Super Administrator' || role === 'Independent Auditor';
}
