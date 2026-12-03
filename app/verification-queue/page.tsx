import type { Metadata } from 'next';
import { WorkspaceShell } from '@/components/etrace/WorkspaceShell';
import { VerificationQueueView } from '@/components/etrace/VerificationQueueView';

export const metadata: Metadata = {
  title: 'Verification Queue | E-TRACE',
  description:
    'Prioritized AI extraction and double-entry human confirmation queue across registered result sheets.',
};

export default function VerificationQueuePage() {
  return (
    <WorkspaceShell
      title="Verification Queue"
      subtitle="Prioritized AI extraction and double-entry human confirmation queue across all registered result sheets."
    >
      <VerificationQueueView />
    </WorkspaceShell>
  );
}
