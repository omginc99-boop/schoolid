import { getLocale, getTranslations } from 'next-intl/server';
import { requireSession, redirectNever } from '@/lib/auth';
import Announcements from '@/components/messages/Announcements';

export const metadata = { title: 'Announcements' };

const STAFF = [
  'teacher', 'principal', 'school_admin', 'finance', 'librarian',
  'transport', 'security', 'counselor', 'registrar',
];

export default async function AnnouncementsPage() {
  const t = await getTranslations('dashboard.announcementsPage');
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
      <Announcements
        schoolId={ctx.profile.school_id}
        myProfileId={ctx.profile.id}
        canPublish={STAFF.includes(ctx.profile.role)}
      />
    </div>
  );
}
