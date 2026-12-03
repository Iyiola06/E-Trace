import type { Metadata } from 'next';
import { WorkspaceShell } from '@/components/etrace/WorkspaceShell';
import { InvestigationsView } from '@/components/etrace/InvestigationsView';

export const metadata: Metadata = {
  title: 'Investigations | E-TRACE',
  description:
    'Structured case dossiers, analyst notes, evidence attachments, unresolved questions, and independent auditor sign-off.',
};

export default function InvestigationsPage() {
  return (
    <WorkspaceShell
      title="Investigations"
      subtitle="Structured case dossiers assigned to lead verification analysts with append-only neutral case notes."
    >
      <InvestigationsView />
    </WorkspaceShell>
  );
}
