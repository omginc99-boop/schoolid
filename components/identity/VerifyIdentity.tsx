'use client';

// Document verification flow, powered by IDVero (Agodi identity infrastructure).
// Captures a selfie + ID document, downscales them client-side, and submits
// to /api/idvero/verify. Status can be re-checked until the result lands.
import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import {
  BadgeCheck, Camera, FileImage, Loader2, RefreshCw, ShieldCheck, ShieldAlert,
} from 'lucide-react';

const DOC_TYPE_VALUES = ['national_id', 'passport', 'drivers_licence', 'identity'] as const;

const COUNTRY_CODES = [
  'NG', 'ZA', 'GH', 'KE', 'EG', 'ET', 'TZ', 'UG', 'RW', 'SN', 'CI', 'CM',
  'ZM', 'ZW', 'BW', 'NA', 'MA', 'DZ', 'TN', 'US', 'GB',
] as const;

async function downscale(file: File, maxDim = 1280): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = reject;
      i.src = url;
    });
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.width * scale);
    canvas.height = Math.round(img.height * scale);
    canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.85);
  } finally {
    URL.revokeObjectURL(url);
  }
}

type Phase = 'idle' | 'submitting' | 'pending' | 'manual_review' | 'verified' | 'rejected';

export default function VerifyIdentity({
  hasPending, defaultCountry,
}: { hasPending: boolean; defaultCountry: string }) {
  const t = useTranslations('dashboard.verifyIdentity');
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>(hasPending ? 'pending' : 'idle');
  const [docType, setDocType] = useState('national_id');
  const [country, setCountry] = useState(defaultCountry);
  const [selfie, setSelfie] = useState<File | null>(null);
  const [doc, setDoc] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const selfieRef = useRef<HTMLInputElement>(null);
  const docRef = useRef<HTMLInputElement>(null);

  async function submit() {
    if (!selfie || !doc) return;
    setPhase('submitting');
    setError(null);
    try {
      const [selfieB64, docB64] = await Promise.all([downscale(selfie), downscale(doc)]);
      const res = await fetch('/api/idvero/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: docType, country, selfie_b64: selfieB64, document_b64: docB64 }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? t('verificationFailed'));
      setPhase(data.status === 'verified' ? 'verified' : data.status === 'rejected' ? 'rejected' : 'pending');
      if (data.status === 'verified') router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('somethingWentWrong'));
      setPhase('idle');
    }
  }

  async function checkStatus() {
    setChecking(true);
    setError(null);
    try {
      const res = await fetch('/api/idvero/status');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? t('couldNotCheckStatus'));
      setPhase(data.status === 'verified' ? 'verified'
        : data.status === 'rejected' ? 'rejected'
        : data.status === 'manual_review' ? 'manual_review' : 'pending');
      if (data.status === 'verified') router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('somethingWentWrong'));
    } finally {
      setChecking(false);
    }
  }

  if (phase === 'verified') {
    return (
      <div className="p-4 rounded-xl flex items-center gap-3" style={{ background: 'var(--success-soft)' }}>
        <BadgeCheck size={20} style={{ color: 'var(--success)' }} />
        <p className="text-sm font-semibold" style={{ color: 'var(--success)' }}>
          {t('verifiedBanner')}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {phase === 'pending' || phase === 'manual_review' ? (
        <div className="p-4 rounded-xl" style={{ background: 'var(--brand-soft)' }}>
          <p className="text-sm font-semibold flex items-center gap-2" style={{ color: 'var(--brand)' }}>
            <ShieldCheck size={16} />
            {phase === 'manual_review' ? t('manualReview') : t('inProgress')}
          </p>
          <button onClick={checkStatus} disabled={checking} className="btn btn-outline mt-3 !py-2 !text-[13px]">
            {checking ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />}
            {t('checkStatus')}
          </button>
        </div>
      ) : (
        <>
          {phase === 'rejected' ? (
            <div className="p-3.5 rounded-xl flex items-start gap-2 text-sm" style={{ background: 'var(--danger-soft)', color: 'var(--danger)' }}>
              <ShieldAlert size={16} className="mt-0.5 shrink-0" />
              {t('rejectedNotice')}
            </div>
          ) : null}
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="vDocType" className="text-sm font-medium">{t('documentTypeLabel')}</label>
              <select id="vDocType" className="input mt-1.5" value={docType} onChange={e => setDocType(e.target.value)}>
                {DOC_TYPE_VALUES.map(v => <option key={v} value={v}>{t(`docTypes.${v}`)}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="vCountry" className="text-sm font-medium">{t('issuingCountryLabel')}</label>
              <select id="vCountry" className="input mt-1.5" value={country} onChange={e => setCountry(e.target.value)}>
                {COUNTRY_CODES.map(code => <option key={code} value={code}>{t(`countries.${code}`)}</option>)}
              </select>
            </div>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <button type="button" onClick={() => selfieRef.current?.click()}
              className="btn btn-outline !py-3 w-full">
              <Camera size={16} /> {selfie ? t('selfieAdded') : t('takeSelfie')}
            </button>
            <button type="button" onClick={() => docRef.current?.click()}
              className="btn btn-outline !py-3 w-full">
              <FileImage size={16} /> {doc ? t('documentAdded') : t('photoOfDocument')}
            </button>
            <input ref={selfieRef} type="file" accept="image/*" capture="user" className="hidden"
              onChange={e => setSelfie(e.target.files?.[0] ?? null)} />
            <input ref={docRef} type="file" accept="image/*" capture="environment" className="hidden"
              onChange={e => setDoc(e.target.files?.[0] ?? null)} />
          </div>
          <button onClick={submit} disabled={!selfie || !doc || phase === 'submitting'}
            className="btn btn-primary w-full !py-3">
            {phase === 'submitting' ? <Loader2 size={16} className="animate-spin" /> : <ShieldCheck size={16} />}
            {t('verifyMyIdentity')}
          </button>
          <p className="text-[11px] text-center" style={{ color: 'var(--muted)' }}>
            {t('disclaimer')}
          </p>
        </>
      )}
      {error ? (
        <p className="text-[13px] rounded-xl p-3" style={{ background: 'var(--danger-soft)', color: 'var(--danger)' }}>{error}</p>
      ) : null}
    </div>
  );
}
