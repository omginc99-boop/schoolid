import { getLocale, getTranslations } from 'next-intl/server';
import { requireSession, redirectNever } from '@/lib/auth';
import Messenger from '@/components/messages/Messenger';

export const metadata = { title: 'Messages' };

export default async function MessagesPage() {
  const t = await getTranslations('dashboard.messagesPage');
  const ctx = await requireSession();
  if (!ctx.profile.school_id) redirectNever({ href: '/dashboard', locale: await getLocale() });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{t('title')}</h1>
        <p className="text-sm mt-1" style={{ color: 'var(--muted)' }}>
          {t('subtitle')}
        </p>
      </div>
      <Messenger myProfileId={ctx.profile.id} schoolId={ctx.profile.school_id} />
    </div>
  );
}
