'use client';

// "Install the app" for the landing page.
//
// Chrome, Edge and Android fire beforeinstallprompt once the service worker
// is in place; we hold the event and fire it when the button is clicked.
// Safari and iOS never fire it, so those visitors get the real Share → Add to
// Home Screen instructions instead of a button that would do nothing.
import { useEffect, useState } from 'react';
import { Download, Share, Check, Plus } from 'lucide-react';

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

type Mode = 'checking' | 'installable' | 'ios' | 'installed' | 'unsupported';

export default function InstallApp({ tone = 'dark' }: { tone?: 'dark' | 'light' }) {
  const [mode, setMode] = useState<Mode>('checking');
  const [deferred, setDeferred] = useState<InstallPromptEvent | null>(null);

  useEffect(() => {
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches
      || (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    if (standalone) { setMode('installed'); return; }

    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as InstallPromptEvent);
      setMode('installable');
    };
    const onInstalled = () => { setMode('installed'); setDeferred(null); };

    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);

    // iOS Safari supports Add to Home Screen but never fires the event, so it
    // has to be detected and talked through by hand.
    const ua = window.navigator.userAgent;
    const isIOS = /iPad|iPhone|iPod/.test(ua)
      || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (isIOS) setMode('ios');
    else {
      // Give the browser a moment to fire the event before concluding it will
      // not. Firefox, and Chrome on an already-installed profile, never do.
      const t = setTimeout(() => setMode(m => (m === 'checking' ? 'unsupported' : m)), 2500);
      return () => {
        clearTimeout(t);
        window.removeEventListener('beforeinstallprompt', onPrompt);
        window.removeEventListener('appinstalled', onInstalled);
      };
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  async function install() {
    if (!deferred) return;
    await deferred.prompt();
    const { outcome } = await deferred.userChoice;
    if (outcome === 'accepted') setMode('installed');
    setDeferred(null);
  }

  const muted = tone === 'dark' ? 'text-white/60' : 'text-white/60';

  if (mode === 'checking') {
    return <div className="h-[46px]" aria-hidden />;
  }

  if (mode === 'installed') {
    return (
      <p className={`text-[13.5px] flex items-center gap-2 ${muted}`}>
        <Check size={15} className="lp-accent" />
        SchoolID is installed on this device.
      </p>
    );
  }

  if (mode === 'ios') {
    return (
      <p className={`text-[13.5px] leading-relaxed ${muted} max-w-sm`}>
        <span className="inline-flex items-center gap-1.5 font-semibold text-white">
          <Share size={14} /> Add to Home Screen
        </span>
        <br />
        In Safari, tap Share, then <strong className="text-white/85">Add to Home Screen</strong> —
        SchoolID opens like any other app. Or get it from the App Store above.
      </p>
    );
  }

  if (mode === 'unsupported') {
    return (
      <p className={`text-[13.5px] leading-relaxed ${muted} max-w-sm`}>
        To install SchoolID on this device, open schools-id.com in
        <strong className="text-white/85"> Chrome</strong> or
        <strong className="text-white/85"> Edge</strong> and choose Install from the
        address bar. It works in any browser without installing.
      </p>
    );
  }

  return (
    <button type="button" onClick={install} className="lp-btn lp-btn-ghost">
      <Download size={17} /> Install the app
      <Plus size={13} className="opacity-60" />
    </button>
  );
}
