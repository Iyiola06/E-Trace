import type { Metadata } from 'next';
import { WorkspaceShell } from '@/components/etrace/WorkspaceShell';
import { ReportsIndexView } from '@/components/etrace/ReportsIndexView';

export const metadata: Metadata = {
  title: 'Forensic Reports · E-TRACE',
  description:
    'Generate, review, and export reproducible Paper-theme forensic verification briefs with SHA-256 metadata footers.',
};

export default function ReportsPage() {
  return (
    <WorkspaceShell
      title="Forensic Verification Reports"
      subtitle="Generate printable Paper briefs with evidence fingerprints, stage deltas, and verification metadata footers."
    >
      <ReportsIndexView />
    </WorkspaceShell>
  );
}
