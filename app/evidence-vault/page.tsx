import type { Metadata } from 'next';
import { WorkspaceShell } from '@/components/etrace/WorkspaceShell';
import { EvidenceVaultView } from '@/components/etrace/EvidenceVaultView';

export const metadata: Metadata = {
  title: 'Evidence Vault | E-TRACE',
  description:
    'Immutable repository of SHA-256 fingerprinted result sheets, collation scans, and supporting evidence.',
};

export default function EvidenceVaultPage() {
  return (
    <WorkspaceShell
      title="Evidence Vault"
      subtitle="Immutable repository of SHA-256 fingerprinted result sheets, collation scans, and supporting evidence."
    >
      <EvidenceVaultView />
    </WorkspaceShell>
  );
}
