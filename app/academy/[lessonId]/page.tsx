import { WorkspaceShell } from '@/components/etrace/WorkspaceShell';
import { LessonPlayerView } from '@/components/etrace/LessonPlayerView';
import { getLessonById } from '@/lib/academy/lessons';

export default async function AcademyLessonPage({
  params,
}: {
  params: Promise<{ lessonId: string }>;
}) {
  const { lessonId } = await params;
  const lesson = getLessonById(lessonId);

  return (
    <WorkspaceShell
      title={lesson?.title || 'Academy Lesson'}
      subtitle={
        lesson?.summary ||
        'Interactive step-by-step training module for electoral verification.'
      }
    >
      <LessonPlayerView lessonId={lessonId} />
    </WorkspaceShell>
  );
}
