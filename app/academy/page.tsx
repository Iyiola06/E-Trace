import type { Metadata } from 'next';
import { WorkspaceShell } from '@/components/etrace/WorkspaceShell';
import { AcademyHubView } from '@/components/etrace/AcademyHubView';

export const metadata: Metadata = {
  title: 'E-TRACE Academy | Learn Electoral Verification',
  description:
    'Role-based lessons, hands-on practice missions, guided tours, and plain-English verification training.',
};

export default function AcademyPage() {
  return (
    <WorkspaceShell
      title="E-TRACE Academy"
      subtitle="Role-based lessons, hands-on practice missions, guided workspace tours, and plain-English electoral verification skills."
    >
      <AcademyHubView />
    </WorkspaceShell>
  );
}
