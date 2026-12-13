import { getLocale, getTranslations } from 'next-intl/server';
import { requireSession, redirectNever } from '@/lib/auth';
import StudentManager from '@/components/students/StudentManager';

export const metadata = { title: 'Students' };

export default async function StudentsPage() {
  const t = await getTranslations('dashboard.studentsPage');
  const ctx = await requireSession();
  const allowed = ['school_admin', 'principal', 'registrar', 'teacher'];
  if (!allowed.includes(ctx.profile.role) || !ctx.profile.school_id) redirectNever({ href: '/dashboard', locale: await getLocale() });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{t('title')}</h1>
        <p className="text-sm mt-1" style={{ color: 'var(--muted)' }}>
          {t('subtitle')}
        </p>
      </div>
      <StudentManager schoolId={ctx.profile.school_id} />
    </div>
  );
}
