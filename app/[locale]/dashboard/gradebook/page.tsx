import { getLocale, getTranslations } from 'next-intl/server';
import { redirect } from '@/i18n/navigation';
import { requireSession } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import Gradebook from '@/components/gradebook/Gradebook';

export const metadata = { title: 'Gradebook' };

// next-intl's redirect() has a conditional-type return signature that
// TypeScript's control-flow analysis doesn't recognize as `never`, so a bare
// `if (!x) redirect(...)` fails to narrow `x` afterward. This wrapper's plain
// `never` return type narrows correctly.
function redirectNever(args: Parameters<typeof redirect>[0]): never {
  redirect(args);
  throw new Error('unreachable');
}

export default async function GradebookPage() {
  const t = await getTranslations('dashboard.gradebookPage');
  const ctx = await requireSession();
  const allowed = ['teacher', 'school_admin', 'principal', 'registrar'];
  if (!allowed.includes(ctx.profile.role) || !ctx.profile.school_id) redirectNever({ href: '/dashboard', locale: await getLocale() });

  const supabase = await createClient();
  const schoolId = ctx.profile.school_id;

  // Teachers only mark the classes and subjects they actually teach;
  // leadership can mark anything in the school.
  let classes: { id: string; name: string }[] = [];
  let subjects: { id: string; name: string }[] = [];

  if (ctx.profile.role === 'teacher') {
    const { data: taught } = await supabase
      .from('class_subjects')
      .select('classes(id, name), subjects(id, name)')
      .eq('teacher_profile_id', ctx.profile.id);
    const cMap = new Map<string, { id: string; name: string }>();
    const sMap = new Map<string, { id: string; name: string }>();
    for (const row of taught ?? []) {
      const rel = row.classes as unknown;
      const c = (Array.isArray(rel) ? rel[0] : rel) as { id: string; name: string } | null;
      if (c) cMap.set(c.id, c);
      const srel = row.subjects as unknown;
      const s = (Array.isArray(srel) ? srel[0] : srel) as { id: string; name: string } | null;
      if (s) sMap.set(s.id, s);
    }
    classes = [...cMap.values()];
    subjects = [...sMap.values()];
  } else {
    const [{ data: c }, { data: s }] = await Promise.all([
      supabase.from('classes').select('id, name').eq('school_id', schoolId).order('name'),
      supabase.from('subjects').select('id, name').eq('school_id', schoolId).order('name'),
    ]);
    classes = c ?? [];
    subjects = s ?? [];
  }
  classes.sort((a, b) => a.name.localeCompare(b.name));
  subjects.sort((a, b) => a.name.localeCompare(b.name));

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{t('title')}</h1>
        <p className="text-sm mt-1" style={{ color: 'var(--muted)' }}>
          {t('subtitle')}
        </p>
      </div>
      <Gradebook
        schoolId={schoolId}
        myProfileId={ctx.profile.id}
        classes={classes}
        subjects={subjects}
      />
    </div>
  );
}
