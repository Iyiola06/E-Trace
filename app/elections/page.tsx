import type { Metadata } from 'next';
import { WorkspaceShell } from '@/components/etrace/WorkspaceShell';
import { ElectionsView } from '@/components/etrace/ElectionsView';

export const metadata: Metadata = {
  title: 'Monitored Elections · E-TRACE',
  description:
    'Browse monitored election cycles, jurisdictional hierarchies, and aggregate verification summaries.',
};

export default function ElectionsPage() {
  return (
    <WorkspaceShell
      title="Monitored Elections"
      subtitle="Jurisdiction hierarchies, registered voter baselines, and forensic verification status."
    >
      <ElectionsView />
    </WorkspaceShell>
  );
}
