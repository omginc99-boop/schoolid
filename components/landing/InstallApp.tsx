'use client';

// "Install the app" for the landing page.
//
// Chrome, Edge and Android fire beforeinstallprompt once a service worker is
// in place -- but they fire it during page load, long before React hydrates.
// The event cannot be replayed, so an inline script in the root layout catches
// it and parks it on window.__schoolidInstall; this component reads it from
// there and also listens for a later arrival.
//
// Safari and iOS never fire it at all, so those visitors get the real
// Share -> Add to Home Screen instructions instead of a button that would do
// nothing.
import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Download, Share, Check, Plus } from 'lucide-react';

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

declare global {
  interface Window {
    __schoolidInstall?: { event: InstallPromptEvent | null };
  }
}

type Mode = 'checking' | 'installable' | 'ios' | 'installed' | 'unsupported';

export default function InstallApp() {
  const t = useTranslations('landing.installApp');
  const [mode, setMode] = useState<Mode>('checking');

  useEffect(() => {
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches
      || (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    if (standalone) { setMode('installed'); return; }

    // iOS supports Add to Home Screen but never fires the event, so it has to
    // be detected and talked through by hand.
    const ua = window.navigator.userAgent;
    const isIOS = /iPad|iPhone|iPod/.test(ua)
      || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (isIOS) { setMode('ios'); return; }

    // The head script may already hold it from before hydration.
    if (window.__schoolidInstall?.event) { setMode('installable'); return; }

    const onReady = () => setMode('installable');
    const onInstalled = () => setMode('installed');
    window.addEventListener('schoolid:installable', onReady);
    window.addEventListener('schoolid:installed', onInstalled);

    // Give the browser a moment before concluding it will never offer it.
    // Firefox never does, and neither does Chrome on a profile where SchoolID
    // is already installed.
    const t = setTimeout(() => setMode(m => (m === 'checking' ? 'unsupported' : m)), 3000);

    return () => {
      clearTimeout(t);
      window.removeEventListener('schoolid:installable', onReady);
      window.removeEventListener('schoolid:installed', onInstalled);
    };
  }, []);

  async function install() {
    const evt = window.__schoolidInstall?.event;
    if (!evt) return;
    await evt.prompt();
    const { outcome } = await evt.userChoice;
    if (window.__schoolidInstall) window.__schoolidInstall.event = null;
    setMode(outcome === 'accepted' ? 'installed' : 'unsupported');
  }

  if (mode === 'checking') {
    return <div className="h-[46px]" aria-hidden />;
  }

  if (mode === 'installed') {
    return (
      <p className="text-[13.5px] flex items-center gap-2 text-white/60">
        <Check size={15} className="lp-accent" />
        {t('installed')}
      </p>
    );
  }

  if (mode === 'ios') {
    return (
      <p className="text-[13.5px] leading-relaxed text-white/60 max-w-sm">
        <span className="inline-flex items-center gap-1.5 font-semibold text-white">
          <Share size={14} /> {t('addToHomeScreen')}
        </span>
        <br />
        {t('iosInstructionsPrefix')} <strong className="text-white/85">{t('addToHomeScreen')}</strong>{' '}
        {t('iosInstructionsSuffix')}
      </p>
    );
  }

  if (mode === 'unsupported') {
    return (
      <p className="text-[13.5px] leading-relaxed text-white/60 max-w-sm">
        {t('unsupportedPrefix')}{' '}
        <strong className="text-white/85">Chrome</strong> {t('unsupportedOr')}{' '}
        <strong className="text-white/85">Edge</strong> {t('unsupportedAnd')} <strong className="text-white/85">Install</strong>{' '}
        {t('unsupportedSuffix')}
      </p>
    );
  }

  return (
    <button type="button" onClick={install} className="lp-btn lp-btn-ghost">
      <Download size={17} /> {t('install')}
      <Plus size={13} className="opacity-60" />
    </button>
  );
}
