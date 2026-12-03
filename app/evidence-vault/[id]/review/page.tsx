import { Suspense } from 'react';
import { WorkspaceShell } from '@/components/etrace/WorkspaceShell';
import { DocumentReviewWorkspace } from '@/components/etrace/DocumentReviewWorkspace';

export default async function DocumentReviewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return (
    <WorkspaceShell
      title="Document Recognition & Double-Entry Review"
      subtitle="AI proposes bounding-boxed figures with calibrated confidence. Two human reviewers independently confirm before figures enter the ledger."
    >
      <Suspense fallback={<div className="text-xs text-[var(--text-muted)]">Loading review workspace...</div>}>
        <DocumentReviewWorkspace documentId={id} />
      </Suspense>
    </WorkspaceShell>
  );
}
