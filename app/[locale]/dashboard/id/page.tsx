import type { ReactNode } from 'react';
import { getTranslations } from 'next-intl/server';
import { requireSession } from '@/lib/auth';
import IdCard from '@/components/identity/IdCard';
import VerifyIdentity from '@/components/identity/VerifyIdentity';
import { PanelCard } from '@/components/ui/primitives';
import { Fingerprint, QrCode, ArrowRightLeft, Lock } from 'lucide-react';

const COUNTRY_CODES: Record<string, string> = {
  nigeria: 'NG', 'south africa': 'ZA', ghana: 'GH', kenya: 'KE', egypt: 'EG',
  ethiopia: 'ET', tanzania: 'TZ', uganda: 'UG', rwanda: 'RW', senegal: 'SN',
  cameroon: 'CM', zambia: 'ZM', zimbabwe: 'ZW', botswana: 'BW', namibia: 'NA',
  morocco: 'MA', algeria: 'DZ', tunisia: 'TN',
};

export const metadata = { title: 'My SchoolID' };

export default async function IdPage() {
  const t = await getTranslations('dashboard.idPage');
  const tRoles = await getTranslations('dashboard.roles');
  const ctx = await requireSession();
  const { profile, school } = ctx;

  const bold = (chunks: ReactNode) => <span className="font-semibold" style={{ color: 'var(--text)' }}>{chunks}</span>;

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{t('title')}</h1>
        <p className="text-sm mt-1" style={{ color: 'var(--muted)' }}>
          {t('subtitle')}
        </p>
      </div>

      <IdCard
        schoolName={school?.name ?? 'SchoolID Platform'}
        schoolMotto={school?.motto}
        primaryColor={school?.primary_color ?? '#4f46e5'}
        personName={profile.people?.full_name ?? t('fallbackUserName')}
        roleLabel={tRoles(profile.role)}
        title={profile.title}
        schoolidNumber={profile.schoolid_number ?? '—'}
        qrToken={profile.qr_token ?? ''}
        verificationStatus={profile.verification_status}
        photoUrl={profile.people?.photo_url}
      />

      {profile.verification_status !== 'document_verified' ? (
        <PanelCard title={t('upgradeToFullVerification')}>
          <p className="text-sm mb-4" style={{ color: 'var(--muted)' }}>
            {t('verifyDocumentBlurb')}
          </p>
          <VerifyIdentity
            hasPending={Boolean(profile.idvero_ref)}
            defaultCountry={COUNTRY_CODES[(school?.country ?? '').trim().toLowerCase()] ?? 'NG'}
          />
        </PanelCard>
      ) : null}

      <PanelCard title={t('howItWorks')}>
        <ul className="space-y-4">
          <li className="flex gap-3">
            <QrCode size={18} className="mt-0.5 shrink-0" style={{ color: 'var(--brand)' }} />
            <p className="text-sm leading-relaxed" style={{ color: 'var(--muted)' }}>
              {t.rich('point1', { bold })}
            </p>
          </li>
          <li className="flex gap-3">
            <Fingerprint size={18} className="mt-0.5 shrink-0" style={{ color: 'var(--brand)' }} />
            <p className="text-sm leading-relaxed" style={{ color: 'var(--muted)' }}>
              {t.rich('point2', { bold, schoolidNumber: profile.schoolid_number ?? '—' })}
            </p>
          </li>
          <li className="flex gap-3">
            <ArrowRightLeft size={18} className="mt-0.5 shrink-0" style={{ color: 'var(--gold)' }} />
            <p className="text-sm leading-relaxed" style={{ color: 'var(--muted)' }}>
              {t.rich('point3', { bold })}
            </p>
          </li>
          <li className="flex gap-3">
            <Lock size={18} className="mt-0.5 shrink-0" style={{ color: 'var(--success)' }} />
            <p className="text-sm leading-relaxed" style={{ color: 'var(--muted)' }}>
              {t.rich('point4', { bold })}
            </p>
          </li>
        </ul>
      </PanelCard>
    </div>
  );
}
