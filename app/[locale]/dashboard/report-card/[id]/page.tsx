// A term's report card for one student: every subject, the term average,
// class position, attendance, and staff comments. Staff can edit and publish;
// families see it only once published (RLS enforces both).
import { notFound } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { redirect, Link } from '@/i18n/navigation';
import { requireSession } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { PanelCard, EmptyState, Avatar, StatCard } from '@/components/ui/primitives';
import ReportCardComments from '@/components/gradebook/ReportCardComments';
import PrintButton from '@/components/gradebook/PrintButton';
import TermSelect from '@/components/gradebook/TermSelect';
import { bandFor, gradeLetter, ordinal, percentage } from '@/lib/grading';
import { formatDate, pct } from '@/lib/format';
import { ArrowLeft, Trophy, ClipboardCheck, Users, FileText } from 'lucide-react';

export const metadata = { title: 'Report card' };

const STAFF = ['teacher', 'principal', 'school_admin', 'registrar'];
const TONE_COLOR: Record<string, string> = {
  ok: 'var(--success)', brand: 'var(--brand)', warn: 'var(--warning)', bad: 'var(--danger)',
};

// next-intl's redirect() has a conditional-type return signature that
// TypeScript's control-flow analysis doesn't recognize as `never`, so a bare
// `if (!x) redirect(...)` fails to narrow `x` afterward. This wrapper's plain
// `never` return type narrows correctly.
function redirectNever(args: Parameters<typeof redirect>[0]): never {
  redirect(args);
  throw new Error('unreachable');
}

