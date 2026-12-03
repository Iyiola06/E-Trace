import type { Metadata } from 'next';
import { WorkspaceShell } from '@/components/etrace/WorkspaceShell';
import { AuditLogView } from '@/components/etrace/AuditLogView';

export const metadata: Metadata = {
  title: 'Audit Log | E-TRACE',
  description:
    'Append-only, hash-chained cryptographic ledger of every vault and verification event.',
};

export default function AuditLogPage() {
  return (
    <WorkspaceShell
      title="Audit Log"
      subtitle="Append-only, hash-chained cryptographic ledger of every vault and verification event."
    >
      <AuditLogView />
    </WorkspaceShell>
  );
}
