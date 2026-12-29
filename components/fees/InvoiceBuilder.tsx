'use client';

// Three questions, in the order a bursar actually asks them: who is being
// billed, what for, and by when. The running total is always visible, because
// the moment that matters is the one just before you issue 400 invoices.

import { useMemo, useState } from 'react';
import { Link } from '@/i18n/navigation';
import { Loader2, Plus, X, Check, Users, Receipt } from 'lucide-react';

export interface BuilderData {
  currency: string;
  classes: { id: string; name: string; level: string | null }[];
  students: { id: string; name: string; number: string | null; classId: string | null }[];
  terms: { id: string; name: string; isCurrent: boolean }[];
  feeStructures: { id: string; name: string; amount: number }[];
}

export interface BuilderCopy {
  who: string; scopeAll: string; scopeClass: string; scopeStudents: string;
  chooseClass: string; searchStudents: string; selectedCount: string; noStudents: string;
  what: string; description: string; amount: string; addLine: string; removeLine: string;
  prefill: string;
  when: string; dueDate: string; term: string; noTerm: string;
  perStudent: string; grandTotal: string; submit: string; working: string;
  successTitle: string; issueMore: string; viewFees: string; genericError: string;
}

type Scope = 'all' | 'class' | 'students';
interface Line { description: string; amount: string }

