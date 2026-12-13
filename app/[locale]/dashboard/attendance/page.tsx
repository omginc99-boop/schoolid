import { getLocale, getTranslations } from 'next-intl/server';
import { redirect } from '@/i18n/navigation';
import { requireSession } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import AttendanceRegister from '@/components/attendance/AttendanceRegister';

export const metadata = { title: 'Attendance' };

// next-intl's redirect() has a conditional-type return signature that
// TypeScript's control-flow analysis doesn't recognize as `never`, so a bare
// `if (!x) redirect(...)` fails to narrow `x` afterward. This wrapper's plain
// `never` return type narrows correctly.
function redirectNever(args: Parameters<typeof redirect>[0]): never {
  redirect(args);
  throw new Error('unreachable');
}

export default async function AttendancePage() {
  const t = await getTranslations('dashboard.attendancePage');
  const ctx = await requireSession();
  const allowed = ['teacher', 'school_admin', 'principal'];
  if (!allowed.includes(ctx.profile.role) || !ctx.profile.school_id) redirectNever({ href: '/dashboard', locale: await getLocale() });

  const supabase = await createClient();
  const schoolId = ctx.profile.school_id;

  // Teachers see the classes they teach or are homeroom for; leadership sees all.
  let classes: { id: string; name: string; level: string | null }[] = [];
  if (ctx.profile.role === 'teacher') {
    const [{ data: taught }, { data: homeroom }] = await Promise.all([
      supabase.from('class_subjects').select('classes(id, name, level)').eq('teacher_profile_id', ctx.profile.id),
      supabase.from('classes').select('id, name, level').eq('homeroom_teacher_id', ctx.profile.id),
    ]);
    const map = new Map<string, { id: string; name: string; level: string | null }>();
    for (const row of taught ?? []) {
      // Supabase types an embedded relation as an array; normalise either shape.
      const rel = row.classes as unknown;
      const c = (Array.isArray(rel) ? rel[0] : rel) as { id: string; name: string; level: string | null } | null;
      if (c) map.set(c.id, c);
    }
    for (const c of homeroom ?? []) map.set(c.id, c);
    classes = [...map.values()];
  } else {
    const { data } = await supabase.from('classes').select('id, name, level').eq('school_id', schoolId).order('name');
    classes = data ?? [];
  }
  classes.sort((a, b) => a.name.localeCompare(b.name));

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{t('title')}</h1>
        <p className="text-sm mt-1" style={{ color: 'var(--muted)' }}>
          {t('subtitle')}
        </p>
      </div>
      <AttendanceRegister classes={classes} schoolId={schoolId} myProfileId={ctx.profile.id} />
    </div>
  );
}
