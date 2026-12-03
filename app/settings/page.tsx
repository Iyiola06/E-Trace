import type { Metadata } from 'next';
import { WorkspaceShell } from '@/components/etrace/WorkspaceShell';
import { SettingsView } from '@/components/etrace/SettingsView';

export const metadata: Metadata = {
  title: 'Settings | E-TRACE',
  description:
    'Workspace theme, demo role & learner profile, Practice mode, onboarding replay, and repository resets.',
};

export default function SettingsPage() {
  return (
    <WorkspaceShell
      title="Settings"
      subtitle="Workspace theme, demo role & learner profile, Practice mode, onboarding replay, and repository resets."
    >
      <SettingsView />
    </WorkspaceShell>
  );
}
