import { WorkspaceShell } from '@/components/etrace/WorkspaceShell';
import { DocumentDetailView } from '@/components/etrace/DocumentDetailView';

export default async function EvidenceVaultDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return (
    <WorkspaceShell
      title="Evidence Artifact Detail"
      subtitle="Cryptographic fingerprint verification, immutable version history, and linked figure claims."
    >
      <DocumentDetailView documentId={id} />
    </WorkspaceShell>
  );
}
