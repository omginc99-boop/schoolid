import { getTranslations } from 'next-intl/server';
import { createClient } from '@/lib/supabase/server';
import type { SessionContext } from '@/lib/auth';
import { StatCard, PanelCard, EmptyState, StatusBadge, Avatar } from '@/components/ui/primitives';
import { formatDate } from '@/lib/format';
import type { UserRole } from '@/lib/types';
import { GraduationCap, Users, BookOpen, Layers, CalendarDays, ToggleRight, UserPlus } from 'lucide-react';
import StudentManager from '@/components/students/StudentManager';

export default async function AdminDashboard({ ctx }: { ctx: SessionContext }) {
  const t = await getTranslations('dashboard.adminDashboard');
  const tRoles = await getTranslations('dashboard.roles');
  const supabase = await createClient();
  const sid = ctx.profile.school_id!;

  const [studentsQ, parentsQ, staffQ, classesQ, subjectsQ, yearQ, termQ, admissionsQ, staffListQ] =
    await Promise.all([
      supabase.from('profiles').select('id', { count: 'exact', head: true })
        .eq('school_id', sid).eq('role', 'student').eq('status', 'active'),
      supabase.from('profiles').select('id', { count: 'exact', head: true })
        .eq('school_id', sid).eq('role', 'parent').eq('status', 'active'),
      supabase.from('profiles').select('id', { count: 'exact', head: true })
        .eq('school_id', sid).eq('status', 'active')
        .in('role', ['teacher', 'principal', 'finance', 'librarian', 'transport', 'security', 'counselor', 'registrar']),
      supabase.from('classes').select('id', { count: 'exact', head: true }).eq('school_id', sid),
      supabase.from('subjects').select('id', { count: 'exact', head: true }).eq('school_id', sid),
      supabase.from('academic_years').select('name').eq('school_id', sid).eq('is_current', true).maybeSingle(),
      supabase.from('terms').select('name, starts_on, ends_on').eq('school_id', sid).eq('is_current', true).maybeSingle(),
      supabase.from('admissions_applications').select('applicant_name, desired_level, status, submitted_at')
        .eq('school_id', sid).order('submitted_at', { ascending: false }).limit(5),
      supabase.from('profiles').select('role, title, schoolid_number, verification_status, people(full_name)')
        .eq('school_id', sid).eq('status', 'active')
        .in('role', ['teacher', 'principal', 'finance', 'librarian', 'transport', 'security', 'counselor', 'registrar'])
        .order('role').limit(12),
    ]);

  const modules = ctx.school?.enabled_modules ?? [];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{t('title')}</h1>
        <p className="text-sm mt-1" style={{ color: 'var(--muted)' }}>
          {yearQ.data?.name ?? t('noYear')} · {termQ.data?.name ?? t('noTerm')}
          {termQ.data ? ` (${formatDate(termQ.data.starts_on)} – ${formatDate(termQ.data.ends_on)})` : ''}
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard label={t('students')} value={studentsQ.count ?? 0} icon={GraduationCap} />
        <StatCard label={t('parents')} value={parentsQ.count ?? 0} icon={Users} />
        <StatCard label={t('staff')} value={staffQ.count ?? 0} icon={Users} tone="gold" />
        <StatCard label={t('classes')} value={classesQ.count ?? 0} icon={Layers} />
        <StatCard label={t('subjects')} value={subjectsQ.count ?? 0} icon={BookOpen} />
      </div>

      {/* Enroll people right from the dashboard: add students one-by-one or in
          bulk, register parents and link families, and add teachers & staff.
          Every person added is issued a verified SchoolID automatically. */}
      <PanelCard
        title={t('enrollTitle')}
        action={
          <span className="badge badge-brand"><UserPlus size={12} /> {t('instantSchoolId')}</span>
        }
      >
        <p className="text-sm mb-4" style={{ color: 'var(--muted)' }}>
          {t('enrollBody')}
        </p>
        <StudentManager schoolId={sid} />
      </PanelCard>

      <div className="grid lg:grid-cols-3 gap-5">
        <PanelCard title={t('staffDirectory')} className="lg:col-span-2">
          {(staffListQ.data ?? []).length ? (
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>{t('colName')}</th><th>{t('colRole')}</th><th>{t('colSchoolId')}</th><th>{t('colVerification')}</th></tr></thead>
                <tbody>
                  {(staffListQ.data ?? []).map((s, i) => {
                    const name = (s.people as { full_name?: string } | null)?.full_name ?? '—';
                    return (
                      <tr key={i}>
                        <td>
                          <div className="flex items-center gap-2.5">
                            <Avatar name={name} size={28} />
                            <div>
                              <p className="font-medium">{name}</p>
                              <p className="text-xs" style={{ color: 'var(--muted)' }}>{s.title}</p>
                            </div>
                          </div>
                        </td>
                        <td>{tRoles(s.role as UserRole)}</td>
                        <td className="font-mono text-[13px]">{s.schoolid_number}</td>
                        <td><StatusBadge status={s.verification_status} /></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState icon={Users} message={t('noStaff')} hint={t('noStaffHint')} />
          )}
        </PanelCard>

        <div className="space-y-5">
          <PanelCard title={t('recentAdmissions')}>
            {(admissionsQ.data ?? []).length ? (
              <ul className="space-y-2.5">
                {(admissionsQ.data ?? []).map((a, i) => (
                  <li key={i} className="flex items-center gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium truncate">{a.applicant_name}</p>
                      <p className="text-xs" style={{ color: 'var(--muted)' }}>{a.desired_level} · {formatDate(a.submitted_at)}</p>
                    </div>
                    <StatusBadge status={a.status} />
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState icon={CalendarDays} message={t('noApplications')} />
            )}
          </PanelCard>

          <PanelCard title={t('enabledModules')}>
            <div className="flex flex-wrap gap-1.5">
              {modules.map(m => (
                <span key={m} className="badge badge-brand">
                  <ToggleRight size={12} /> {m.replace(/_/g, ' ')}
                </span>
              ))}
            </div>
            <p className="text-xs mt-3" style={{ color: 'var(--muted)' }}>
              {t('enabledModulesHint')}
            </p>
          </PanelCard>
        </div>
      </div>
    </div>
  );
}