function money(n: number, currency: string) {
  return `${currency} ${n.toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
}

/** Default due date: four weeks out, which is the usual term-fee window. */
function defaultDue(): string {
  const d = new Date();
  d.setDate(d.getDate() + 28);
  return d.toISOString().slice(0, 10);
}

export default function InvoiceBuilder({ data, copy }: { data: BuilderData; copy: BuilderCopy }) {
  const [scope, setScope] = useState<Scope>('class');
  const [classId, setClassId] = useState(data.classes[0]?.id ?? '');
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState('');

  const [lines, setLines] = useState<Line[]>([{ description: '', amount: '' }]);
  const [dueOn, setDueOn] = useState(defaultDue());
  const [termId, setTermId] = useState(data.terms.find(t => t.isCurrent)?.id ?? '');

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ created: number; total: number; currency: string } | null>(null);

  const perStudent = useMemo(
    () => lines.reduce((n, l) => n + (Number.parseFloat(l.amount) || 0), 0),
    [lines],
  );

  const recipientCount = useMemo(() => {
    if (scope === 'all') return data.students.length;
    if (scope === 'class') return data.students.filter(s => s.classId === classId).length;
    return picked.size;
  }, [scope, classId, picked, data.students]);

  const visibleStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return data.students;
    return data.students.filter(
      s => s.name.toLowerCase().includes(q) || (s.number ?? '').toLowerCase().includes(q),
    );
  }, [search, data.students]);

  const valid =
    recipientCount > 0 &&
    perStudent > 0 &&
    lines.every(l => !l.description.trim() || Number.parseFloat(l.amount) > 0) &&
    lines.some(l => l.description.trim() && Number.parseFloat(l.amount) > 0) &&
    Boolean(dueOn);

  function toggle(id: string) {
    setPicked(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!valid || busy) return;
    setBusy(true);
    setError(null);

    try {
      const res = await fetch('/api/fees/invoices', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scope,
          classId: scope === 'class' ? classId : undefined,
          studentProfileIds: scope === 'students' ? [...picked] : undefined,
          items: lines
            .filter(l => l.description.trim() && Number.parseFloat(l.amount) > 0)
            .map(l => ({ description: l.description.trim(), amount: Number.parseFloat(l.amount) })),
          dueOn,
          termId: termId || null,
        }),
      });
      const payload = await res.json();
      if (!res.ok || !payload.ok) throw new Error(payload.error ?? copy.genericError);
      setDone({ created: payload.created, total: payload.total, currency: payload.currency });
    } catch (err) {
      setError(err instanceof Error ? err.message : copy.genericError);
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <div className="card p-6 text-center space-y-4">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full"
          style={{ background: 'var(--success-soft)', color: 'var(--success)' }}>
          <Check size={24} />
        </div>
        <div>
          <h2 className="text-lg font-bold">{copy.successTitle}</h2>
          <p className="text-sm mt-1" style={{ color: 'var(--muted)' }}>
            {done.created} × {money(done.total, done.currency)} ={' '}
            <strong>{money(done.created * done.total, done.currency)}</strong>
          </p>
        </div>
        <div className="flex gap-2 justify-center flex-wrap">
          <Link href="/dashboard/fees" className="btn btn-primary">
            <Receipt size={15} /> {copy.viewFees}
          </Link>
          <button className="btn btn-outline" onClick={() => { setDone(null); setPicked(new Set()); }}>
            {copy.issueMore}
          </button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {/* ── Who ── */}
      <section className="card p-5 space-y-3.5">
        <h2 className="section-title flex items-center gap-2"><Users size={15} /> {copy.who}</h2>

        <div className="flex gap-2 flex-wrap">
          {([
            ['class', copy.scopeClass],
            ['all', copy.scopeAll],
            ['students', copy.scopeStudents],
          ] as [Scope, string][]).map(([key, label]) => (
            <button key={key} type="button"
              onClick={() => setScope(key)}
              className={`btn ${scope === key ? 'btn-primary' : 'btn-outline'} !py-2 !px-3.5 !text-[13px]`}>
              {label}
            </button>
          ))}
        </div>

        {scope === 'class' ? (
          <label className="block">
            <span className="text-[13px] font-medium">{copy.chooseClass}</span>
            <select className="input mt-1.5" value={classId} onChange={e => setClassId(e.target.value)}>
              {data.classes.map(c => (
                <option key={c.id} value={c.id}>
                  {c.name}{c.level ? ` · ${c.level}` : ''}
                </option>
              ))}
            </select>
          </label>
        ) : null}

        {scope === 'students' ? (
          <div className="space-y-2">
            <input className="input" placeholder={copy.searchStudents}
              value={search} onChange={e => setSearch(e.target.value)} />
            <div className="max-h-60 overflow-y-auto rounded-xl"
              style={{ border: '1px solid var(--border)' }}>
              {visibleStudents.length ? visibleStudents.map(s => (
                <label key={s.id}
                  className="flex items-center gap-2.5 px-3 py-2 text-[13px] cursor-pointer"
                  style={{ borderBottom: '1px solid var(--border)' }}>
                  <input type="checkbox" checked={picked.has(s.id)} onChange={() => toggle(s.id)} />
                  <span className="flex-1">{s.name}</span>
                  {s.number ? (
                    <span className="font-mono text-[11.5px]" style={{ color: 'var(--muted)' }}>
                      {s.number}
                    </span>
                  ) : null}
                </label>
              )) : (
                <p className="p-3 text-[13px]" style={{ color: 'var(--muted)' }}>{copy.noStudents}</p>
              )}
            </div>
          </div>
        ) : null}

        <p className="text-[13px]" style={{ color: 'var(--muted)' }}>
          {copy.selectedCount.replace('{n}', String(recipientCount))}
        </p>
      </section>

      {/* ── What ── */}
      <section className="card p-5 space-y-3.5">
        <h2 className="section-title flex items-center gap-2"><Receipt size={15} /> {copy.what}</h2>

        {data.feeStructures.length ? (
          <div className="flex gap-1.5 flex-wrap">
            <span className="text-[12.5px] self-center" style={{ color: 'var(--muted)' }}>
              {copy.prefill}
            </span>
            {data.feeStructures.map(f => (
              <button key={f.id} type="button"
                onClick={() => setLines(l => {
                  const empty = l.length === 1 && !l[0].description && !l[0].amount;
                  const row = { description: f.name, amount: String(f.amount) };
                  return empty ? [row] : [...l, row];
                })}
                className="btn btn-outline !py-1.5 !px-2.5 !text-[12px]">
                <Plus size={11} /> {f.name}
              </button>
            ))}
          </div>
        ) : null}

        <div className="space-y-2">
          {lines.map((line, i) => (
            <div key={i} className="flex gap-2">
              <input className="input flex-1" placeholder={copy.description}
                value={line.description} maxLength={120}
                onChange={e => setLines(l => l.map((x, j) => j === i ? { ...x, description: e.target.value } : x))} />
              <input className="input" style={{ width: 130 }} placeholder={copy.amount}
                inputMode="decimal" value={line.amount}
                onChange={e => setLines(l => l.map((x, j) => j === i ? { ...x, amount: e.target.value.replace(/[^\d.]/g, '') } : x))} />
              {lines.length > 1 ? (
                <button type="button" aria-label={copy.removeLine}
                  className="btn btn-outline !px-2.5 shrink-0"
                  onClick={() => setLines(l => l.filter((_, j) => j !== i))}>
                  <X size={14} />
                </button>
              ) : null}
            </div>
          ))}
        </div>

        {lines.length < 20 ? (
          <button type="button" className="btn btn-outline !py-2 !px-3 !text-[13px]"
            onClick={() => setLines(l => [...l, { description: '', amount: '' }])}>
            <Plus size={13} /> {copy.addLine}
          </button>
        ) : null}
      </section>

      {/* ── When ── */}
      <section className="card p-5 space-y-3.5">
        <h2 className="section-title">{copy.when}</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="text-[13px] font-medium">{copy.dueDate}</span>
            <input type="date" className="input mt-1.5" value={dueOn}
              onChange={e => setDueOn(e.target.value)} required />
          </label>
          {data.terms.length ? (
            <label className="block">
              <span className="text-[13px] font-medium">{copy.term}</span>
              <select className="input mt-1.5" value={termId} onChange={e => setTermId(e.target.value)}>
                <option value="">{copy.noTerm}</option>
                {data.terms.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </label>
          ) : null}
        </div>
      </section>

      {/* ── Confirm ── */}
      <section className="card p-5 space-y-3">
        <div className="flex justify-between text-sm">
          <span style={{ color: 'var(--muted)' }}>{copy.perStudent}</span>
          <span className="font-semibold">{money(perStudent, data.currency)}</span>
        </div>
        <div className="flex justify-between text-base pt-2"
          style={{ borderTop: '1px solid var(--border)' }}>
          <span className="font-medium">{copy.grandTotal}</span>
          <span className="font-bold" style={{ color: 'var(--brand)' }}>
            {money(perStudent * recipientCount, data.currency)}
          </span>
        </div>

        {error ? (
          <p className="text-[13px] rounded-xl p-2.5"
            style={{ background: 'var(--danger-soft)', color: 'var(--danger)' }}>
            {error}
          </p>
        ) : null}

        <button type="submit" className="btn btn-primary w-full !py-3" disabled={!valid || busy}>
          {busy ? <><Loader2 size={16} className="animate-spin" /> {copy.working}</>
                : <>{copy.submit}</>}
        </button>
      </section>
    </form>
  );
}
