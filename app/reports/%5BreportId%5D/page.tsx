import type { Metadata } from 'next';
import { WorkspaceShell } from '@/components/etrace/WorkspaceShell';
import { ReportDetailView } from '@/components/etrace/ReportDetailView';

export const metadata: Metadata = {
  title: 'Verification Report Brief · E-TRACE',
  description:
    'Printable Paper-theme forensic verification report with SHA-256 verification metadata and CSV/PDF export.',
};

export default async function ReportDetailPage({
  params,
}: {
  params: Promise<{ reportId: string }>;
}) {
  const { reportId } = await params;

  return (
    <WorkspaceShell
      title="Forensic Verification Report"
      subtitle="Reproducible Paper-theme brief with evidence fingerprints and verification metadata."
    >
      <ReportDetailView reportId={reportId} />
    </WorkspaceShell>
  );
}
