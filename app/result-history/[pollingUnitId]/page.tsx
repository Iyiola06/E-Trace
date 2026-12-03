import { WorkspaceShell } from '@/components/etrace/WorkspaceShell';
import { ResultHistoryView } from '@/components/etrace/ResultHistoryView';

export default async function PollingUnitResultHistoryPage({
  params,
}: {
  params: Promise<{ pollingUnitId: string }>;
}) {
  const { pollingUnitId } = await params;

  return (
    <WorkspaceShell
      title="Result History Reconstruction"
      subtitle="Chronological stage-by-stage verification timeline, variance matrix, and documentary custody graph."
    >
      <ResultHistoryView pollingUnitId={pollingUnitId} />
    </WorkspaceShell>
  );
}
