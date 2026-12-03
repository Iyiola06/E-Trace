import type { Metadata } from 'next';
import { WorkspaceShell } from '@/components/etrace/WorkspaceShell';
import { OverviewDashboard } from '@/components/etrace/OverviewDashboard';

export const metadata: Metadata = {
  title: 'Forensic Overview | E-TRACE',
  description:
    'Electoral verification telemetry, stage reconstruction charts, LGA polling unit coverage heatmap, and active investigative leads.',
};

export default function OverviewPage() {
  return (
    <WorkspaceShell
      title="Forensic Overview"
      subtitle="Chain-of-custody verification, append-only figure claims, and documented investigative leads."
    >
      <OverviewDashboard />
    </WorkspaceShell>
  );
}
