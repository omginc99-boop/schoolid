import { getLocale, getTranslations } from 'next-intl/server';
import { redirect } from '@/i18n/navigation';
import { requireSession } from '@/lib/auth';
import SchoolSetup from '@/components/setup/SchoolSetup';

export const metadata = { title: 'School setup' };

// next-intl's redirect() has a conditional return type that TypeScript's
// control-flow analysis doesn't recognize as `never`, so a bare
// `if (!x) redirect(...)` fails to narrow `x` afterward. This thin wrapper
// has a plain `never` return type, which does narrow correctly.
function redirectNever(args: Parameters<typeof redirect>[0]): never {
  redirect(args);
  throw new Error('unreachable');
}

export default async function SetupPage() {
  const ctx = await requireSession();
  const t = await getTranslations('dashboard.setupPage');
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
      <SchoolSetup schoolId={ctx.profile.school_id} />
    </div>
  );
}
