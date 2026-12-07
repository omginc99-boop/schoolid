'use client';

// Staff-only controls on a report card: write the comments, then publish so
// the family can see it. Families never see an unpublished card (enforced by
// RLS, not just this UI).
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { Loader2, Check, AlertCircle, Send, EyeOff, Sparkles } from 'lucide-react';

export default function ReportCardComments({
  schoolId, studentProfileId, termId, myProfileId,
  initialTeacher, initialPrincipal, initialPublished, canPublish, aiContext,
}: {
  schoolId: string; studentProfileId: string; termId: string; myProfileId: string;
  initialTeacher: string; initialPrincipal: string; initialPublished: boolean;
  canPublish: boolean; aiContext: string;
}) {
  const router = useRouter();
  const [teacher, setTeacher] = useState(initialTeacher);
  const [principal, setPrincipal] = useState(initialPrincipal);
  const [published, setPublished] = useState(initialPublished);
  const [busy, setBusy] = useState(false);
  const [drafting, setDrafting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);

  async function persist(nextPublished = published) {
    setBusy(true); setError(null); setOk(null);
    const supabase = createClient();
    const { error } = await supabase.from('report_cards').upsert({
      school_id: schoolId,
      student_profile_id: studentProfileId,
      term_id: termId,
      teacher_comment: teacher.trim() || null,
      principal_comment: principal.trim() || null,
      published: nextPublished,
      published_at: nextPublished ? new Date().toISOString() : null,
      updated_by: myProfileId,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'student_profile_id,term_id' });

    if (error) setError(error.message);
    else {
      setPublished(nextPublished);
      setOk(nextPublished
        ? 'Published — the student and their parents can now see this report card.'
        : 'Saved. Not visible to the family until you publish it.');
      router.refresh();
    }
    setBusy(false);
  }

  async function draftWithAi() {
    setDrafting(true); setError(null);
    try {
      const res = await fetch('/api/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'report_writer',
          messages: [{ role: 'user', content: aiContext }],
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Could not draft a comment.');
      setTeacher(String(data.text ?? '').trim());
      setOk('Draft written by AI — read it over and edit before saving.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not draft a comment.');
    }
    setDrafting(false);
  }

  return (
    <div className="space-y-4 print:hidden">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <h2 className="section-title">Comments</h2>
        <span className={`badge ${published ? 'badge-ok' : 'badge-muted'}`}>
          {published ? <Check size={12} /> : <EyeOff size={12} />}
          {published ? 'Published to family' : 'Not yet published'}
        </span>
      </div>

      <div>
        <div className="flex items-center justify-between gap-3 mb-1.5">
          <label htmlFor="tcomment" className="text-sm font-medium">Class teacher&apos;s comment</label>
          <button onClick={draftWithAi} className="btn btn-outline !py-1.5 !px-3 !text-xs" disabled={drafting || busy}>
            {drafting ? <Loader2 size={12} className="animate-spin" /> : <Sparkles size={12} />} Draft with AI
          </button>
        </div>
        <textarea id="tcomment" rows={4} className="input" disabled={busy}
          placeholder="How did this student do this term? Strengths, and one thing to work on."
          value={teacher} onChange={e => setTeacher(e.target.value)} />
      </div>

      {canPublish ? (
        <div>
          <label htmlFor="pcomment" className="text-sm font-medium">Principal&apos;s comment</label>
          <textarea id="pcomment" rows={3} className="input mt-1.5" disabled={busy}
            placeholder="Optional — a closing word from the principal."
            value={principal} onChange={e => setPrincipal(e.target.value)} />
        </div>
      ) : null}

      {error ? <p className="text-[13px] rounded-xl p-3 flex gap-2" style={{ background: 'var(--danger-soft)', color: 'var(--danger)' }}><AlertCircle size={15} className="shrink-0 mt-0.5" />{error}</p> : null}
      {ok ? <p className="text-[13px] rounded-xl p-3 flex gap-2" style={{ background: 'var(--success-soft)', color: 'var(--success)' }}><Check size={15} className="shrink-0 mt-0.5" />{ok}</p> : null}

      <div className="flex flex-wrap gap-2">
        <button onClick={() => persist()} className="btn btn-outline" disabled={busy}>
          {busy ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />} Save draft
        </button>
        {published ? (
          <button onClick={() => persist(false)} className="btn btn-outline" disabled={busy}>
            <EyeOff size={15} /> Unpublish
          </button>
        ) : (
          <button onClick={() => persist(true)} className="btn btn-primary" disabled={busy}>
            {busy ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />} Publish to family
          </button>
        )}
      </div>
    </div>
  );
}
