'use client';

// "Book a free demonstration" — posts to /api/demo-request, which stores the
// enquiry in Postgres and emails the team. Real pipeline, not a mailto.
import { useState } from 'react';
import { Loader2, Check, AlertCircle, CalendarCheck } from 'lucide-react';

const ROLES = [
  'Proprietor / Owner', 'Principal / Head', 'Administrator',
  'ICT / Technology lead', 'Bursar / Finance', 'Teacher', 'Other',
];
const SIZES = ['Under 100', '100–300', '300–600', '600–1,000', 'Over 1,000'];

export default function DemoRequestForm() {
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
      if (!res.ok) throw new Error(data.error ?? 'Something went wrong. Please try again.');
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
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
          Request received
        </h3>
        <p className="mt-2 text-[15px] leading-relaxed" style={{ color: 'var(--lp-muted)' }}>
          Thank you. Our team will contact you to arrange your demonstration.
          If it&apos;s urgent, email{' '}
          <a href="mailto:info@agoditechnologies.com" className="font-semibold underline">
            info@agoditechnologies.com
          </a>.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="lp-card p-6 md:p-8">
      <h3 className="text-xl font-extrabold" style={{ color: 'var(--lp-ink)' }}>
        Book a free demonstration
      </h3>
      <p className="mt-1.5 text-[14px]" style={{ color: 'var(--lp-muted)' }}>
        A walkthrough of SchoolID with your school in mind. No cost, no obligation.
      </p>

      {/* Honeypot — hidden from people, catches bots. */}
      <div aria-hidden className="absolute opacity-0 pointer-events-none h-0 overflow-hidden">
        <label htmlFor="website">Leave this empty</label>
        <input id="website" name="website" tabIndex={-1} autoComplete="off" />
      </div>

      <div className="grid sm:grid-cols-2 gap-4 mt-6">
        <Field id="schoolName" label="School name" required placeholder="e.g. Sunrise International College" />
        <Field id="contactName" label="Your name" required placeholder="e.g. Adaeze Nwosu" />
        <Field id="email" label="Email" type="email" required placeholder="you@school.edu" />
        <Field id="phone" label="Phone / WhatsApp" placeholder="+234…" />
        <Select id="role" label="Your role" options={ROLES} />
        <Select id="studentCount" label="Number of students" options={SIZES} />
        <Field id="country" label="Country" placeholder="e.g. Nigeria" className="sm:col-span-2" />
        <div className="sm:col-span-2">
          <label htmlFor="message" className="block text-[13px] font-semibold mb-1.5" style={{ color: 'var(--lp-ink)' }}>
            Anything we should know? <span style={{ color: 'var(--lp-muted)' }}>(optional)</span>
          </label>
          <textarea
            id="message" name="message" rows={3} maxLength={2000}
            placeholder="What would you most like to see?"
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
        {busy ? 'Sending…' : 'Request my demonstration'}
      </button>
      <p className="mt-3 text-[12px] text-center" style={{ color: 'var(--lp-muted)' }}>
        We use your details only to contact you about SchoolID.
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

function Select({ id, label, options }: { id: string; label: string; options: string[] }) {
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
        <option value="">Select…</option>
        {options.map(o => <option key={o} value={o}>{o}</option>)}
      </select>
    </div>
  );
}
