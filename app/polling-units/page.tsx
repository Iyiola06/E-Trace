import type { Metadata } from 'next';
import { WorkspaceShell } from '@/components/etrace/WorkspaceShell';
import { PollingUnitsView } from '@/components/etrace/PollingUnitsView';

export const metadata: Metadata = {
  title: 'Polling Units Directory · E-TRACE',
  description:
    'Search and inspect all 40 sampled polling units across LGAs, wards, accreditation counts, and verification statuses.',
};

export default function PollingUnitsPage() {
  return (
    <WorkspaceShell
      title="Polling Units Directory"
      subtitle="Searchable ledger of polling unit codes, accredited voter counts, and verification timelines."
    >
      <PollingUnitsView />
    </WorkspaceShell>
  );
}
