import { WorkspaceShell } from '@/components/etrace/WorkspaceShell';
import { ReportDetailView } from '@/components/etrace/ReportDetailView';

export default async function ReportDetailPage({
  params,
}: {
  params: Promise<{ reportId: string }>;
}) {
  const { reportId } = await params;
  return (
    <WorkspaceShell
      title="Forensic Verification Report"
      subtitle="Reproducible Paper brief with evidence fingerprints and verification metadata."
    >
      <ReportDetailView reportId={reportId} />
    </WorkspaceShell>
  );
}
