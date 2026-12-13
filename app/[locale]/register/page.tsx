'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Link, useRouter } from '@/i18n/navigation';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import Logo from '@/components/ui/Logo';
import ThemeToggle from '@/components/ui/ThemeToggle';
import type { SchoolType } from '@/lib/types';
import { CURRENCIES_BY_REGION, currencyForCountry } from '@/lib/currencies';
import { AlertCircle, Building2, Loader2 } from 'lucide-react';

const SCHOOL_TYPE_VALUES: SchoolType[] = [
  'nursery', 'primary', 'secondary', 'college', 'university',
  'nursing_school', 'law_school', 'technical_college', 'vocational', 'corporate_academy',
];

function slugify(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
}

export default function RegisterSchoolPage() {
  const t = useTranslations('auth.register');
  const router = useRouter();
  const configured = isSupabaseConfigured();

  const [checking, setChecking] = useState(true);
  const [signedIn, setSignedIn] = useState(false);
  const [signedInEmail, setSignedInEmail] = useState<string | null>(null);

  // account fields (shown when not signed in)
  const [adminName, setAdminName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  // school fields
  const [schoolName, setSchoolName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [type, setType] = useState<SchoolType>('secondary');
  const [country, setCountry] = useState('Nigeria');
  const [city, setCity] = useState('');
  const [currency, setCurrency] = useState('NGN');
  const [currencyTouched, setCurrencyTouched] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!configured) { setChecking(false); return; }
    const supabase = createClient();
    supabase.auth.getUser().then(({ data }) => {
      setSignedIn(Boolean(data.user));
      setSignedInEmail(data.user?.email ?? null);
      setChecking(false);
    });
  }, [configured]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!configured) return;
    setBusy(true);
    setError(null);
    const supabase = createClient();

    try {
      if (!signedIn) {
        const { data, error: signUpError } = await supabase.auth.signUp({ email, password });
        if (signUpError) throw new Error(signUpError.message);
        if (!data.session) {
          setError(t('emailConfirmRequired'));
          setBusy(false);
          return;
        }
      }

      const { data: schoolId, error: rpcError } = await supabase.rpc('register_school', {
        p_name: schoolName,
        p_slug: slug || slugify(schoolName),
        p_type: type,
        p_admin_name: adminName || t('defaultAdminName'),
        p_country: country,
        p_city: city,
        p_currency: currency,
      });
      if (rpcError) throw new Error(rpcError.message);
      if (!schoolId) throw new Error(t('rpcFailed'));

      // Fire-and-forget: a welcome-email hiccup must never block onboarding.
      fetch('/api/welcome-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ schoolId }),
      }).catch(() => {});

      router.push('/dashboard');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('genericError'));
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col">
      <header className="flex items-center justify-between px-5 h-16 max-w-6xl mx-auto w-full">
        <Logo />
        <ThemeToggle />
      </header>
      <main className="flex-1 flex items-center justify-center px-5 pb-16">
        <div className="w-full max-w-lg">
          <div className="card p-8">
            <div className="p-2.5 rounded-xl w-fit mb-4" style={{ background: 'var(--brand-soft)', color: 'var(--brand)' }}>
              <Building2 size={22} />
            </div>
            <h1 className="text-2xl font-bold tracking-tight">{t('title')}</h1>
            <p className="text-sm mt-1.5" style={{ color: 'var(--muted)' }}>
              {t('lede')}
            </p>

            {!configured ? (
              <p className="mt-4 text-sm rounded-xl p-3 flex items-start gap-2" style={{ background: 'var(--warning-soft)', color: 'var(--warning)' }}>
                <AlertCircle size={15} className="mt-0.5 shrink-0" />
                {t('notConfigured')}
              </p>
            ) : null}
            {error ? (
              <p className="mt-4 text-sm rounded-xl p-3 flex items-start gap-2" style={{ background: 'var(--danger-soft)', color: 'var(--danger)' }}>
                <AlertCircle size={15} className="mt-0.5 shrink-0" /> {error}
              </p>
            ) : null}

            <form onSubmit={submit} className="mt-6 space-y-4">
              {!checking ? (
                <fieldset className="space-y-4 pb-4" style={{ borderBottom: '1px solid var(--border)' }}>
                  <legend className="text-xs font-semibold uppercase tracking-wide pb-2" style={{ color: 'var(--muted)' }}>
                    {t('adminAccountLegend')}
                  </legend>
                  {signedIn ? (
                    <p className="text-[13px] rounded-xl p-3" style={{ background: 'var(--brand-soft)', color: 'var(--brand)' }}>
                      {t('alreadySignedIn', { email: signedInEmail ? t('asEmail', { email: signedInEmail }) : '' })}
                    </p>
                  ) : null}
                  {/* Always asked: the name is stored on the admin's SchoolID profile,
                      even when the auth account already exists. */}
                  <div>
                    <label htmlFor="adminName" className="text-sm font-medium">{t('fullName')}</label>
                    <input id="adminName" required className="input mt-1.5" placeholder={t('fullNamePlaceholder')}
                      value={adminName} onChange={e => setAdminName(e.target.value)} disabled={busy} />
                  </div>
                  {!signedIn ? (
                    <div className="grid sm:grid-cols-2 gap-4">
                      <div>
                        <label htmlFor="email" className="text-sm font-medium">{t('email')}</label>
                        <input id="email" type="email" required className="input mt-1.5" placeholder="you@school.edu"
                          value={email} onChange={e => setEmail(e.target.value)} disabled={busy} />
                      </div>
                      <div>
                        <label htmlFor="password" className="text-sm font-medium">{t('password')}</label>
                        <input id="password" type="password" required minLength={8} className="input mt-1.5" placeholder={t('passwordPlaceholder')}
                          value={password} onChange={e => setPassword(e.target.value)} disabled={busy} />
                      </div>
                    </div>
                  ) : null}
                </fieldset>
              ) : null}

              <div>
                <label htmlFor="schoolName" className="text-sm font-medium">{t('schoolName')}</label>
                <input id="schoolName" required className="input mt-1.5" placeholder={t('schoolNamePlaceholder')}
                  value={schoolName}
                  onChange={e => {
                    setSchoolName(e.target.value);
                    if (!slugTouched) setSlug(slugify(e.target.value));
                  }}
                  disabled={busy} />
              </div>
              <div>
                <label htmlFor="slug" className="text-sm font-medium">{t('schoolUrlName')}</label>
                <input id="slug" required pattern="[a-z0-9-]{2,40}" className="input mt-1.5 font-mono" placeholder="sunrise-college"
                  value={slug}
                  onChange={e => { setSlugTouched(true); setSlug(slugify(e.target.value)); }}
                  disabled={busy} />
                <p className="text-xs mt-1" style={{ color: 'var(--muted)' }}>{t('schoolUrlHint')}</p>
              </div>
              <div className="grid sm:grid-cols-3 gap-4">
                <div className="sm:col-span-1">
                  <label htmlFor="type" className="text-sm font-medium">{t('type')}</label>
                  <select id="type" className="input mt-1.5" value={type}
                    onChange={e => setType(e.target.value as SchoolType)} disabled={busy}>
                    {SCHOOL_TYPE_VALUES.map(v => <option key={v} value={v}>{t(`schoolTypes.${v}`)}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="country" className="text-sm font-medium">{t('country')}</label>
                  <input id="country" required className="input mt-1.5" value={country}
                    onChange={e => {
                      setCountry(e.target.value);
                      if (!currencyTouched) setCurrency(currencyForCountry(e.target.value));
                    }}
                    disabled={busy} />
                </div>
                <div>
                  <label htmlFor="city" className="text-sm font-medium">{t('city')}</label>
                  <input id="city" className="input mt-1.5" placeholder={t('cityPlaceholder')} value={city}
                    onChange={e => setCity(e.target.value)} disabled={busy} />
                </div>
              </div>
              <div>
                <label htmlFor="currency" className="text-sm font-medium">{t('billingCurrency')}</label>
                <select id="currency" className="input mt-1.5" value={currency}
                  onChange={e => { setCurrencyTouched(true); setCurrency(e.target.value); }}
                  disabled={busy}>
                  {CURRENCIES_BY_REGION.map(group => (
                    <optgroup key={group.region} label={group.region}>
                      {group.currencies.map(c => (
                        <option key={c.code} value={c.code}>{c.code} — {c.name} ({c.symbol})</option>
                      ))}
                    </optgroup>
                  ))}
                </select>
                <p className="text-xs mt-1" style={{ color: 'var(--muted)' }}>
                  {t('currencyHint')}
                </p>
              </div>

              <button type="submit" className="btn btn-primary w-full !py-3" disabled={!configured || busy || checking}>
                {busy ? <Loader2 size={16} className="animate-spin" /> : <Building2 size={16} />}
                {t('submit')}
              </button>
            </form>
          </div>

          <p className="text-sm text-center mt-5" style={{ color: 'var(--muted)' }}>
            {t('alreadyOnSchoolId')}{' '}
            <Link href="/login" className="font-semibold" style={{ color: 'var(--brand)' }}>{t('signIn')}</Link>
          </p>
        </div>
      </main>
    </div>
  );
}
