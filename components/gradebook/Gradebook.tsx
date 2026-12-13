'use client';

// Mark entry. Teacher picks an exam, class and subject, types a score per
// student and saves. Re-saving updates marks in place (unique constraint on
// exam+student+subject), so it's safe to come back and correct anything.
import { useCallback, useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { createClient } from '@/lib/supabase/client';
import { Avatar, EmptyState } from '@/components/ui/primitives';
import { gradeLetter, gradeRemark, percentage, GRADE_BANDS } from '@/lib/grading';
import { Loader2, Save, BookOpen, Plus, Check, AlertCircle, X } from 'lucide-react';

interface Opt { id: string; name: string }
interface StudentRow { profileId: string; name: string; schoolidNumber: string | null }

const TONE_COLOR: Record<string, string> = {
  ok: 'var(--success)', brand: 'var(--brand)', warn: 'var(--warning)', bad: 'var(--danger)',
};

export default function Gradebook({
  schoolId, myProfileId, classes, subjects,
}: {
  schoolId: string; myProfileId: string;
  classes: Opt[]; subjects: Opt[];
}) {
  const t = useTranslations('dashboard.gradebook');
  const [exams, setExams] = useState<Opt[]>([]);
  const [terms, setTerms] = useState<Opt[]>([]);
  const [examId, setExamId] = useState('');
  const [classId, setClassId] = useState(classes[0]?.id ?? '');
  const [subjectId, setSubjectId] = useState(subjects[0]?.id ?? '');
  const [maxScore, setMaxScore] = useState(100);
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [scores, setScores] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [creatingExam, setCreatingExam] = useState(false);
  const [newExamName, setNewExamName] = useState('');
  const [newExamTerm, setNewExamTerm] = useState('');

  const loadExams = useCallback(async () => {
    const supabase = createClient();
    const [{ data: ex }, { data: tm }] = await Promise.all([
      supabase.from('exams').select('id, name, term_id').eq('school_id', schoolId).order('starts_on', { ascending: false }),
      supabase.from('terms').select('id, name, is_current').eq('school_id', schoolId).order('starts_on', { ascending: false }),
    ]);
    setExams((ex ?? []).map(e => ({ id: e.id, name: e.name })));
    const termOpts = (tm ?? []).map(t => ({ id: t.id, name: t.name }));
    setTerms(termOpts);
    setNewExamTerm(((tm ?? []).find(t => t.is_current) ?? (tm ?? [])[0])?.id ?? '');
    if (!examId && (ex ?? []).length) setExamId(ex![0].id);
    setLoading(false);
  }, [schoolId, examId]);

  useEffect(() => { loadExams(); }, [loadExams]);

  // Load the class list and any marks already recorded for this combination.
  const loadSheet = useCallback(async () => {
    if (!classId || !subjectId) return;
    setLoading(true);
    setError(null);
    setOk(null);
    const supabase = createClient();

    const [{ data: enrolled, error: e1 }, { data: existing }] = await Promise.all([
      supabase.from('enrollments')
        .select('student_profile_id, profiles!enrollments_student_profile_id_fkey(schoolid_number, people(full_name))')
        .eq('class_id', classId).eq('status', 'active'),
      examId
        ? supabase.from('exam_results')
            .select('student_profile_id, score, max_score')
            .eq('exam_id', examId).eq('subject_id', subjectId)
        : Promise.resolve({ data: [] }),
    ]);

    if (e1) { setError(e1.message); setLoading(false); return; }

    const rows: StudentRow[] = (enrolled ?? []).map(r => {
      const p = r.profiles as { schoolid_number?: string; people?: { full_name?: string } } | null;
      return {
        profileId: r.student_profile_id,
        name: p?.people?.full_name ?? t('defaultStudentName'),
        schoolidNumber: p?.schoolid_number ?? null,
      };
    }).sort((a, b) => a.name.localeCompare(b.name));

    const prefill: Record<string, string> = {};
    for (const r of existing ?? []) prefill[r.student_profile_id] = String(r.score);
    if ((existing ?? []).length) {
      setMaxScore(Number((existing ?? [])[0].max_score) || 100);
      setOk(t('alreadyRecordedNotice'));
    }

    setStudents(rows);
    setScores(prefill);
    setLoading(false);
  }, [classId, subjectId, examId]);

  useEffect(() => { loadSheet(); }, [loadSheet]);

  async function createExam(e: React.FormEvent) {
    e.preventDefault();
    if (!newExamName.trim() || !newExamTerm) return;
    setSaving(true); setError(null);
    const supabase = createClient();
    const today = new Date().toISOString().slice(0, 10);
    const { data, error } = await supabase.from('exams').insert({
      school_id: schoolId, term_id: newExamTerm, name: newExamName.trim(),
      starts_on: today, ends_on: today,
    }).select('id, name').single();
    if (error) setError(error.message);
    else if (data) {
      setExams(x => [{ id: data.id, name: data.name }, ...x]);
      setExamId(data.id);
      setCreatingExam(false);
      setNewExamName('');
      setOk(t('examCreatedNotice', { name: data.name }));
    }
    setSaving(false);
  }

  async function save() {
    if (!examId) { setError(t('errors.chooseExamFirst')); return; }
    const entries = students
      .map(s => ({ s, raw: scores[s.profileId] }))
      .filter(x => x.raw !== undefined && x.raw !== '');
    if (!entries.length) { setError(t('errors.enterAtLeastOneMark')); return; }

    const bad = entries.find(x => {
      const n = Number(x.raw);
      return Number.isNaN(n) || n < 0 || n > maxScore;
    });
    if (bad) { setError(t('errors.invalidMark', { raw: bad.raw, name: bad.s.name, max: maxScore })); return; }

    setSaving(true); setError(null); setOk(null);
    const supabase = createClient();

    const { data: exam } = await supabase.from('exams').select('term_id').eq('id', examId).maybeSingle();
    if (!exam) { setError(t('errors.examNoLongerExists')); setSaving(false); return; }

    const rows = entries.map(({ s, raw }) => {
      const score = Number(raw);
      return {
        school_id: schoolId,
        exam_id: examId,
        term_id: exam.term_id,
        student_profile_id: s.profileId,
        subject_id: subjectId,
        score,
        max_score: maxScore,
        grade_letter: gradeLetter(score, maxScore),
        remark: gradeRemark(score, maxScore),
        recorded_by: myProfileId,
      };
    });

    const { error } = await supabase
      .from('exam_results')
      .upsert(rows, { onConflict: 'exam_id,student_profile_id,subject_id' });

    if (error) setError(error.message);
    else setOk(t('savedMarksNotice', { count: rows.length }));
    setSaving(false);
  }

  const entered = students.filter(s => scores[s.profileId] !== undefined && scores[s.profileId] !== '').length;

  if (!classes.length || !subjects.length) {
    return (
      <div className="card">
        <EmptyState icon={BookOpen} message={t('noClassesOrSubjectsMessage')}
          hint={t('noClassesOrSubjectsHint')} />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Controls */}
      <div className="card p-4 space-y-4">
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
          <div>
            <label htmlFor="gexam" className="text-sm font-medium">{t('examLabel')}</label>
            <select id="gexam" className="input mt-1.5" value={examId}
              onChange={e => setExamId(e.target.value)} disabled={saving}>
              {exams.length ? exams.map(e => <option key={e.id} value={e.id}>{e.name}</option>)
                : <option value="">{t('noneYet')}</option>}
            </select>
          </div>
          <div>
            <label htmlFor="gclass" className="text-sm font-medium">{t('classLabel')}</label>
            <select id="gclass" className="input mt-1.5" value={classId}
              onChange={e => setClassId(e.target.value)} disabled={saving}>
              {classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="gsubject" className="text-sm font-medium">{t('subjectLabel')}</label>
            <select id="gsubject" className="input mt-1.5" value={subjectId}
              onChange={e => setSubjectId(e.target.value)} disabled={saving}>
              {subjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="gmax" className="text-sm font-medium">{t('totalMarksLabel')}</label>
            <input id="gmax" type="number" min={1} max={1000} className="input mt-1.5" value={maxScore}
              onChange={e => setMaxScore(Math.max(1, Number(e.target.value) || 100))} disabled={saving} />
          </div>
        </div>

        {creatingExam ? (
          <form onSubmit={createExam} className="grid sm:grid-cols-[1fr_1fr_auto_auto] gap-3 items-end p-3 rounded-xl"
            style={{ background: 'var(--surface-2)' }}>
            <div>
              <label htmlFor="nexam" className="text-sm font-medium">{t('newExamNameLabel')}</label>
              <input id="nexam" required className="input mt-1.5" placeholder={t('newExamNamePlaceholder')}
                value={newExamName} onChange={e => setNewExamName(e.target.value)} disabled={saving} />
            </div>
            <div>
              <label htmlFor="nterm" className="text-sm font-medium">{t('termLabel')}</label>
              <select id="nterm" className="input mt-1.5" value={newExamTerm}
                onChange={e => setNewExamTerm(e.target.value)} disabled={saving}>
                {terms.map(term => <option key={term.id} value={term.id}>{term.name}</option>)}
              </select>
            </div>
            <button type="submit" className="btn btn-primary !py-2.5" disabled={saving || !newExamName.trim()}>
              {saving ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />} {t('create')}
            </button>
            <button type="button" className="btn btn-outline !py-2.5" onClick={() => setCreatingExam(false)} disabled={saving}>
              <X size={15} />
            </button>
          </form>
        ) : (
          <button className="btn btn-outline !py-2 !text-[13px]" onClick={() => setCreatingExam(true)} disabled={saving}>
            <Plus size={14} /> {t('newExam')}
          </button>
        )}
      </div>

      {error ? <p className="text-[13px] rounded-xl p-3 flex gap-2" style={{ background: 'var(--danger-soft)', color: 'var(--danger)' }}><AlertCircle size={15} className="shrink-0 mt-0.5" />{error}</p> : null}
      {ok ? <p className="text-[13px] rounded-xl p-3 flex gap-2" style={{ background: 'var(--success-soft)', color: 'var(--success)' }}><Check size={15} className="shrink-0 mt-0.5" />{ok}</p> : null}

      {/* Mark sheet */}
      <div className="card">
        <div className="flex items-center justify-between gap-3 p-4" style={{ borderBottom: '1px solid var(--border)' }}>
          <p className="text-sm" style={{ color: 'var(--muted)' }}>
            {t.rich('enteredCount', {
              entered: (chunks) => <span className="font-semibold" style={{ color: 'var(--text)' }}>{chunks}</span>,
              count: entered,
              total: students.length,
            })}
          </p>
          <button onClick={save} className="btn btn-primary" disabled={saving || loading || !students.length}>
            {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />} {t('saveMarks')}
          </button>
        </div>

        {loading ? (
          <div className="flex justify-center py-12"><Loader2 size={22} className="animate-spin" style={{ color: 'var(--brand)' }} /></div>
        ) : students.length ? (
          <ul>
            {students.map((s, i) => {
              const raw = scores[s.profileId] ?? '';
              const n = raw === '' ? null : Number(raw);
              const valid = n !== null && !Number.isNaN(n) && n >= 0 && n <= maxScore;
              const band = valid ? GRADE_BANDS.find(b => percentage(n!, maxScore) >= b.min) : null;
              return (
                <li key={s.profileId} className="flex flex-wrap items-center gap-3 p-3"
                  style={{ borderTop: i ? '1px solid var(--border)' : 'none' }}>
                  <Avatar name={s.name} size={34} />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold truncate">{s.name}</p>
                    <p className="text-[11px] font-mono" style={{ color: 'var(--muted)' }}>{s.schoolidNumber}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="number" min={0} max={maxScore} className="input !w-24 text-center"
                      placeholder="—" value={raw} disabled={saving}
                      aria-label={t('markForStudent', { name: s.name, max: maxScore })}
                      onChange={e => setScores(v => ({ ...v, [s.profileId]: e.target.value }))}
                    />
                    <span className="text-[13px] w-10" style={{ color: 'var(--muted)' }}>/{maxScore}</span>
                    <span className="badge w-24 justify-center"
                      style={band
                        ? { background: 'transparent', color: TONE_COLOR[band.tone], border: `1px solid ${TONE_COLOR[band.tone]}` }
                        : { background: 'var(--surface-2)', color: 'var(--muted)' }}>
                      {band ? `${band.letter} · ${percentage(n!, maxScore)}%` : '—'}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <EmptyState icon={BookOpen} message={t('noStudentsMessage')}
            hint={t('noStudentsHint')} />
        )}
      </div>
    </div>
  );
}
