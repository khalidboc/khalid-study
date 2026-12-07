
import { AppShell } from '@/components/app-shell';
import { StudyLibraryClient } from '@/components/study-library/study-library-client';

export default function StudyLibraryPage() {
  return (
    <AppShell>
      <StudyLibraryClient />
    </AppShell>
  );
}
