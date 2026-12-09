import { AppShell } from '@/components/app-shell';
import { ArgueChat } from '@/components/argue-with-femi/argue-chat';
import { Flame } from 'lucide-react';

export default function ArgueWithFemiPage() {
  return (
    <AppShell>
      <div className="femi-page">
        <div className="femi-page-header">
          <div className="eyebrow" style={{ marginBottom: 8 }}>
            DEBATE ARENA
          </div>
          <div className="femi-page-title-row">
            <div className="femi-page-icon">
              <Flame size={20} />
            </div>
            <h1 className="femi-page-title">Argue with Femi</h1>
          </div>
          <p className="femi-page-desc">
            Challenge Femi on any topic. He is aggressive, never backs down,
            and will fight you even when the facts are crystal clear. Come
            prepared — he does not play.
          </p>
        </div>

        <ArgueChat />
      </div>
    </AppShell>
  );
}
