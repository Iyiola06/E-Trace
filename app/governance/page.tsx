import type { Metadata } from 'next';
import { WorkspaceShell } from '@/components/etrace/WorkspaceShell';
import { GovernanceView } from '@/components/etrace/GovernanceView';

export const metadata: Metadata = {
  title: 'Governance, Ethics & NDPA 2023 · E-TRACE',
  description:
    'Verification methodology, definitions of Verified/Disputed/Unexplained, NDPA 2023 data protection notice, independence statement, and right of reply.',
};

export default function GovernancePage() {
  return (
    <WorkspaceShell
      title="Governance, Methodology & Data Protection"
      subtitle="Independence statement, evidentiary definitions, NDPA 2023 safeguards, and right-of-reply framework."
    >
      <GovernanceView />
    </WorkspaceShell>
  );
}
