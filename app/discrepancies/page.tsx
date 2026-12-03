import type { Metadata } from 'next';
import { WorkspaceShell } from '@/components/etrace/WorkspaceShell';
import { DiscrepanciesView } from '@/components/etrace/DiscrepanciesView';

export const metadata: Metadata = {
  title: 'Discrepancies | E-TRACE',
  description:
    'Deterministic verification leads, cross-stage variances, ruleset controls, and LGA/Ward status mapping.',
};

export default function DiscrepanciesPage() {
  return (
    <WorkspaceShell
      title="Discrepancies"
      subtitle="Deterministic verification leads, cross-stage variances, and LGA/Ward status mapping."
    >
      <DiscrepanciesView />
    </WorkspaceShell>
  );
}
