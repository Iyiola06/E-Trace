import type { Metadata } from 'next';
import { WorkspaceShell } from '@/components/etrace/WorkspaceShell';
import { ResultHistoryIndexView } from '@/components/etrace/ResultHistoryIndexView';

export const metadata: Metadata = {
  title: 'Result History Index | E-TRACE',
  description:
    'Search polling units to reconstruct stage-by-stage evidentiary custody and figure lineage.',
};

export default function ResultHistoryIndexPage() {
  return (
    <WorkspaceShell
      title="Result History Reconstruction"
      subtitle="Select any polling unit to trace its stage-by-stage evidentiary custody and figure lineage."
    >
      <ResultHistoryIndexView />
    </WorkspaceShell>
  );
}
