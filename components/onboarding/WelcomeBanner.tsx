'use client';

// First-login greeting. Tells a new person what SchoolID is for *them* and
// the two or three things worth doing first. Dismissed per person, per device.
import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import type { UserRole } from '@/lib/types';
import { Sparkles, X, ArrowRight } from 'lucide-react';

// Each role's greeting line + step labels live in messages/*.json under
// `dashboard.welcomeBanner.greetings.<role>`; only the hrefs (not translatable)
// stay here, zipped with the translated step labels by index.
const STEP_HREFS: Record<UserRole, string[]> = {
  student: ['/dashboard/id', '/dashboard/ai'],
  parent: ['/dashboard/messages', '/dashboard/announcements'],
  teacher: ['/dashboard/attendance', '/dashboard/ai'],
  principal: ['/dashboard/announcements', '/dashboard/ai'],
  school_admin: ['/dashboard/setup', '/dashboard/students'],
  finance: ['/dashboard/announcements'],
  librarian: ['/dashboard/id'],
  transport: ['/dashboard/id'],
  security: ['/dashboard'],
  counselor: ['/dashboard/ai'],
  registrar: ['/dashboard/students', '/dashboard/setup'],
  super_admin: ['/dashboard/id'],
};

export default function WelcomeBanner({
  profileId, role, firstName, schoolName, schoolidNumber,
}: {
  profileId: string; role: UserRole; firstName: string;
  schoolName: string; schoolidNumber: string;
}) {
  const t = useTranslations('dashboard.welcomeBanner');
  const tRoles = useTranslations('dashboard.roles');
  const [show, setShow] = useState(false);
  const key = `schoolid-welcome-${profileId}`;

  useEffect(() => {
    try { setShow(localStorage.getItem(key) !== 'seen'); }
    catch { setShow(true); }
  }, [key]);

  function dismiss() {
    try { localStorage.setItem(key, 'seen'); } catch { /* private mode */ }
    setShow(false);
  }

  if (!show) return null;
  const effectiveRole = role in STEP_HREFS ? role : 'student';
  const line = t(`greetings.${effectiveRole}.line`);
  const stepLabels = t.raw(`greetings.${effectiveRole}.steps`) as string[];
  const hrefs = STEP_HREFS[effectiveRole];
  const steps = stepLabels.map((label, i) => ({ label, href: hrefs[i] }));

  return (
    <section className="card p-5 md:p-6 relative overflow-hidden rise"
      style={{ background: 'var(--brand)', border: 'none' }}>
      <button onClick={dismiss} aria-label={t('dismiss')}
        className="absolute top-3 right-3 p-2 rounded-full"
        style={{ background: 'rgba(255,255,255,0.15)', color: '#fff' }}>
        <X size={15} />
      </button>

      <p className="badge mb-3 w-fit" style={{ background: 'rgba(255,255,255,0.18)', color: '#fff' }}>
        <Sparkles size={12} /> {t('welcomeToSchoolId')}
      </p>

      <h2 className="text-xl md:text-2xl font-bold text-white">
        {t('welcome', { firstName })} 👋
      </h2>
      <p className="text-white/85 text-sm mt-1.5 max-w-2xl leading-relaxed">
        {t.rich('signedInAs', {
          schoolName: () => <strong className="text-white">{schoolName}</strong>,
          roleLabel: () => <strong className="text-white">{tRoles(role)}</strong>,
        })} {line}
      </p>

      <p className="text-white/70 text-[13px] mt-3">
        {t.rich('yourSchoolId', {
          schoolidNumber: () => <span className="font-mono text-white">{schoolidNumber}</span>,
        })}
      </p>

      <div className="flex flex-wrap gap-2 mt-5">
        {steps.map(s => (
          <Link key={s.href} href={s.href}
            className="btn !bg-white !text-[#3730a3] !py-2 !px-4 !text-[13px] font-bold">
            {s.label} <ArrowRight size={14} />
          </Link>
        ))}
        <button onClick={dismiss} className="btn !py-2 !px-4 !text-[13px]"
          style={{ background: 'rgba(255,255,255,0.15)', color: '#fff', borderColor: 'transparent' }}>
          {t('gotIt')}
        </button>
      </div>
    </section>
  );
}
