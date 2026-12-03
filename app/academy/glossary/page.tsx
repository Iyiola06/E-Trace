import type { Metadata } from 'next';
import { WorkspaceShell } from '@/components/etrace/WorkspaceShell';
import { GlossaryView } from '@/components/etrace/GlossaryView';

export const metadata: Metadata = {
  title: 'Plain-English Glossary | E-TRACE Academy',
  description:
    'Clear definitions and worked examples for cryptographic, forensic, and governance terms in E-TRACE.',
};

export default async function AcademyGlossaryPage({
  searchParams,
}: {
  searchParams: Promise<{ term?: string }>;
}) {
  const sp = await searchParams;

  return (
    <WorkspaceShell
      title="Plain-English Glossary"
      subtitle="Clear definitions and worked examples for forensic, cryptographic, and legal terms used across E-TRACE."
    >
      <GlossaryView initialQuery={sp.term || ''} />
    </WorkspaceShell>
  );
}
