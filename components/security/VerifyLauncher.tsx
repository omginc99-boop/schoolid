'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { useRouter } from '@/i18n/navigation';
import { QrCode, ScanLine } from 'lucide-react';

/**
 * Gate verification launcher. Camera QR scanners on phones open the encoded
 * /verify/<token> URL directly; this input is the manual fallback when an
 * officer types the code printed under the QR.
 */
export default function VerifyLauncher() {
  const t = useTranslations('dashboard.security.verifyLauncher');
  const [token, setToken] = useState('');
  const router = useRouter();

  return (
    <form
      onSubmit={e => {
        e.preventDefault();
        const tok = token.trim().split('/').pop();
        if (tok) router.push(`/verify/${encodeURIComponent(tok)}`);
      }}
      className="space-y-3"
    >
      <div className="p-4 rounded-xl flex items-center gap-3" style={{ background: 'var(--brand-soft)' }}>
        <ScanLine size={22} style={{ color: 'var(--brand)' }} />
        <p className="text-[13px]" style={{ color: 'var(--muted)' }}>
          {t('instructions')}
        </p>
      </div>
      <div className="flex gap-2">
        <input
          className="input font-mono"
          placeholder={t('placeholder')}
          value={token}
          onChange={e => setToken(e.target.value)}
          aria-label={t('inputLabel')}
        />
        <button type="submit" className="btn btn-primary shrink-0" disabled={!token.trim()}>
          <QrCode size={15} /> {t('verify')}
        </button>
      </div>
    </form>
  );
}