export default async function ReportCardPage({
  params, searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ term?: string }>;
}) {
  const t = await getTranslations('dashboard.reportCardPage');
  const { id } = await params;
  const { term: termParam } = await searchParams;
  const ctx = await requireSession();
  const supabase = await createClient();
  const schoolId = ctx.profile.school_id;
  if (!schoolId) redirectNever({ href: '/dashboard', locale: await getLocale() });

  const isStaff = STAFF.includes(ctx.profile.role);

  const { data: student } = await supabase
    .from('profiles')
    .select('id, schoolid_number, verification_status, people(full_name, photo_url)')
    .eq('id', id)
    .maybeSingle();
  if (!student) notFound();

  // Which term are we reporting on?
  const { data: terms } = await supabase
    .from('terms')
    .select('id, name, is_current, starts_on, ends_on, academic_years(name)')
    .eq('school_id', schoolId)
    .order('starts_on', { ascending: false });
  const termList = terms ?? [];
  const term = termList.find(t => t.id === termParam)
    ?? termList.find(t => t.is_current)
    ?? termList[0];
  if (!term) {
    return (
      <div className="card">
        <EmptyState icon={FileText} message={t('noTermsMessage')}
          hint={t('noTermsHint')} />
      </div>
    );
  }

  const [resultsQ, enrollmentQ, attendanceQ, cardQ] = await Promise.all([
    supabase.from('exam_results')
      .select('score, max_score, grade_letter, remark, subject_id, subjects(name), exams(name)')
      .eq('student_profile_id', id).eq('term_id', term.id),
    supabase.from('enrollments')
      .select('class_id, classes(name, level)')
      .eq('student_profile_id', id).eq('status', 'active').maybeSingle(),
    supabase.from('attendance')
      .select('status')
      .eq('student_profile_id', id)
      .gte('date', term.starts_on).lte('date', term.ends_on),
    supabase.from('report_cards')
      .select('teacher_comment, principal_comment, published')
      .eq('student_profile_id', id).eq('term_id', term.id).maybeSingle(),
  ]);

  const results = resultsQ.data ?? [];
  const card = cardQ.data;

  // Families only ever reach a published card.
  if (!isStaff && !card?.published) {
    return (
      <div className="space-y-5">
        <Link href="/dashboard" className="text-sm font-medium inline-flex items-center gap-1.5" style={{ color: 'var(--brand)' }}>
          <ArrowLeft size={15} /> {t('backToDashboard')}
        </Link>
        <div className="card">
          <EmptyState icon={FileText} message={t('notPublishedMessage')}
            hint={t('notPublishedHint', { term: term.name })} />
        </div>
      </div>
    );
  }

  const name = (student.people as { full_name?: string } | null)?.full_name ?? t('defaultStudentName');
  const photo = (student.people as { photo_url?: string } | null)?.photo_url ?? null;
  const className = (enrollmentQ.data?.classes as { name?: string } | null)?.name ?? '—';
  const classId = enrollmentQ.data?.class_id;

  // Average across every subject sat this term.
  const totalPct = results.length
    ? Math.round(results.reduce((s, r) => s + percentage(r.score, r.max_score), 0) / results.length)
    : null;

  // Class position: compare this term's averages across everyone in the class.
  let position: number | null = null;
  let classSize: number | null = null;
  if (classId && totalPct !== null) {
    const { data: classmates } = await supabase
      .from('enrollments').select('student_profile_id').eq('class_id', classId).eq('status', 'active');
    const ids = (classmates ?? []).map(c => c.student_profile_id);
    if (ids.length) {
      const { data: allResults } = await supabase
        .from('exam_results').select('student_profile_id, score, max_score')
        .eq('term_id', term.id).in('student_profile_id', ids);
      const byStudent = new Map<string, { sum: number; n: number }>();
      for (const r of allResults ?? []) {
        const cur = byStudent.get(r.student_profile_id) ?? { sum: 0, n: 0 };
        cur.sum += percentage(r.score, r.max_score);
        cur.n += 1;
        byStudent.set(r.student_profile_id, cur);
      }
      const averages = [...byStudent.entries()].map(([sid, v]) => ({ sid, avg: v.sum / v.n }));
      if (averages.length) {
        averages.sort((a, b) => b.avg - a.avg);
        const idx = averages.findIndex(a => a.sid === id);
        if (idx >= 0) { position = idx + 1; classSize = averages.length; }
      }
    }
  }

  const attendance = attendanceQ.data ?? [];
  const present = attendance.filter(a => a.status === 'present' || a.status === 'late').length;
  const attendancePct = attendance.length ? pct(present, attendance.length) : null;

  const overallBand = totalPct !== null ? bandFor(totalPct, 100) : null;
  const yearName = (term.academic_years as { name?: string } | null)?.name ?? '';

  const aiContext = [
    `Write a class teacher's report card comment for ${name}, a ${className} student at ${ctx.school?.name ?? 'our school'}.`,
    `Term: ${term.name} ${yearName}.`,
    totalPct !== null ? `Overall average: ${totalPct}% (grade ${gradeLetter(totalPct, 100)}).` : 'No exam results recorded.',
    position && classSize ? `Class position: ${position} of ${classSize}.` : '',
    attendancePct !== null ? `Attendance: ${attendancePct}% (${present} of ${attendance.length} days).` : '',
    results.length
      ? 'Subject scores: ' + results.map(r => `${(r.subjects as { name?: string } | null)?.name} ${percentage(r.score, r.max_score)}%`).join(', ') + '.'
      : '',
  ].filter(Boolean).join(' ');

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3 flex-wrap print:hidden">
        <Link href={`/dashboard/child/${id}`} className="text-sm font-medium inline-flex items-center gap-1.5" style={{ color: 'var(--brand)' }}>
          <ArrowLeft size={15} /> {t('backToStudent')}
        </Link>
        <div className="flex items-center gap-2">
          {termList.length > 1 ? (
            <TermSelect terms={termList.map(t => ({ id: t.id, name: t.name }))} current={term.id} />
          ) : null}
          <PrintButton />
        </div>
      </div>

      {/* The card itself */}
      <div className="card p-6 md:p-8 space-y-6">
        <header className="flex items-start justify-between gap-4 flex-wrap"
          style={{ borderBottom: '2px solid var(--brand)', paddingBottom: 16 }}>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">{ctx.school?.name}</h1>
            <p className="text-sm mt-0.5" style={{ color: 'var(--muted)' }}>
              {t('reportCardHeading', { term: term.name, year: yearName })}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Avatar name={name} src={photo} size={54} />
            <div>
              <p className="font-bold">{name}</p>
              <p className="text-[13px]" style={{ color: 'var(--muted)' }}>
                {className} · <span className="font-mono">{student.schoolid_number}</span>
              </p>
            </div>
          </div>
        </header>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard label={t('termAverage')} value={totalPct !== null ? `${totalPct}%` : '—'}
            sub={overallBand ? t('gradeSub', { letter: overallBand.letter, remark: overallBand.remark }) : t('noResultsYet')}
            icon={Trophy} tone={overallBand?.tone === 'bad' ? 'bad' : overallBand?.tone === 'warn' ? 'warn' : 'ok'} />
          <StatCard label={t('classPosition')} value={position ? ordinal(position) : '—'}
            sub={classSize ? t('outOf', { count: classSize }) : ''} icon={Users} tone="gold" />
          <StatCard label={t('attendance')} value={attendancePct !== null ? `${attendancePct}%` : '—'}
            sub={attendance.length ? t('daysOf', { present, total: attendance.length }) : t('nothingRecorded')}
            icon={ClipboardCheck}
            tone={attendancePct === null ? 'brand' : attendancePct >= 90 ? 'ok' : attendancePct >= 75 ? 'warn' : 'bad'} />
          <StatCard label={t('subjects')} value={results.length} sub={t('satThisTerm')} icon={FileText} />
        </div>

        <div>
          <h2 className="section-title mb-3">{t('subjectResults')}</h2>
          {results.length ? (
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>{t('subject')}</th><th>{t('exam')}</th><th>{t('score')}</th><th>%</th><th>{t('grade')}</th><th>{t('remark')}</th></tr></thead>
                <tbody>
                  {results.map((r, i) => {
                    const p = percentage(r.score, r.max_score);
                    const band = bandFor(r.score, r.max_score);
                    return (
                      <tr key={i}>
                        <td className="font-medium">{(r.subjects as { name?: string } | null)?.name}</td>
                        <td style={{ color: 'var(--muted)' }}>{(r.exams as { name?: string } | null)?.name ?? '—'}</td>
                        <td>{Math.round(r.score)}/{Math.round(r.max_score)}</td>
                        <td>{p}%</td>
                        <td>
                          <span className="badge" style={{
                            background: 'transparent',
                            color: TONE_COLOR[band.tone],
                            border: `1px solid ${TONE_COLOR[band.tone]}`,
                          }}>{r.grade_letter ?? band.letter}</span>
                        </td>
                        <td style={{ color: 'var(--muted)' }}>{r.remark ?? band.remark}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState icon={FileText} message={t('noResultsMessage')}
              hint={t('noResultsHint')} />
          )}
        </div>

        {(card?.teacher_comment || card?.principal_comment) ? (
          <div className="space-y-3">
            {card?.teacher_comment ? (
              <div className="p-4 rounded-xl" style={{ background: 'var(--surface-2)' }}>
                <p className="text-xs font-semibold uppercase tracking-wide" style={{ color: 'var(--muted)' }}>{t('classTeacher')}</p>
                <p className="text-sm mt-1.5 leading-relaxed whitespace-pre-wrap">{card.teacher_comment}</p>
              </div>
            ) : null}
            {card?.principal_comment ? (
              <div className="p-4 rounded-xl" style={{ background: 'var(--gold-soft)' }}>
                <p className="text-xs font-semibold uppercase tracking-wide" style={{ color: 'var(--gold)' }}>{t('principal')}</p>
                <p className="text-sm mt-1.5 leading-relaxed whitespace-pre-wrap">{card.principal_comment}</p>
              </div>
            ) : null}
          </div>
        ) : null}

        <footer className="text-[11px] pt-4" style={{ color: 'var(--muted)', borderTop: '1px solid var(--border)' }}>
          {t('issuedBy', { school: ctx.school?.name ?? '', date: formatDate(new Date().toISOString()) })} ·{' '}
          {t('verifyHint', { qrPlaceholder: `{${t('theirQr')}}` })}
        </footer>
      </div>

      {isStaff ? (
        <div className="card p-6">
          <ReportCardComments
            schoolId={schoolId}
            studentProfileId={id}
            termId={term.id}
            myProfileId={ctx.profile.id}
            initialTeacher={card?.teacher_comment ?? ''}
            initialPrincipal={card?.principal_comment ?? ''}
            initialPublished={Boolean(card?.published)}
            canPublish={['principal', 'school_admin'].includes(ctx.profile.role)}
            aiContext={aiContext}
          />
        </div>
      ) : null}
    </div>
  );
}
