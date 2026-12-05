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
      title="Result History"
      subtitle="How each result changed from polling unit to declaration."
    >
      <ResultHistoryView pollingUnitId={pollingUnitId} />
    </WorkspaceShell>
  );
}
