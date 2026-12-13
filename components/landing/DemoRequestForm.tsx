'use client';

// "Book a free demonstration" — posts to /api/demo-request, which stores the
// enquiry in Postgres and emails the team. Real pipeline, not a mailto.
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Loader2, Check, AlertCircle, CalendarCheck } from 'lucide-react';

export default function DemoRequestForm() {
  const t = useTranslations('landing.demoRequestForm');
  const ROLES = t.raw('roles') as string[];
  const SIZES = t.raw('sizes') as string[];
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const fd = new FormData(e.currentTarget);
    try {
      const res = await fetch('/api/demo-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          schoolName: fd.get('schoolName'),
          contactName: fd.get('contactName'),
          email: fd.get('email'),
          phone: fd.get('phone'),
          role: fd.get('role'),
          country: fd.get('country'),
          studentCount: fd.get('studentCount'),
          message: fd.get('message'),
          website: fd.get('website'), // honeypot
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? t('genericError'));
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('genericError'));
    }
    setBusy(false);
  }

  if (sent) {
    return (
      <div className="lp-card p-8 text-center" role="status">
        <span
          className="inline-flex items-center justify-center w-14 h-14 rounded-full mb-4"
          style={{ background: '#E6F6F0', color: '#0E9F6E' }}
        >
          <Check size={26} />
        </span>
        <h3 className="text-xl font-extrabold" style={{ color: 'var(--lp-ink)' }}>
          {t('doneTitle')}
        </h3>
        <p className="mt-2 text-[15px] leading-relaxed" style={{ color: 'var(--lp-muted)' }}>
          {t.rich('doneBody', {
            email: () => (
              <a href="mailto:info@agoditechnologies.com" className="font-semibold underline">
                info@agoditechnologies.com
              </a>
            ),
          })}
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="lp-card p-6 md:p-8">
      <h3 className="text-xl font-extrabold" style={{ color: 'var(--lp-ink)' }}>
        {t('title')}
      </h3>
      <p className="mt-1.5 text-[14px]" style={{ color: 'var(--lp-muted)' }}>
        {t('lede')}
      </p>

      {/* Honeypot — hidden from people, catches bots. */}
      <div aria-hidden className="absolute opacity-0 pointer-events-none h-0 overflow-hidden">
        <label htmlFor="website">Leave this empty</label>
        <input id="website" name="website" tabIndex={-1} autoComplete="off" />
      </div>

      <div className="grid sm:grid-cols-2 gap-4 mt-6">
        <Field id="schoolName" label={t('schoolName')} required placeholder={t('schoolNamePlaceholder')} />
        <Field id="contactName" label={t('yourName')} required placeholder={t('yourNamePlaceholder')} />
        <Field id="email" label={t('email')} type="email" required placeholder="you@school.edu" />
        <Field id="phone" label={t('phone')} placeholder="+234…" />
        <Select id="role" label={t('yourRole')} options={ROLES} placeholder={t('select')} />
        <Select id="studentCount" label={t('studentCount')} options={SIZES} placeholder={t('select')} />
        <Field id="country" label={t('country')} placeholder={t('countryPlaceholder')} className="sm:col-span-2" />
        <div className="sm:col-span-2">
          <label htmlFor="message" className="block text-[13px] font-semibold mb-1.5" style={{ color: 'var(--lp-ink)' }}>
            {t('messageLabel')} <span style={{ color: 'var(--lp-muted)' }}>{t('optional')}</span>
          </label>
          <textarea
            id="message" name="message" rows={3} maxLength={2000}
            placeholder={t('messagePlaceholder')}
            className="w-full rounded-xl px-3.5 py-2.5 text-[14px] outline-none"
            style={{ border: '1px solid rgba(26,11,46,.16)', background: '#fff' }}
          />
        </div>
      </div>

      {error ? (
        <p
          className="mt-4 text-[13.5px] rounded-xl p-3 flex gap-2 items-start"
          style={{ background: '#FDECEC', color: '#B91C1C' }}
          role="alert"
        >
          <AlertCircle size={16} className="shrink-0 mt-0.5" /> {error}
        </p>
      ) : null}

      <button type="submit" disabled={busy} className="lp-btn lp-btn-primary w-full mt-5">
        {busy ? <Loader2 size={17} className="animate-spin" /> : <CalendarCheck size={17} />}
        {busy ? t('sending') : t('submit')}
      </button>
      <p className="mt-3 text-[12px] text-center" style={{ color: 'var(--lp-muted)' }}>
        {t('privacyNote')}
      </p>
    </form>
  );
}

function Field({
  id, label, type = 'text', required = false, placeholder, className = '',
}: {
  id: string; label: string; type?: string; required?: boolean;
  placeholder?: string; className?: string;
}) {
  return (
    <div className={className}>
      <label htmlFor={id} className="block text-[13px] font-semibold mb-1.5" style={{ color: 'var(--lp-ink)' }}>
        {label}{required ? <span style={{ color: 'var(--lp-orange-600)' }}> *</span> : null}
      </label>
      <input
        id={id} name={id} type={type} required={required} placeholder={placeholder}
        className="w-full rounded-xl px-3.5 py-2.5 text-[14px] outline-none"
        style={{ border: '1px solid rgba(26,11,46,.16)', background: '#fff' }}
      />
    </div>
  );
}

function Select({ id, label, options, placeholder }: { id: string; label: string; options: string[]; placeholder: string }) {
  return (
    <div>
      <label htmlFor={id} className="block text-[13px] font-semibold mb-1.5" style={{ color: 'var(--lp-ink)' }}>
        {label}
      </label>
      <select
        id={id} name={id} defaultValue=""
        className="w-full rounded-xl px-3.5 py-2.5 text-[14px] outline-none"
        style={{ border: '1px solid rgba(26,11,46,.16)', background: '#fff' }}
      >
        <option value="">{placeholder}</option>
        {options.map(o => <option key={o} value={o}>{o}</option>)}
      </select>
    </div>
  );
}
